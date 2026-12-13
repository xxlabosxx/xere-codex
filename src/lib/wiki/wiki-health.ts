import type {
  MapPin,
  PageLink,
  WikiCategory,
  WikiPage,
} from "@/lib/data/types";
import { UNCATEGORIZED_ID } from "@/lib/data/infobox-templates";
import {
  buildPageCitationLookup,
  extractAllPageWikilinks,
  resolvePageCitation,
} from "@/lib/markdown/wikilinks";
import { normalizeIdentityText } from "@/lib/text/gender-normalizer";

export interface BrokenLinkItem {
  targetTitle: string;
  mentionCount: number;
  sources: Array<{ id: string; title: string; slug: string }>;
}

export interface OrphanPageItem {
  page: WikiPage;
  wordCount: number;
}

export interface CodexdleMissingItem {
  page: WikiPage;
  categoryId: "character" | "item" | "location";
  missingFields: string[];
  filledCount: number;
  totalFields: number;
}

export interface CodexdleCategorySummary {
  categoryId: "character" | "item" | "location";
  label: string;
  totalPages: number;
  completePages: number;
  completenessPercent: number;
}

export type IncompleteReason =
  | "no_summary"
  | "short_content"
  | "no_tags"
  | "uncategorized";

export interface IncompletePageItem {
  page: WikiPage;
  wordCount: number;
  reasons: IncompleteReason[];
}

export interface HeavyMediaPageItem {
  page: WikiPage;
  inlineImagesCount: number;
  estimatedBytes: number;
}

export interface DuplicateGroupItem {
  canonicalKey: string;
  pages: WikiPage[];
}

export interface WikiHealthReport {
  healthScore: number;
  totals: {
    pages: number;
    publicPages: number;
    spoilerPages: number;
    links: number;
    avgLinksPerPage: number;
    pins: number;
    uniqueTags: number;
    brokenLinksCount: number;
    orphanPagesCount: number;
    incompletePagesCount: number;
    totalInlineMediaBytes: number;
  };
  brokenLinks: BrokenLinkItem[];
  orphanPages: OrphanPageItem[];
  codexdleSummaries: CodexdleCategorySummary[];
  codexdleMissing: CodexdleMissingItem[];
  incompletePages: IncompletePageItem[];
  heavyMediaPages: HeavyMediaPageItem[];
  locationsWithoutPin: WikiPage[];
  pinsWithoutPage: MapPin[];
  possibleDuplicates: DuplicateGroupItem[];
}

const CODEXDLE_REQUIRED_FIELDS: Record<
  "character" | "item" | "location",
  { label: string; fields: Array<{ key: string; label: string }> }
> = {
  character: {
    label: "Personagens",
    fields: [
      { key: "race", label: "Raça" },
      { key: "class_or_role", label: "Classe / Papel" },
      { key: "affiliation", label: "Afiliação" },
      { key: "current_location", label: "Localização" },
      { key: "status", label: "Status" },
      { key: "height", label: "Altura" },
      { key: "weight", label: "Peso" },
    ],
  },
  item: {
    label: "Itens",
    fields: [
      { key: "item_type", label: "Tipo" },
      { key: "rarity", label: "Raridade" },
      { key: "owner", label: "Portador" },
      { key: "origin", label: "Origem" },
      { key: "attunement", label: "Sintonização" },
      { key: "estimated_value", label: "Valor" },
    ],
  },
  location: {
    label: "Locais",
    fields: [
      { key: "region", label: "Região" },
      { key: "location_type", label: "Tipo" },
      { key: "climate", label: "Clima / Bioma" },
      { key: "ruler", label: "Governante" },
      { key: "population", label: "População" },
      { key: "danger_level", label: "Perigo" },
    ],
  },
};

const DATA_IMAGE_REGEX = /data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+/g;
const HEAVY_MEDIA_THRESHOLD_BYTES = 120 * 1024;
const SHORT_CONTENT_WORD_THRESHOLD = 30;

