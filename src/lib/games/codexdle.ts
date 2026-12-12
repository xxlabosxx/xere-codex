import type { MapPin, PageLink, WikiCategory, WikiPage } from "@/lib/data/types";
import { normalizeFolderPath } from "@/lib/markdown/wikilinks";
import {
  normalizeIdentityText,
  normalizeTagSearch,
} from "@/lib/tags/tag-autocomplete";

export type CodexdleModeId = "character" | "item" | "location" | "general";
export type ClueMatchStatus = "match" | "partial" | "miss";
export type ClueDirection = "higher" | "lower" | null;

export interface CodexdleColumnResult {
  key: string;
  label: string;
  displayValue: string;
  /** Itens individuais quando o campo possui múltiplos valores (ex.: separados por vírgula ou tags) */
  items?: string[];
  /** Subconjunto de `items` que coincidiu com a resposta (para destaque em células parciais) */
  matchedItems?: string[];
  status: ClueMatchStatus;
  direction?: ClueDirection;
}

export interface CodexdleGuessEvaluation {
  guessedPage: WikiPage;
  isExactWin: boolean;
  columns: CodexdleColumnResult[];
}

export interface DailyHistoryEntry {
  dateKey: string;
  page: WikiPage;
  dayNumber: number;
}

export interface StoredCodexdleRun {
  dateKey: string;
  modeId: CodexdleModeId;
  targetPageId: string;
  guessedPageIds: string[];
  status: "playing" | "won" | "lost";
  updatedAt: string;
}

export interface DailyGameStats {
  played: number;
  won: number;
  winRate: number;
  currentStreak: number;
  maxStreak: number;
}

export interface CodexdleWorldContext {
  pages: WikiPage[];
  links: PageLink[];
  pins: MapPin[];
  getCategory: (id: string) => WikiCategory;
}

export const MAX_CODEXDLE_ATTEMPTS = 8;
export const NOT_INFORMED = "Não informado";
export const CODEXDLE_EPOCH_DATE = "2026-12-12";
const BRAZIL_TZ = "America/Sao_Paulo";

export const CODEXDLE_MODE_META: Record<
  CodexdleModeId,
  {
    label: string;
    shortLabel: string;
    entityNoun: string;
    placeholder: string;
    emptyHint: string;
    headers: string[];
  }
> = {
  character: {
    label: "Personagem do Dia",
    shortLabel: "Personagem",
    entityNoun: "Personagem",
    placeholder: "Digite um personagem para chutar...",
    emptyHint:
      "Escolha qualquer personagem acima para comparar Raça, Classe, Afiliação, Localização, Status, Altura e Peso.",
    headers: [
      "Raça",
      "Classe / Papel",
      "Afiliação",
      "Localização",
      "Status",
      "Altura",
      "Peso",
    ],
  },
  item: {
    label: "Item do Dia",
    shortLabel: "Item",
    entityNoun: "Item",
    placeholder: "Digite um item ou artefato para chutar...",
    emptyHint:
      "Escolha qualquer item acima para comparar Tipo, Raridade, Portador, Origem, Sintonização e Valor.",
    headers: [
      "Tipo",
      "Raridade",
      "Portador",
      "Origem",
      "Sintonização",
      "Valor",
    ],
  },
  location: {
    label: "Local do Dia",
    shortLabel: "Local",
    entityNoun: "Local",
    placeholder: "Digite um reino ou local para chutar...",
    emptyHint:
      "Escolha qualquer local acima para comparar Região, Tipo, Clima / Bioma, Governante, População e Perigo.",
    headers: [
      "Região",
      "Tipo",
      "Clima / Bioma",
      "Governante",
      "População",
      "Perigo",
    ],
  },
  general: {
    label: "Codexdle (Geral)",
    shortLabel: "Geral",
    entityNoun: "Página",
    placeholder: "Digite o nome de qualquer página para chutar...",
    emptyHint:
      "Escolha qualquer página da wiki acima para deduzir o desafio geral de hoje.",
    headers: [
      "Tipo",
      "Grupo",
      "Tags",
      "Vínculo",
      "Localização",
      "Relevância",
    ],
  },
};

