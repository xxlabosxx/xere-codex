export interface GalleryItem {
  url: string;
  caption: string;
}

export interface ParsedGalleryBlock {
  columns: "auto" | 2 | 3 | 4;
  height: number;
  items: GalleryItem[];
}

export function parseGalleryBlock(raw: string): ParsedGalleryBlock {
  let columns: "auto" | 2 | 3 | 4 = "auto";
  let height = 140;
  const items: GalleryItem[] = [];

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const colMatch = /^colunas?\s*:\s*(auto|2|3|4)$/i.exec(trimmed);
    if (colMatch) {
      const v = colMatch[1].toLowerCase();
      columns = v === "auto" ? "auto" : (Number(v) as 2 | 3 | 4);
      continue;
    }

    const heightMatch = /^altura\s*:\s*(\d+)$/i.exec(trimmed);
    if (heightMatch) {
      height = Math.max(80, Math.min(360, Number(heightMatch[1])));
      continue;
    }

    const pipeIdx = trimmed.indexOf("|");
    if (pipeIdx >= 0) {
      const url = trimmed.slice(0, pipeIdx).trim();
      const caption = trimmed.slice(pipeIdx + 1).trim();
      if (url) items.push({ url, caption });
    } else {
      items.push({ url: trimmed, caption: "" });
    }
  }

  return { columns, height, items };
}

export interface RadarEntry {
  label: string;
  value: number;
}

export interface ParsedRadarBlock {
  title: string;
  max: number;
  color: string;
  entries: RadarEntry[];
}

export function parseRadarBlock(raw: string): ParsedRadarBlock {
  let title = "";
  let max = 100;
  let color = "#f59e0b";
  const entries: RadarEntry[] = [];

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const titleMatch = /^t[íi]tulo\s*:\s*(.+)$/i.exec(trimmed);
    if (titleMatch) {
      title = titleMatch[1].trim();
      continue;
    }

    const maxMatch = /^max\s*:\s*(\d+(?:\.\d+)?)$/i.exec(trimmed);
    if (maxMatch) {
      max = Math.max(1, Number(maxMatch[1]));
      continue;
    }

    const colorMatch = /^cor\s*:\s*(#[0-9a-fA-F]{3,8})$/i.exec(trimmed);
    if (colorMatch) {
      color = colorMatch[1].trim();
      continue;
    }

    const sepIdx = trimmed.includes("|") ? trimmed.indexOf("|") : trimmed.indexOf(":");
    if (sepIdx > 0) {
      const label = trimmed.slice(0, sepIdx).trim();
      const valNum = Number(trimmed.slice(sepIdx + 1).trim().replace(",", "."));
      if (label && Number.isFinite(valNum)) {
        entries.push({ label, value: Math.max(0, valNum) });
      }
    }
  }

  return { title, max, color, entries };
}

export interface ChartEntry {
  label: string;
  value: number;
  color?: string;
}

export interface ParsedChartBlock {
  kind: "barras" | "pizza" | "linha";
  title: string;
  unit: string;
  entries: ChartEntry[];
}

export function parseChartBlock(raw: string): ParsedChartBlock {
  let kind: "barras" | "pizza" | "linha" = "barras";
  let title = "";
  let unit = "";
  const entries: ChartEntry[] = [];

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const kindMatch = /^tipo\s*:\s*(barras|pizza|linha|bar|pie|line)$/i.exec(trimmed);
    if (kindMatch) {
      const k = kindMatch[1].toLowerCase();
      if (k === "pizza" || k === "pie") kind = "pizza";
      else if (k === "linha" || k === "line") kind = "linha";
      else kind = "barras";
      continue;
    }

    const titleMatch = /^t[íi]tulo\s*:\s*(.+)$/i.exec(trimmed);
    if (titleMatch) {
      title = titleMatch[1].trim();
      continue;
    }

    const unitMatch = /^unidade\s*:\s*(.+)$/i.exec(trimmed);
    if (unitMatch) {
      unit = unitMatch[1].trim();
      continue;
    }

    if (trimmed.includes("|")) {
      const [rawLabel, rawVal, rawColor] = trimmed.split("|").map((s) => s.trim());
      const num = Number((rawVal ?? "").replace(",", "."));
      if (rawLabel && Number.isFinite(num)) {
        entries.push({
          label: rawLabel,
          value: num,
          color: rawColor && /^#[0-9a-fA-F]{3,8}$/.test(rawColor) ? rawColor : undefined,
        });
      }
    } else if (trimmed.includes(":")) {
      const idx = trimmed.indexOf(":");
      const label = trimmed.slice(0, idx).trim();
      const num = Number(trimmed.slice(idx + 1).trim().replace(",", "."));
      if (label && Number.isFinite(num)) {
        entries.push({ label, value: num });
      }
    }
  }

  return { kind, title, unit, entries };
}

