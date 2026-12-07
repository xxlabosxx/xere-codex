import matter from "gray-matter";
import JSZip from "jszip";
import type { InfoboxData, PageCategory, PageInput } from "@/lib/data/types";
import {
  extractInlineTags,
  extractWikilinks,
  normalizeFolderPath,
  slugify,
} from "@/lib/markdown/wikilinks";

export interface ParsedObsidianFile {
  sourcePath: string;
  input: PageInput;
  wikilinks: string[];
}

const CATEGORY_ALIASES: Record<string, PageCategory> = {
  location: "location",
  local: "location",
  cidade: "location",
  reino: "location",
  city: "location",
  place: "location",
  character: "character",
  personagem: "character",
  npc: "character",
  pj: "character",
  item: "item",
  artefato: "item",
  artifact: "item",
  faction: "faction",
  faccao: "faction",
  "facção": "faction",
  organizacao: "faction",
  "organização": "faction",
  guild: "faction",
  event: "event",
  evento: "event",
  sessao: "event",
  "sessão": "event",
  session: "event",
  note: "note",
  nota: "note",
  lore: "note",
  other: "other",
  outro: "other",
  outros: "other",
  magia: "other",
  bestiario: "other",
  "bestiário": "other",
  religiao: "other",
  "religião": "other",
  raca: "other",
  "raça": "other",
  criatura: "other",
};

const KNOWN_FRONTMATTER_META = new Set([
  "title",
  "titulo",
  "título",
  "category",
  "categoria",
  "type",
  "tipo",
  "tags",
  "tag",
  "summary",
  "resumo",
  "description",
  "spoiler",
  "is_spoiler",
  "cover",
  "image",
  "cover_image_url",
]);

function inferCategory(data: Record<string, unknown>, folderPath: string): PageCategory {
  const raw = String(
    data.category ?? data.categoria ?? data.type ?? data.tipo ?? ""
  )
    .toLowerCase()
    .trim();

  if (raw && CATEGORY_ALIASES[raw]) {
    return CATEGORY_ALIASES[raw];
  }

  const lowerFolder = folderPath.toLowerCase();
  if (/(cidade|reino|local|location|regi)/.test(lowerFolder)) return "location";
  if (/(npc|personag|character)/.test(lowerFolder)) return "character";
  if (/(item|itens|artefato)/.test(lowerFolder)) return "item";
  if (/(fac|guild|organiz)/.test(lowerFolder)) return "faction";
  if (/(evento|sess|session|event)/.test(lowerFolder)) return "event";
  if (/(outro|other|magia|besti|religi|raca|raç|criatura)/.test(lowerFolder)) return "other";

  return "note";
}

function normalizeFrontmatterTags(rawTags: unknown): string[] {
  if (Array.isArray(rawTags)) {
    return rawTags
      .map((t) => String(t).replace(/^#/, "").trim().toLowerCase())
      .filter(Boolean);
  }
  if (typeof rawTags === "string") {
    return rawTags
      .split(/[\s,]+/)
      .map((t) => t.replace(/^#/, "").trim().toLowerCase())
      .filter(Boolean);
  }
  return [];
}

export function parseObsidianMarkdown(
  filePath: string,
  rawContent: string,
  allowSpoiler = true
): ParsedObsidianFile {
  const normalizedPath = filePath.replace(/\\/g, "/").replace(/^\/+/, "");
  const segments = normalizedPath.split("/").filter(Boolean);
  const fileName = segments.pop() ?? "nota.md";
  const baseName = fileName.replace(/\.md$/i, "");
  const folderPath = normalizeFolderPath(segments.join("/"));

  const parsed = matter(rawContent);
  const data = (parsed.data ?? {}) as Record<string, unknown>;

  const title = String(
    data.title ?? data.titulo ?? data["título"] ?? baseName
  ).trim() || baseName;

  const category = inferCategory(data, folderPath);

  const fmTags = [
    ...normalizeFrontmatterTags(data.tags),
    ...normalizeFrontmatterTags(data.tag),
  ];
  const inlineTags = extractInlineTags(parsed.content);
  const tags = Array.from(new Set([...fmTags, ...inlineTags]));

  const firstParagraph = parsed.content
    .split(/\r?\n\r?\n/)
    .map((p) => p.replace(/^#+\s+/, "").replace(/\n/g, " ").trim())
    .find((p) => p.length > 0 && !p.startsWith(">"));

  const summary = String(
    data.summary ?? data.resumo ?? data.description ?? firstParagraph ?? ""
  )
    .slice(0, 220)
    .trim();

  const infobox_data: InfoboxData = {};
  const customFields: { label: string; value: string }[] = [];

  for (const [key, value] of Object.entries(data)) {
    if (KNOWN_FRONTMATTER_META.has(key.toLowerCase())) continue;
    if (value === null || value === undefined) continue;
    const strValue = Array.isArray(value)
      ? value.map(String).join(", ")
      : String(value);
    if (!strValue.trim()) continue;

    if (
      [
        "region",
        "location_type",
        "ruler",
        "population",
        "factions",
        "notable_places",
        "race",
        "class_or_role",
        "affiliation",
        "current_location",
        "first_appearance",
        "player_name",
        "item_type",
        "rarity",
        "owner",
        "origin",
        "properties",
        "leader",
        "headquarters",
        "alignment_or_goal",
        "allies",
        "rivals",
        "in_world_date",
        "real_date",
        "campaign_or_oneshot",
        "gm_name",
        "location",
        "participants",
        "subtype",
        "status",
      ].includes(key)
    ) {
      infobox_data[key] = strValue;
    } else {
      customFields.push({ label: key, value: strValue });
    }
  }

  if (customFields.length > 0) {
    infobox_data.custom_fields = customFields;
  }

  const requestedSpoiler = Boolean(data.is_spoiler ?? data.spoiler ?? false);
  const wikilinks = extractWikilinks(parsed.content).map((w) => w.targetTitle);

  return {
    sourcePath: normalizedPath,
    wikilinks,
    input: {
      title,
      slug: slugify(title),
      folder_path: folderPath,
      category,
      content_md: parsed.content.trim(),
      summary,
      cover_image_url:
        typeof data.cover_image_url === "string"
          ? data.cover_image_url
          : typeof data.cover === "string"
            ? data.cover
            : null,
      infobox_data,
      tags,
      is_spoiler: allowSpoiler ? requestedSpoiler : false,
      change_note: `Importado do Obsidian (${normalizedPath})`,
    },
  };
}

export async function extractMarkdownFilesFromZip(
  buffer: ArrayBuffer
): Promise<{ path: string; content: string }[]> {
  const zip = await JSZip.loadAsync(buffer);
  const files: { path: string; content: string }[] = [];

  for (const [entryPath, entry] of Object.entries(zip.files)) {
    if (entry.dir) continue;
    if (!entryPath.toLowerCase().endsWith(".md")) continue;
    if (
      entryPath.includes(".obsidian/") ||
      entryPath.includes(".trash/") ||
      entryPath.startsWith("__MACOSX/")
    ) {
      continue;
    }

    const content = await entry.async("string");
    files.push({ path: entryPath, content });
  }

  return files;
}