/**
 * Remove marcações de [[Wikilink|Apelido]] ou [[Wikilink]] para exibição limpa na tabela.
 */
export function cleanInfoboxDisplay(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .trim();
}

/**
 * Formata um caminho de diretório sem barras ("/Locais/Cidade" -> "Locais › Cidade").
 */
export function formatCleanFolder(folderPath: string): string {
  const norm = normalizeFolderPath(folderPath || "/");
  if (norm === "/") return "Geral";
  return norm.split("/").filter(Boolean).join(" › ");
}

/**
 * Extrai número genérico de strings como "1.200", "1,80", "50 mil", "50k", "2 milhões", "500 po".
 */
export function parseQuantityNumber(raw: unknown): number | null {
  const cleaned = cleanInfoboxDisplay(raw);
  if (!cleaned) return null;
  const norm = normalizeTagSearch(cleaned);

  const match = norm.match(/(\d+(?:[.,]\d+)*)/);
  if (!match) return null;

  let numStr = match[1];
  // Se tiver pontos usados como separador de milhar (ex.: 1.200 ou 1.200.000)
  if (/^\d{1,3}(\.\d{3})+$/.test(numStr)) {
    numStr = numStr.replace(/\./g, "");
  } else if (/^\d{1,3}(,\d{3})+$/.test(numStr)) {
    numStr = numStr.replace(/,/g, "");
  } else {
    numStr = numStr.replace(",", ".");
  }

  const base = Number.parseFloat(numStr);
  if (!Number.isFinite(base)) return null;

  if (/\bmilhoes\b|\bmilhao\b|\b\d+m\b/.test(norm)) return base * 1_000_000;
  if (/\bmil\b|\b\d+k\b|\bk\b/.test(norm)) return base * 1_000;
  return base;
}

/**
 * Converte altura ("1.80m", "1,80 m", "180cm") para centímetros.
 */
export function parseHeightCm(raw: unknown): number | null {
  const cleaned = cleanInfoboxDisplay(raw);
  if (!cleaned) return null;
  const norm = normalizeTagSearch(cleaned);

  const match = norm.match(/(\d+(?:[.,]\d+)?)/);
  if (!match) return null;
  const val = Number.parseFloat(match[1].replace(",", "."));
  if (!Number.isFinite(val)) return null;

  if (norm.includes("cm")) return val;
  if (norm.includes("mm")) return val / 10;
  if (/\bm\b|metros|metro|\d+m/.test(norm)) return val * 100;
  return val <= 3.5 ? val * 100 : val;
}

/**
 * Converte peso ("75kg", "500g", "2,5 kg") para quilogramas.
 */
export function parseWeightKg(raw: unknown): number | null {
  const cleaned = cleanInfoboxDisplay(raw);
  if (!cleaned) return null;
  const norm = normalizeTagSearch(cleaned);

  const match = norm.match(/(\d+(?:[.,]\d+)?)/);
  if (!match) return null;
  const val = Number.parseFloat(match[1].replace(",", "."));
  if (!Number.isFinite(val)) return null;

  if (norm.includes("kg") || norm.includes("quilo")) return val;
  if (/\bg\b|grama|\d+g/.test(norm)) return val / 1000;
  if (norm.includes("lb") || norm.includes("libra")) return val * 0.453592;
  return val;
}

/**
 * Converte raridade de RPG em escala ordenada (1..6).
 */
export function parseRarityRank(raw: unknown): number | null {
  const norm = normalizeTagSearch(cleanInfoboxDisplay(raw));
  if (!norm) return null;
  if (norm.includes("artefato") || norm.includes("mitic") || norm.includes("unic")) return 6;
  if (norm.includes("lendari")) return 5;
  if (norm.includes("muito rar")) return 4;
  if (norm.includes("incomum")) return 2;
  if (norm.includes("rar")) return 3;
  if (norm.includes("comum")) return 1;
  return null;
}

