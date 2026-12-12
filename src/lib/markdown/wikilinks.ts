import { normalizeIdentityText } from "@/lib/text/gender-normalizer";

export interface ExtractedWikilink {
  raw: string;
  targetTitle: string;
  targetSlug: string;
  alias: string;
}

export interface WikilinkSourcePage {
  content_md: string;
  summary?: string;
  infobox_data?: Record<string, unknown> | null;
}

export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface PageCitationLookup<TPage extends { title: string; slug: string }> {
  byTitle: Map<string, TPage>;
  bySlug: Map<string, TPage>;
  byIdentity: Map<string, TPage>;
}

/**
 * Constrói índice em 3 camadas para resolução de citações [[Wikilinks]]:
 * 1) Título exato (case-insensitive)
 * 2) Slug normalizado (ignora acentos/pontuação)
 * 3) Identidade canônica PT-BR (ignora flexão de gênero/pronome quando não houver match exato)
 */
export function buildPageCitationLookup<
  TPage extends { title: string; slug: string }
>(pages: TPage[]): PageCitationLookup<TPage> {
  const byTitle = new Map<string, TPage>();
  const bySlug = new Map<string, TPage>();
  const byIdentity = new Map<string, TPage>();

  for (const p of pages) {
    byTitle.set(p.title.toLowerCase(), p);
    bySlug.set(p.slug, p);
    const identityKey = normalizeIdentityText(p.title);
    if (identityKey && !byIdentity.has(identityKey)) {
      byIdentity.set(identityKey, p);
    }
  }

  return { byTitle, bySlug, byIdentity };
}

export function resolvePageCitation<
  TPage extends { title: string; slug: string }
>(targetTitle: string, lookup: PageCitationLookup<TPage>): TPage | null {
  const clean = targetTitle.trim();
  if (!clean) return null;
  return (
    lookup.byTitle.get(clean.toLowerCase()) ??
    lookup.bySlug.get(slugify(clean)) ??
    lookup.byIdentity.get(normalizeIdentityText(clean)) ??
    null
  );
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || "pagina";
}

function stripCodeBlocks(markdown: string): string {
  // Remove blocos de código comuns (3+ crases), preservando blocos interativos (`wiki-*`)
  // para que [[wikilinks]] e #tags dentro deles continuem indexados no grafo e backlinks.
  const lines = markdown.split(/\r?\n/);
  const kept: string[] = [];
  let closingFence: string | null = null;
  let skipping = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!closingFence) {
      const openMatch = /^(`{3,})(.*)$/.exec(trimmed);
      if (openMatch) {
        const fence = openMatch[1];
        const lang = openMatch[2].trim().toLowerCase();
        closingFence = fence;
        skipping = !lang.startsWith("wiki-");
        if (!skipping) kept.push(line);
        continue;
      }
      kept.push(line);
    } else {
      if (trimmed === closingFence || new RegExp(`^${closingFence}\\s*$`).test(trimmed)) {
        if (!skipping) kept.push(line);
        closingFence = null;
        skipping = false;
        continue;
      }
      if (!skipping) kept.push(line);
    }
  }

  return kept.join("\n").replace(/`[^`\n]+`/g, " ");
}

export function extractWikilinks(markdown: string): ExtractedWikilink[] {
  const cleaned = stripCodeBlocks(markdown);
  const regex = /\[\[([^[\]\n]+)\]\]/g;
  const seen = new Set<string>();
  const results: ExtractedWikilink[] = [];

  let match: RegExpExecArray | null;
  while ((match = regex.exec(cleaned)) !== null) {
    const inner = match[1].trim();
    if (!inner) continue;

    const [rawTarget, rawAlias] = inner.split("|");
    // Remove section anchors (#Heading) and optional folder path (Folder/Note -> Note)
    const withoutAnchor = rawTarget.split("#")[0].trim();
    if (!withoutAnchor) continue;
    const targetTitle = withoutAnchor.includes("/")
      ? withoutAnchor.split("/").pop()!.trim()
      : withoutAnchor;
    if (!targetTitle) continue;

    const targetSlug = slugify(targetTitle);
    const alias = (rawAlias ?? targetTitle).trim();
    const dedupeKey = targetTitle.toLowerCase();

    if (!seen.has(dedupeKey)) {
      seen.add(dedupeKey);
      results.push({
        raw: match[0],
        targetTitle,
        targetSlug,
        alias,
      });
    }
  }

  return results;
}

/**
 * Extrai todos os [[wikilinks]] de uma página: corpo Markdown, resumo curto,
 * campos da Infobox e campos extras personalizados.
 */
export function extractAllPageWikilinks(
  page: WikilinkSourcePage
): ExtractedWikilink[] {
  const parts: string[] = [page.content_md || ""];

  if (page.summary) {
    parts.push(page.summary);
  }

  if (page.infobox_data && typeof page.infobox_data === "object") {
    for (const [key, val] of Object.entries(page.infobox_data)) {
      if (key === "custom_fields" && Array.isArray(val)) {
        for (const item of val) {
          if (item && typeof item === "object") {
            const rec = item as { label?: unknown; value?: unknown };
            if (typeof rec.label === "string") parts.push(rec.label);
            if (typeof rec.value === "string") parts.push(rec.value);
          }
        }
      } else if (key === "gallery_images" && Array.isArray(val)) {
        for (const item of val) {
          if (item && typeof item === "object") {
            const rec = item as { label?: unknown };
            if (typeof rec.label === "string") parts.push(rec.label);
          }
        }
      } else if (typeof val === "string" && val.trim()) {
        parts.push(val);
      }
    }
  }

  return extractWikilinks(parts.join("\n"));
}

export function extractInlineTags(markdown: string): string[] {
  const cleaned = stripCodeBlocks(markdown)
    // Remove markdown headings so "# Title" is not treated as a tag
    .replace(/^\s{0,3}#{1,6}\s+.*$/gm, " ")
    // Remove URLs so fragments like https://site.com#anchor are ignored
    .replace(/https?:\/\/\S+/g, " ");

  const tagRegex = /(?:^|[\s(,;])#([a-zA-ZÀ-ÿ0-9_-]{2,40})/g;
  const tags = new Set<string>();

  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(cleaned)) !== null) {
    const tag = match[1].toLowerCase();
    // Ignore 3 or 6-char hex color codes like #d97706 or #fff
    if (/^[0-9a-f]{3}([0-9a-f]{3})?$/.test(tag)) continue;
    tags.add(tag);
  }

  return Array.from(tags);
}

export function extractHeadings(markdown: string): TocHeading[] {
  const withoutFences = markdown.replace(/```[\s\S]*?```/g, "");
  const headings: TocHeading[] = [];
  const lines = withoutFences.split(/\r?\n/);

  for (const line of lines) {
    const match = /^(#{2,3})\s+(.+)$/.exec(line.trim());
    if (!match) continue;
    const level = match[1].length as 2 | 3;
    const text = match[2].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();
    if (!text) continue;
    headings.push({
      id: slugify(text),
      text,
      level,
    });
  }

  return headings;
}

export function normalizeFolderPath(folderPath: string): string {
  const trimmed = folderPath.trim().replace(/\\/g, "/");
  if (!trimmed || trimmed === "/") return "/";
  const parts = trimmed
    .split("/")
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length === 0 ? "/" : `/${parts.join("/")}`;
}