export interface MeterEntry {
  label: string;
  value: number;
  max: number;
  color: string;
}

export function parseMetersBlock(raw: string): MeterEntry[] {
  const entries: MeterEntry[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split("|").map((s) => s.trim());
    const label = parts[0];
    const value = Number((parts[1] ?? "0").replace(",", "."));
    const max = Number((parts[2] ?? "100").replace(",", ".")) || 100;
    const color =
      parts[3] && /^#[0-9a-fA-F]{3,8}$/.test(parts[3]) ? parts[3] : "#f59e0b";
    if (label && Number.isFinite(value)) {
      entries.push({ label, value: Math.max(0, value), max: Math.max(1, max), color });
    }
  }
  return entries;
}

export interface TreeEdge {
  parent: string;
  child: string;
  note: string;
}

export function parseTreeBlock(raw: string): TreeEdge[] {
  const edges: TreeEdge[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const [pairPart, notePart] = trimmed.split("|").map((s) => s.trim());
    const arrowMatch = /^(.+?)\s*->\s*(.+)$/.exec(pairPart ?? "");
    if (arrowMatch) {
      const parent = arrowMatch[1].trim();
      const child = arrowMatch[2].trim();
      if (parent && child) {
        edges.push({ parent, child, note: notePart ?? "" });
      }
    }
  }
  return edges;
}

export interface StatblockAttribute {
  label: string;
  value: string;
}

export interface ParsedStatblock {
  name: string;
  subtitle: string;
  attributes: StatblockAttribute[];
  properties: { label: string; value: string }[];
  sections: { title: string; body: string }[];
}

export function parseStatblock(raw: string): ParsedStatblock {
  let name = "Ficha";
  let subtitle = "";
  const attributes: StatblockAttribute[] = [];
  const properties: { label: string; value: string }[] = [];
  const sections: { title: string; body: string }[] = [];

  const blocks = raw.split(/\r?\n---\r?\n/);
  const headerBlock = blocks[0] ?? "";
  const bodyBlocks = blocks.slice(1);

  for (const line of headerBlock.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const nameMatch = /^nome\s*:\s*(.+)$/i.exec(trimmed);
    if (nameMatch) {
      name = nameMatch[1].trim();
      continue;
    }
    const subMatch = /^subt[íi]tulo\s*:\s*(.+)$/i.exec(trimmed);
    if (subMatch) {
      subtitle = subMatch[1].trim();
      continue;
    }
    const attrMatch = /^atributos\s*:\s*(.+)$/i.exec(trimmed);
    if (attrMatch) {
      for (const token of attrMatch[1].split("|")) {
        const clean = token.trim();
        if (!clean) continue;
        const firstSpace = clean.indexOf(" ");
        if (firstSpace > 0) {
          attributes.push({
            label: clean.slice(0, firstSpace).trim(),
            value: clean.slice(firstSpace + 1).trim(),
          });
        } else {
          attributes.push({ label: clean, value: "—" });
        }
      }
      continue;
    }

    const colonIdx = trimmed.indexOf(":");
    if (colonIdx > 0) {
      properties.push({
        label: trimmed.slice(0, colonIdx).trim(),
        value: trimmed.slice(colonIdx + 1).trim(),
      });
    }
  }

  for (const b of bodyBlocks) {
    for (const line of b.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const dotIdx = trimmed.indexOf(":");
      if (dotIdx > 0) {
        sections.push({
          title: trimmed.slice(0, dotIdx).trim(),
          body: trimmed.slice(dotIdx + 1).trim(),
        });
      } else {
        sections.push({ title: "", body: trimmed });
      }
    }
  }

  return { name, subtitle, attributes, properties, sections };
}