/**
 * Converte nível de perigo de local em escala ordenada (1..5).
 */
export function parseDangerRank(raw: unknown): number | null {
  const norm = normalizeTagSearch(cleanInfoboxDisplay(raw));
  if (!norm) return null;
  if (
    norm.includes("mortal") ||
    norm.includes("extrem") ||
    norm.includes("letal") ||
    norm.includes("critic")
  ) {
    return 5;
  }
  if (norm.includes("alt") || norm.includes("perigos")) return 4;
  if (norm.includes("medi") || norm.includes("moderad")) return 3;
  if (norm.includes("baix") || norm.includes("leve")) return 2;
  if (norm.includes("segur") || norm.includes("pacific") || norm.includes("nenhum")) {
    return 1;
  }
  return null;
}

/**
 * Separa um campo de identificação em itens individuais quando contém vírgulas ou ponto-e-vírgula.
 */
export function splitMultiValues(raw: unknown): string[] {
  const cleaned = cleanInfoboxDisplay(raw);
  if (!cleaned) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of cleaned.split(/[,;]+/)) {
    const item = part.trim();
    if (!item) continue;
    const key = normalizeIdentityText(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

/**
 * Compara dois valores textuais da Infobox (incluindo listas separadas por vírgula)
 * tratando ausência como "Não informado".
 * - Ordem dos itens separados por vírgula não importa para dar "match" exato.
 * - Qualquer item em comum (ou subparte separada por "/") resulta em "partial".
 */
export function compareTextField(
  guessRaw: unknown,
  targetRaw: unknown
): {
  displayValue: string;
  items?: string[];
  matchedItems?: string[];
  status: ClueMatchStatus;
  direction: ClueDirection;
} {
  const guessItems = splitMultiValues(guessRaw);
  const targetItems = splitMultiValues(targetRaw);

  if (guessItems.length === 0 && targetItems.length === 0) {
    return { displayValue: NOT_INFORMED, status: "match", direction: null };
  }
  if (guessItems.length === 0) {
    return { displayValue: NOT_INFORMED, status: "miss", direction: null };
  }

  const displayValue = guessItems.join(", ");
  const items = guessItems.length > 1 ? guessItems : undefined;

  if (targetItems.length === 0) {
    return { displayValue, items, status: "miss", direction: null };
  }

  const gNormSet = new Set(
    guessItems.map((i) => normalizeIdentityText(i)).filter(Boolean)
  );
  const tNormSet = new Set(
    targetItems.map((i) => normalizeIdentityText(i)).filter(Boolean)
  );

  // 1. Match exato de conjunto (independente da ordem das vírgulas e flexão de gênero)
  if (
    gNormSet.size > 0 &&
    gNormSet.size === tNormSet.size &&
    [...gNormSet].every((item) => tNormSet.has(item))
  ) {
    return {
      displayValue,
      items,
      matchedItems: items,
      status: "match",
      direction: null,
    };
  }

  // 2. Parcial: pelo menos um item exato em comum
  const exactMatches = guessItems.filter((item) =>
    tNormSet.has(normalizeIdentityText(item))
  );
  if (exactMatches.length > 0) {
    return {
      displayValue,
      items,
      matchedItems: items ? exactMatches : undefined,
      status: "partial",
      direction: null,
    };
  }

  // 3. Parcial: subpartes separadas por "/" ou contenção direta entre itens (ex.: "Elfa da floresta / Humana" vs "Elfo da floresta")
  const expandSubparts = (entry: string) =>
    entry
      .split(/\s*\/\s*/)
      .map((part) => normalizeIdentityText(part))
      .filter((part) => part.length >= 2);

  const tSub = targetItems.flatMap(expandSubparts);
  const tSubSet = new Set(tSub);

  const subMatchedItems = guessItems.filter((entry) => {
    const gSub = expandSubparts(entry);
    return gSub.some(
      (g) =>
        tSubSet.has(g) ||
        tSub.some(
          (t) =>
            (g.length >= 4 && t.includes(g)) ||
            (t.length >= 4 && g.includes(t))
        )
    );
  });

  return {
    displayValue,
    items,
    matchedItems: items && subMatchedItems.length > 0 ? subMatchedItems : undefined,
    status: subMatchedItems.length > 0 ? "partial" : "miss",
    direction: null,
  };
}

/**
 * Compara campos numéricos ou escalas ordenadas retornando direção "higher" (⬆️) ou "lower" (⬇️).
 */
export function compareOrderedField(
  guessRaw: unknown,
  targetRaw: unknown,
  parser: (raw: unknown) => number | null
): { displayValue: string; status: ClueMatchStatus; direction: ClueDirection } {
  const guessClean = cleanInfoboxDisplay(guessRaw);
  const targetClean = cleanInfoboxDisplay(targetRaw);

  if (!guessClean && !targetClean) {
    return { displayValue: NOT_INFORMED, status: "match", direction: null };
  }
  if (!guessClean) {
    return { displayValue: NOT_INFORMED, status: "miss", direction: null };
  }
  if (!targetClean) {
    return { displayValue: guessClean, status: "miss", direction: null };
  }

  const gNum = parser(guessClean);
  const tNum = parser(targetClean);

  if (gNum !== null && tNum !== null) {
    if (Math.abs(gNum - tNum) < 0.01) {
      return { displayValue: guessClean, status: "match", direction: null };
    }
    return {
      displayValue: guessClean,
      status: "miss",
      direction: tNum > gNum ? "higher" : "lower",
    };
  }

  return compareTextField(guessClean, targetClean);
}

/**
 * Compara diretórios com exibição limpa (sem barra "/").
 */
export function compareFolderPaths(
  guessFolder: string,
  targetFolder: string
): { displayValue: string; status: ClueMatchStatus; direction: ClueDirection } {
  const gNorm = normalizeFolderPath(guessFolder || "/");
  const tNorm = normalizeFolderPath(targetFolder || "/");
  const displayValue = formatCleanFolder(gNorm);

  if (gNorm === tNorm) {
    return { displayValue, status: "match", direction: null };
  }

  const gRoot = gNorm.split("/").filter(Boolean)[0] ?? "";
  const tRoot = tNorm.split("/").filter(Boolean)[0] ?? "";
  if (
    gRoot &&
    tRoot &&
    normalizeIdentityText(gRoot) === normalizeIdentityText(tRoot)
  ) {
    return { displayValue, status: "partial", direction: null };
  }

  return { displayValue, status: "miss", direction: null };
}

/**
 * Compara listas de tags exibindo todas (sem truncar com "+1").
 */
export function compareTags(
  guessTags: string[],
  targetTags: string[]
): {
  displayValue: string;
  items?: string[];
  matchedItems?: string[];
  status: ClueMatchStatus;
  direction: ClueDirection;
} {
  const gClean = guessTags.map((t) => t.trim()).filter(Boolean);
  const tClean = targetTags.map((t) => t.trim()).filter(Boolean);

  if (gClean.length === 0 && tClean.length === 0) {
    return { displayValue: NOT_INFORMED, status: "match", direction: null };
  }
  if (gClean.length === 0) {
    return { displayValue: NOT_INFORMED, status: "miss", direction: null };
  }

  const tagItems = gClean.map((t) => `#${t}`);
  const displayValue = tagItems.join(", ");

  if (tClean.length === 0) {
    return { displayValue, items: tagItems, status: "miss", direction: null };
  }

  const gSet = new Set(gClean.map((t) => normalizeIdentityText(t)));
  const tSet = new Set(tClean.map((t) => normalizeIdentityText(t)));

  const matchedTagItems = tagItems.filter((_, idx) =>
    tSet.has(normalizeIdentityText(gClean[idx]))
  );

  if (matchedTagItems.length > 0 && gSet.size === tSet.size && [...gSet].every((t) => tSet.has(t))) {
    return {
      displayValue,
      items: tagItems,
      matchedItems: tagItems,
      status: "match",
      direction: null,
    };
  }
  if (matchedTagItems.length > 0) {
    return {
      displayValue,
      items: tagItems,
      matchedItems: matchedTagItems,
      status: "partial",
      direction: null,
    };
  }
  return { displayValue, items: tagItems, status: "miss", direction: null };
}

/**
 * Retorna a primeira imagem/retrato disponível de uma página (para avatar discreto).
 */
export function getPagePortraitUrl(page: WikiPage): string | null {
  if (page.cover_image_url?.trim()) return page.cover_image_url.trim();
  const gallery = page.infobox_data?.__images;
  if (Array.isArray(gallery)) {
    const found = gallery.find(
      (img) =>
        Boolean(img) &&
        typeof img === "object" &&
        "url" in img &&
        typeof img.url === "string" &&
        img.url.trim().length > 0
    );
    if (found && "url" in found && typeof found.url === "string") {
      return found.url.trim();
    }
  }
  return null;
}

/**
 * Conta quantas conexões/menções (entrada + saída) uma página possui na wiki.
 */
export function countPageConnections(pageId: string, links: PageLink[]): number {
  const connected = new Set<string>();
  for (const link of links) {
    if (link.source_page_id === pageId && link.target_page_id) {
      connected.add(link.target_page_id);
    } else if (link.target_page_id === pageId && link.source_page_id) {
      connected.add(link.source_page_id);
    }
  }
  return connected.size;
}

/**
 * Calcula distância mínima não-direcionada entre duas páginas no Grafo (BFS até 2 passos).
 */
export function computeGraphDistance(
  sourceId: string,
  targetId: string,
  links: PageLink[]
): 0 | 1 | 2 | null {
  if (sourceId === targetId) return 0;

  const adj = new Map<string, Set<string>>();
  for (const link of links) {
    if (!link.source_page_id || !link.target_page_id) continue;
    if (!adj.has(link.source_page_id)) adj.set(link.source_page_id, new Set());
    if (!adj.has(link.target_page_id)) adj.set(link.target_page_id, new Set());
    adj.get(link.source_page_id)!.add(link.target_page_id);
    adj.get(link.target_page_id)!.add(link.source_page_id);
  }

  const neighbors1 = adj.get(sourceId);
  if (!neighbors1 || neighbors1.size === 0) return null;
  if (neighbors1.has(targetId)) return 1;

  for (const mid of neighbors1) {
    const neighbors2 = adj.get(mid);
    if (neighbors2?.has(targetId)) return 2;
  }

  return null;
}

/**
 * Avalia um palpite no Codexdle conforme o modo escolhido.
 * Em "character", o campo "player_name" (Jogador) é intencionalmente omitido.
 */
export function evaluateCodexdleGuess(
  guessedPage: WikiPage,
  targetPage: WikiPage,
  modeId: CodexdleModeId,
  ctx: CodexdleWorldContext
): CodexdleGuessEvaluation {
  const isExactWin = guessedPage.id === targetPage.id;

  if (modeId === "character") {
    return {
      guessedPage,
      isExactWin,
      columns: [
        {
          key: "race",
          label: "Raça",
          ...compareTextField(
            guessedPage.infobox_data?.race,
            targetPage.infobox_data?.race
          ),
        },
        {
          key: "class_or_role",
          label: "Classe / Papel",
          ...compareTextField(
            guessedPage.infobox_data?.class_or_role,
            targetPage.infobox_data?.class_or_role
          ),
        },
        {
          key: "affiliation",
          label: "Afiliação",
          ...compareTextField(
            guessedPage.infobox_data?.affiliation,
            targetPage.infobox_data?.affiliation
          ),
        },
        {
          key: "current_location",
          label: "Localização",
          ...compareTextField(
            guessedPage.infobox_data?.current_location,
            targetPage.infobox_data?.current_location
          ),
        },
        {
          key: "status",
          label: "Status",
          ...compareTextField(
            guessedPage.infobox_data?.status,
            targetPage.infobox_data?.status
          ),
        },
        {
          key: "height",
          label: "Altura",
          ...compareOrderedField(
            guessedPage.infobox_data?.height,
            targetPage.infobox_data?.height,
            parseHeightCm
          ),
        },
        {
          key: "weight",
          label: "Peso",
          ...compareOrderedField(
            guessedPage.infobox_data?.weight,
            targetPage.infobox_data?.weight,
            parseWeightKg
          ),
        },
      ],
    };
  }

  if (modeId === "item") {
    return {
      guessedPage,
      isExactWin,
      columns: [
        {
          key: "item_type",
          label: "Tipo",
          ...compareTextField(
            guessedPage.infobox_data?.item_type,
            targetPage.infobox_data?.item_type
          ),
        },
        {
          key: "rarity",
          label: "Raridade",
          ...compareOrderedField(
            guessedPage.infobox_data?.rarity,
            targetPage.infobox_data?.rarity,
            parseRarityRank
          ),
        },
        {
          key: "owner",
          label: "Portador",
          ...compareTextField(
            guessedPage.infobox_data?.owner,
            targetPage.infobox_data?.owner
          ),
        },
        {
          key: "origin",
          label: "Origem",
          ...compareTextField(
            guessedPage.infobox_data?.origin,
            targetPage.infobox_data?.origin
          ),
        },
        {
          key: "attunement",
          label: "Sintonização",
          ...compareTextField(
            guessedPage.infobox_data?.attunement,
            targetPage.infobox_data?.attunement
          ),
        },
        {
          key: "estimated_value",
          label: "Valor",
          ...compareOrderedField(
            guessedPage.infobox_data?.estimated_value,
            targetPage.infobox_data?.estimated_value,
            parseQuantityNumber
          ),
        },
      ],
    };
  }

  if (modeId === "location") {
    return {
      guessedPage,
      isExactWin,
      columns: [
        {
          key: "region",
          label: "Região",
          ...compareTextField(
            guessedPage.infobox_data?.region,
            targetPage.infobox_data?.region
          ),
        },
        {
          key: "location_type",
          label: "Tipo",
          ...compareTextField(
            guessedPage.infobox_data?.location_type,
            targetPage.infobox_data?.location_type
          ),
        },
        {
          key: "climate",
          label: "Clima / Bioma",
          ...compareTextField(
            guessedPage.infobox_data?.climate,
            targetPage.infobox_data?.climate
          ),
        },
        {
          key: "ruler",
          label: "Governante",
          ...compareTextField(
            guessedPage.infobox_data?.ruler,
            targetPage.infobox_data?.ruler
          ),
        },
        {
          key: "population",
          label: "População",
          ...compareOrderedField(
            guessedPage.infobox_data?.population,
            targetPage.infobox_data?.population,
            parseQuantityNumber
          ),
        },
        {
          key: "danger_level",
          label: "Perigo",
          ...compareOrderedField(
            guessedPage.infobox_data?.danger_level,
            targetPage.infobox_data?.danger_level,
            parseDangerRank
          ),
        },
      ],
    };
  }

  // Modo Geral (todas as páginas)
  const guessCat = ctx.getCategory(guessedPage.category);
  const categoryStatus: ClueMatchStatus =
    guessedPage.category === targetPage.category ? "match" : "miss";

  const folder = compareFolderPaths(
    guessedPage.folder_path,
    targetPage.folder_path
  );
  const tags = compareTags(guessedPage.tags, targetPage.tags);

  const dist = computeGraphDistance(guessedPage.id, targetPage.id, ctx.links);
  const bondCol: {
    displayValue: string;
    status: ClueMatchStatus;
    direction: ClueDirection;
  } =
    dist === 0
      ? { displayValue: "Exato", status: "match", direction: null }
      : dist === 1
        ? { displayValue: "Direto", status: "match", direction: null }
        : dist === 2
          ? { displayValue: "Próximo", status: "partial", direction: null }
          : { displayValue: "Sem vínculo", status: "miss", direction: null };

  const resolvePageLocation = (page: WikiPage): string => {
    const info = page.infobox_data;
    const candidates = [
      info?.current_location,
      info?.region,
      info?.headquarters,
      info?.origin,
    ];
    for (const candidate of candidates) {
      const cleaned = cleanInfoboxDisplay(candidate);
      if (cleaned) return cleaned;
    }
    const pin = ctx.pins.find((p) => p.page_id === page.id && !p.deleted_at);
    return pin?.label?.trim() ?? "";
  };

  const locationCol = compareTextField(
    resolvePageLocation(guessedPage),
    resolvePageLocation(targetPage)
  );

  const guessMentions = countPageConnections(guessedPage.id, ctx.links);
  const targetMentions = countPageConnections(targetPage.id, ctx.links);
  const relevanceCol: {
    displayValue: string;
    status: ClueMatchStatus;
    direction: ClueDirection;
  } = {
    displayValue:
      guessMentions === 1 ? "1 menção" : `${guessMentions} menções`,
    status: guessMentions === targetMentions ? "match" : "miss",
    direction:
      guessMentions === targetMentions
        ? null
        : targetMentions > guessMentions
          ? "higher"
          : "lower",
  };

  return {
    guessedPage,
    isExactWin,
    columns: [
      {
        key: "category",
        label: "Tipo",
        displayValue: guessCat.label,
        status: categoryStatus,
        direction: null,
      },
      { key: "folder", label: "Grupo", ...folder },
      { key: "tags", label: "Tags", ...tags },
      { key: "connections", label: "Vínculo", ...bondCol },
      { key: "location", label: "Localização", ...locationCol },
      { key: "relevance", label: "Relevância", ...relevanceCol },
    ],
  };
}

/**
 * Filtra páginas elegíveis por modo (ignorando spoilers e páginas excluídas).
 */
export function getEligiblePagesForMode(
  pages: WikiPage[],
  modeId: CodexdleModeId
): WikiPage[] {
  const safe = pages.filter((p) => !p.deleted_at && !p.is_spoiler);
  const filtered =
    modeId === "general" ? safe : safe.filter((p) => p.category === modeId);
  return [...filtered].sort((a, b) => a.id.localeCompare(b.id));
}

export function getBrazilDateKey(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: BRAZIL_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);

    const y = parts.find((p) => p.type === "year")?.value;
    const m = parts.find((p) => p.type === "month")?.value;
    const d = parts.find((p) => p.type === "day")?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback UTC-3
  }
  const adjusted = new Date(date.getTime() - 3 * 60 * 60 * 1000);
  return adjusted.toISOString().slice(0, 10);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  utc.setUTCDate(utc.getUTCDate() + deltaDays);
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(utc.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function getDailyEditionNumber(dateKey: string): number {
  const [ey, em, ed] = CODEXDLE_EPOCH_DATE.split("-").map(Number);
  const [y, m, d] = dateKey.split("-").map(Number);
  const epochMs = Date.UTC(ey, em - 1, ed);
  const targetMs = Date.UTC(y, m - 1, d);
  const diff = Math.floor((targetMs - epochMs) / (24 * 60 * 60 * 1000));
  return Math.max(1, diff + 1);
}

export function formatDateKeyBR(dateKey: string): string {
  const [y, m, d] = dateKey.split("-");
  if (!y || !m || !d) return dateKey;
  return `${d}/${m}/${y}`;
}

export function hashSeed(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function pickDailyPageForMode(
  pages: WikiPage[],
  dateKey: string,
  modeId: CodexdleModeId
): WikiPage | null {
  const eligible = getEligiblePagesForMode(pages, modeId);
  if (eligible.length === 0) return null;
  if (eligible.length === 1) return eligible[0];

  const primaryIndex =
    hashSeed(`xere-codex:codexdle:${modeId}:${dateKey}`) % eligible.length;
  const prevDateKey = shiftDateKey(dateKey, -1);
  const prevIndex =
    hashSeed(`xere-codex:codexdle:${modeId}:${prevDateKey}`) % eligible.length;

  const finalIndex =
    primaryIndex === prevIndex ? (primaryIndex + 1) % eligible.length : primaryIndex;

  return eligible[finalIndex] ?? eligible[0];
}

export function getRecentCodexdleHistory(
  pages: WikiPage[],
  todayKey: string,
  modeId: CodexdleModeId,
  daysCount: number = 10
): DailyHistoryEntry[] {
  const eligible = getEligiblePagesForMode(pages, modeId);
  if (eligible.length === 0) return [];

  const entries: DailyHistoryEntry[] = [];
  for (let offset = 1; offset <= daysCount; offset += 1) {
    const dateKey = shiftDateKey(todayKey, -offset);
    // Não gera histórico artificial para datas anteriores ao Dia #1
    if (dateKey < CODEXDLE_EPOCH_DATE) break;
    const page = pickDailyPageForMode(eligible, dateKey, modeId);
    if (!page) continue;
    entries.push({
      dateKey,
      page,
      dayNumber: getDailyEditionNumber(dateKey),
    });
  }
  return entries;
}

export function buildCodexdleShareText(params: {
  dateKey: string;
  modeId: CodexdleModeId;
  evaluations: CodexdleGuessEvaluation[];
  won: boolean;
}): string {
  const { dateKey, modeId, evaluations, won } = params;
  const edition = getDailyEditionNumber(dateKey);
  const modeLabel = CODEXDLE_MODE_META[modeId].label;
  const score = won
    ? `${evaluations.length}/${MAX_CODEXDLE_ATTEMPTS}`
    : `X/${MAX_CODEXDLE_ATTEMPTS}`;

  const rows = evaluations.map((ev) =>
    ev.columns
      .map((col) => {
        if (col.status === "match") return "🟩";
        if (col.status === "partial") return "🟨";
        if (col.direction === "higher") return "⬆️";
        if (col.direction === "lower") return "⬇️";
        return "⬛";
      })
      .join("")
  );

  return [
    `Codex de X'ere — ${modeLabel} #${edition} (${formatDateKeyBR(dateKey)})`,
    `Resultado: ${score}`,
    "",
    ...rows,
  ].join("\n");
}

export function computeCodexdleStats(
  runsByKey: Record<string, StoredCodexdleRun>,
  modeId: CodexdleModeId
): DailyGameStats {
  const completedRuns = Object.values(runsByKey)
    .filter(
      (r) =>
        r.modeId === modeId && (r.status === "won" || r.status === "lost")
    )
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  let played = 0;
  let won = 0;
  let maxStreak = 0;
  let runningStreak = 0;
  let prevWinDate: string | null = null;

  for (const run of completedRuns) {
    played += 1;
    if (run.status === "won") {
      won += 1;
      if (prevWinDate && shiftDateKey(prevWinDate, 1) === run.dateKey) {
        runningStreak += 1;
      } else {
        runningStreak = 1;
      }
      prevWinDate = run.dateKey;
      if (runningStreak > maxStreak) maxStreak = runningStreak;
    } else {
      runningStreak = 0;
      prevWinDate = null;
    }
  }

  const lastCompleted = completedRuns[completedRuns.length - 1];
  const currentStreak = lastCompleted?.status === "won" ? runningStreak : 0;

  return {
    played,
    won,
    winRate: played > 0 ? Math.round((won / played) * 100) : 0,
    currentStreak,
    maxStreak,
  };
}