export function countContentWords(markdown: string): number {
  const cleaned = markdown
    .replace(DATA_IMAGE_REGEX, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*_`[\]()|!~-]/g, " ")
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter((w) => w.length >= 2).length;
}

export function estimatePageInlineMedia(page: WikiPage): {
  count: number;
  bytes: number;
} {
  let count = 0;
  let bytes = 0;

  const scanString = (str: string | null | undefined) => {
    if (!str || !str.includes("data:image/")) return;
    const matches = str.match(DATA_IMAGE_REGEX);
    if (!matches) return;
    for (const m of matches) {
      count += 1;
      bytes += m.length;
    }
  };

  scanString(page.content_md);
  scanString(page.cover_image_url);

  const gallery = page.infobox_data?.__images;
  if (Array.isArray(gallery)) {
    for (const item of gallery) {
      if (
        item &&
        typeof item === "object" &&
        "url" in item &&
        typeof item.url === "string"
      ) {
        scanString(item.url);
      }
    }
  }

  return { count, bytes };
}

export function formatBytesCompact(bytes: number): string {
  if (bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Gera um diagnóstico completo de saúde da wiki a partir das páginas, links,
 * categorias e pins já carregados no cliente (zero chamadas extras ao banco).
 */
export function buildWikiHealthReport(params: {
  pages: WikiPage[];
  links: PageLink[];
  pins: MapPin[];
  categories: WikiCategory[];
}): WikiHealthReport {
  const activePages = params.pages.filter((p) => p.deleted_at === null);
  const activePins = params.pins.filter((p) => p.deleted_at === null);
  const activeCategoryIds = new Set(params.categories.map((c) => c.id));
  const citationLookup = buildPageCitationLookup(activePages);

  const inDegree = new Map<string, number>();
  const outDegree = new Map<string, number>();
  const brokenMap = new Map<
    string,
    {
      displayTitle: string;
      sources: Map<string, { id: string; title: string; slug: string }>;
    }
  >();

  let resolvedLinksCount = 0;

  for (const page of activePages) {
    const extracted = extractAllPageWikilinks({
      content_md: page.content_md,
      summary: page.summary,
      infobox_data: page.infobox_data as Record<string, unknown>,
    });

    for (const wl of extracted) {
      const target = resolvePageCitation(wl.targetTitle, citationLookup);
      if (target) {
        if (target.id !== page.id) {
          resolvedLinksCount += 1;
          outDegree.set(page.id, (outDegree.get(page.id) ?? 0) + 1);
          inDegree.set(target.id, (inDegree.get(target.id) ?? 0) + 1);
        }
      } else {
        const key = normalizeIdentityText(wl.targetTitle) || wl.targetTitle.toLowerCase();
        let entry = brokenMap.get(key);
        if (!entry) {
          entry = {
            displayTitle: wl.targetTitle.trim(),
            sources: new Map(),
          };
          brokenMap.set(key, entry);
        }
        entry.sources.set(page.id, {
          id: page.id,
          title: page.title,
          slug: page.slug,
        });
      }
    }
  }

  const activePageIdSet = new Set(activePages.map((p) => p.id));
  for (const l of params.links) {
    if (
      l.target_page_id &&
      l.source_page_id !== l.target_page_id &&
      activePageIdSet.has(l.source_page_id) &&
      activePageIdSet.has(l.target_page_id)
    ) {
      if (!outDegree.has(l.source_page_id)) {
        outDegree.set(l.source_page_id, 1);
      }
      if (!inDegree.has(l.target_page_id)) {
        inDegree.set(l.target_page_id, 1);
      }
    }
  }

  const brokenLinks: BrokenLinkItem[] = Array.from(brokenMap.values())
    .map((entry) => ({
      targetTitle: entry.displayTitle,
      mentionCount: entry.sources.size,
      sources: Array.from(entry.sources.values()).sort((a, b) =>
        a.title.localeCompare(b.title, "pt-BR")
      ),
    }))
    .sort(
      (a, b) =>
        b.mentionCount - a.mentionCount ||
        a.targetTitle.localeCompare(b.targetTitle, "pt-BR")
    );

  const orphanPages: OrphanPageItem[] = [];
  const incompletePages: IncompletePageItem[] = [];
  const heavyMediaPages: HeavyMediaPageItem[] = [];
  const duplicateBuckets = new Map<string, WikiPage[]>();
  const uniqueTagKeys = new Set<string>();
  let totalInlineMediaBytes = 0;

  for (const page of activePages) {
    const wordCount = countContentWords(page.content_md);

    for (const tag of page.tags) {
      const norm = normalizeIdentityText(tag);
      if (norm) uniqueTagKeys.add(norm);
    }

    const totalDeg = (inDegree.get(page.id) ?? 0) + (outDegree.get(page.id) ?? 0);
    if (totalDeg === 0) {
      orphanPages.push({ page, wordCount });
    }

    const reasons: IncompleteReason[] = [];
    if (!page.summary?.trim()) reasons.push("no_summary");
    if (wordCount < SHORT_CONTENT_WORD_THRESHOLD) reasons.push("short_content");
    if (page.tags.length === 0) reasons.push("no_tags");
    if (
      page.category === UNCATEGORIZED_ID ||
      !activeCategoryIds.has(page.category)
    ) {
      reasons.push("uncategorized");
    }
    if (reasons.length > 0) {
      incompletePages.push({ page, wordCount, reasons });
    }

    const media = estimatePageInlineMedia(page);
    totalInlineMediaBytes += media.bytes;
    if (media.bytes >= HEAVY_MEDIA_THRESHOLD_BYTES) {
      heavyMediaPages.push({
        page,
        inlineImagesCount: media.count,
        estimatedBytes: media.bytes,
      });
    }

    const canonTitle = normalizeIdentityText(page.title);
    if (canonTitle) {
      const list = duplicateBuckets.get(canonTitle) ?? [];
      list.push(page);
      duplicateBuckets.set(canonTitle, list);
    }
  }

  orphanPages.sort((a, b) => a.page.title.localeCompare(b.page.title, "pt-BR"));
  incompletePages.sort(
    (a, b) =>
      b.reasons.length - a.reasons.length ||
      a.page.title.localeCompare(b.page.title, "pt-BR")
  );
  heavyMediaPages.sort((a, b) => b.estimatedBytes - a.estimatedBytes);

  const possibleDuplicates: DuplicateGroupItem[] = Array.from(
    duplicateBuckets.entries()
  )
    .filter(([, group]) => group.length > 1)
    .map(([canonicalKey, group]) => ({
      canonicalKey,
      pages: group.sort((a, b) => a.title.localeCompare(b.title, "pt-BR")),
    }));

  const codexdleMissing: CodexdleMissingItem[] = [];
  const codexdleSummaries: CodexdleCategorySummary[] = [];

  for (const catId of ["character", "item", "location"] as const) {
    const spec = CODEXDLE_REQUIRED_FIELDS[catId];
    const catPages = activePages.filter(
      (p) => !p.is_spoiler && p.category === catId
    );
    let completePages = 0;
    let totalSlots = 0;
    let filledSlots = 0;

    for (const page of catPages) {
      const missingFields: string[] = [];
      for (const field of spec.fields) {
        totalSlots += 1;
        const val = page.infobox_data?.[field.key];
        if (typeof val === "string" && val.trim().length > 0) {
          filledSlots += 1;
        } else {
          missingFields.push(field.label);
        }
      }
      if (missingFields.length === 0) {
        completePages += 1;
      } else {
        codexdleMissing.push({
          page,
          categoryId: catId,
          missingFields,
          filledCount: spec.fields.length - missingFields.length,
          totalFields: spec.fields.length,
        });
      }
    }

    codexdleSummaries.push({
      categoryId: catId,
      label: spec.label,
      totalPages: catPages.length,
      completePages,
      completenessPercent:
        totalSlots > 0 ? Math.round((filledSlots / totalSlots) * 100) : 100,
    });
  }

  codexdleMissing.sort(
    (a, b) =>
      b.missingFields.length - a.missingFields.length ||
      a.page.title.localeCompare(b.page.title, "pt-BR")
  );

  const pinnedPageIds = new Set(
    activePins.map((p) => p.page_id).filter((id): id is string => Boolean(id))
  );
  const locationsWithoutPin = activePages
    .filter((p) => p.category === "location" && !pinnedPageIds.has(p.id))
    .sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));

  const pinsWithoutPage = activePins
    .filter((pin) => !pin.page_id || !activePageIdSet.has(pin.page_id))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));

  let healthScore = 100;
  if (activePages.length > 0) {
    const connectedRatio =
      (activePages.length - orphanPages.length) / activePages.length;
    const withSummaryRatio =
      activePages.filter((p) => Boolean(p.summary?.trim())).length /
      activePages.length;
    const withTagsRatio =
      activePages.filter((p) => p.tags.length > 0).length / activePages.length;
    const brokenPenalty = Math.min(25, brokenLinks.length * 3);
    const dupPenalty = Math.min(10, possibleDuplicates.length * 5);

    const baseScore =
      connectedRatio * 40 + withSummaryRatio * 35 + withTagsRatio * 25;
    healthScore = Math.max(
      0,
      Math.min(100, Math.round(baseScore - brokenPenalty - dupPenalty))
    );
  }

  const publicPagesCount = activePages.filter((p) => !p.is_spoiler).length;

  return {
    healthScore,
    totals: {
      pages: activePages.length,
      publicPages: publicPagesCount,
      spoilerPages: activePages.length - publicPagesCount,
      links: resolvedLinksCount,
      avgLinksPerPage:
        activePages.length > 0
          ? Number((resolvedLinksCount / activePages.length).toFixed(1))
          : 0,
      pins: activePins.length,
      uniqueTags: uniqueTagKeys.size,
      brokenLinksCount: brokenLinks.length,
      orphanPagesCount: orphanPages.length,
      incompletePagesCount: incompletePages.length,
      totalInlineMediaBytes,
    },
    brokenLinks,
    orphanPages,
    codexdleSummaries,
    codexdleMissing,
    incompletePages,
    heavyMediaPages,
    locationsWithoutPin,
    pinsWithoutPage,
    possibleDuplicates,
  };
}