export interface TimelineEntry {
  date: string;
  title: string;
  description: string;
}

export function parseTimelineBlock(raw: string): TimelineEntry[] {
  const entries: TimelineEntry[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const parts = trimmed.split("|").map((s) => s.trim());
    if (parts.length >= 2) {
      entries.push({
        date: parts[0],
        title: parts[1],
        description: parts.slice(2).join(" | "),
      });
    } else {
      entries.push({ date: "", title: parts[0], description: "" });
    }
  }
  return entries;
}

export interface RelationEntry {
  target: string;
  relation: string;
  description: string;
  tone: "aliado" | "rival" | "familia" | "mestre" | "neutro";
}

export function parseRelationsBlock(raw: string): RelationEntry[] {
  const entries: RelationEntry[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const [target = "", relation = "", description = "", rawTone = "neutro"] =
      trimmed.split("|").map((s) => s.trim());
    if (!target) continue;
    const toneNorm = rawTone.toLowerCase();
    const tone: RelationEntry["tone"] =
      toneNorm === "aliado" ||
      toneNorm === "rival" ||
      toneNorm === "familia" ||
      toneNorm === "família" ||
      toneNorm === "mestre"
        ? (toneNorm === "família" ? "familia" : (toneNorm as RelationEntry["tone"]))
        : "neutro";

    entries.push({ target, relation, description, tone });
  }
  return entries;
}

export interface LoreQuoteBlock {
  text: string;
  author: string;
}

export function parseLoreBlock(raw: string): LoreQuoteBlock {
  const lines = raw.split(/\r?\n/);
  let author = "";
  const bodyLines: string[] = [];

  for (const line of lines) {
    const authorMatch = /^autor\s*:\s*(.+)$/i.exec(line.trim());
    if (authorMatch) {
      author = authorMatch[1].trim();
    } else {
      bodyLines.push(line);
    }
  }

  return {
    text: bodyLines.join("\n").trim(),
    author,
  };
}

export interface TabSection {
  title: string;
  content: string;
}

export function parseTabsBlock(raw: string): TabSection[] {
  const sections: TabSection[] = [];
  let currentTitle = "Geral";
  let buffer: string[] = [];
  let hasExplicitTab = false;

  for (const line of raw.split(/\r?\n/)) {
    const tabMatch = /^@tab\s+(.+)$/i.exec(line.trim());
    if (tabMatch) {
      if (hasExplicitTab || buffer.some((l) => l.trim().length > 0)) {
        sections.push({
          title: currentTitle,
          content: buffer.join("\n").trim(),
        });
      }
      hasExplicitTab = true;
      currentTitle = tabMatch[1].trim();
      buffer = [];
    } else {
      buffer.push(line);
    }
  }

  if (hasExplicitTab || buffer.some((l) => l.trim().length > 0)) {
    sections.push({
      title: currentTitle,
      content: buffer.join("\n").trim(),
    });
  }

  return sections;
}

export interface ParsedSpoilerBlock {
  title: string;
  defaultOpen: boolean;
  isSpoiler: boolean;
  content: string;
}

export function parseSpoilerBlock(raw: string): ParsedSpoilerBlock {
  const lines = raw.split(/\r?\n/);
  const firstLine = (lines[0] ?? "").trim();

  if (firstLine && !firstLine.startsWith("#") && !firstLine.startsWith("-")) {
    const parts = firstLine.split("|").map((s) => s.trim());
    const title = parts[0] || "Detalhes adicionais";
    const flags = parts.slice(1).join(" ").toLowerCase();
    const defaultOpen = flags.includes("aberto") || flags.includes("open");
    const isSpoiler = flags.includes("spoiler");
    return {
      title,
      defaultOpen,
      isSpoiler,
      content: lines.slice(1).join("\n").trim(),
    };
  }

  return {
    title: "Detalhes adicionais",
    defaultOpen: false,
    isSpoiler: false,
    content: raw.trim(),
  };
}

export function parseColumnsBlock(raw: string): string[] {
  const columns: string[] = [];
  let buffer: string[] = [];

  for (const line of raw.split(/\r?\n/)) {
    if (/^@col\s*$/i.test(line.trim())) {
      if (buffer.some((l) => l.trim().length > 0) || columns.length > 0) {
        columns.push(buffer.join("\n").trim());
      }
      buffer = [];
    } else {
      buffer.push(line);
    }
  }

  if (buffer.some((l) => l.trim().length > 0) || columns.length > 0) {
    columns.push(buffer.join("\n").trim());
  }

  return columns.filter(Boolean);
}

export interface SubmapPin {
  x: number;
  y: number;
  label: string;
  note: string;
  color: string;
}

export interface ParsedSubmapBlock {
  title: string;
  source: string;
  pins: SubmapPin[];
}

export function parseSubmapBlock(raw: string): ParsedSubmapBlock {
  let title = "Sub-mapa";
  let source = "primary";
  const pins: SubmapPin[] = [];

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const titleMatch = /^t[íi]tulo\s*:\s*(.+)$/i.exec(trimmed);
    if (titleMatch) {
      title = titleMatch[1].trim();
      continue;
    }

    const srcMatch = /^fonte\s*:\s*(.+)$/i.exec(trimmed);
    if (srcMatch) {
      source = srcMatch[1].trim();
      continue;
    }

    const pinMatch = /^pin\s*:\s*(.+)$/i.exec(trimmed);
    if (pinMatch) {
      const parts = pinMatch[1].split("|").map((s) => s.trim());
      const coords = (parts[0] ?? "").split(",").map((s) => Number(s.replace("%", "").trim()));
      const x = Number.isFinite(coords[0]) ? Math.max(0, Math.min(100, coords[0])) : 50;
      const y = Number.isFinite(coords[1]) ? Math.max(0, Math.min(100, coords[1])) : 50;
      const label = parts[1] || "Local";
      const note = parts[2] || "";
      const color =
        parts[3] && /^#[0-9a-fA-F]{3,8}$/.test(parts[3]) ? parts[3] : "#f59e0b";
      pins.push({ x, y, label, note, color });
    }
  }

  return { title, source, pins };
}

export interface ParsedImageMeta {
  caption: string;
  align: "center" | "left" | "right";
  width?: number;
}

/**
 * Interpreta metadados opcionais no alt da imagem Markdown:
 * Ex.: "Mapa antigo|right|260" -> { caption: "Mapa antigo", align: "right", width: 260 }
 */
export function parseImageMeta(alt?: string): ParsedImageMeta {
  if (!alt) return { caption: "", align: "center" };
  const parts = alt.split("|").map((s) => s.trim());
  if (parts.length === 1) {
    return { caption: parts[0], align: "center" };
  }

  let align: "center" | "left" | "right" = "center";
  let width: number | undefined;
  const captionParts: string[] = [];

  for (const part of parts) {
    const lower = part.toLowerCase();
    if (lower === "left" || lower === "esquerda") {
      align = "left";
    } else if (lower === "right" || lower === "direita") {
      align = "right";
    } else if (lower === "center" || lower === "centro") {
      align = "center";
    } else if (/^\d{2,4}(?:px)?$/i.test(lower)) {
      width = Math.max(80, Math.min(900, parseInt(lower, 10)));
    } else {
      captionParts.push(part);
    }
  }

  return {
    caption: captionParts.join(" | "),
    align,
    width,
  };
}
