import type { WikiPage } from "@/lib/data/types";

export interface TagSuggestion {
  tag: string;
  count: number;
}

export interface CommaTokenContext {
  token: string;
  start: number;
  end: number;
  otherTokens: string[];
}

/**
 * Normaliza texto para comparação flexível:
 * - Remove acentos (NFD)
 * - Converte para minúsculas
 * - Remove "#" inicial
 * - Converte hífens/underscores em espaços e limpa pontuação nas pontas
 *   (ex: "Guil-" -> "guil", "Reino de " -> "reino de")
 */
export function normalizeTagSearch(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^#+/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Coleta todas as tags existentes nas páginas acessíveis com contagem de uso.
 */
export function collectExistingTags(
  pages: Pick<WikiPage, "tags">[]
): TagSuggestion[] {
  const counts = new Map<string, number>();

  for (const page of pages) {
    for (const rawTag of page.tags) {
      const cleaned = rawTag.replace(/^#/, "").trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "pt-BR"));
}

/**
 * Filtra e ordena sugestões de tags existentes sem nunca alterar o texto do usuário.
 * Prioridade:
 *  0 — prefixo exato da tag (ex: "Reino de " -> "reino de ...")
 *  1 — prefixo de alguma palavra da tag (ex: "Guil-" -> "associação da guilda")
 *  2 — substring em qualquer posição
 */
export function filterTagSuggestions(
  allTags: TagSuggestion[],
  rawQuery: string,
  options?: {
    exclude?: string[];
    limit?: number;
    allowEmpty?: boolean;
  }
): TagSuggestion[] {
  const limit = options?.limit ?? 6;
  const allowEmpty = options?.allowEmpty ?? false;
  const excludedSet = new Set(
    (options?.exclude ?? []).map((t) => normalizeTagSearch(t)).filter(Boolean)
  );

  const normalizedQuery = normalizeTagSearch(rawQuery);
  if (!normalizedQuery) {
    if (!allowEmpty) return [];
    return allTags
      .filter((item) => !excludedSet.has(normalizeTagSearch(item.tag)))
      .slice(0, limit);
  }

  const scored: Array<{ item: TagSuggestion; rank: number }> = [];

  for (const item of allTags) {
    const normTag = normalizeTagSearch(item.tag);
    if (!normTag || excludedSet.has(normTag)) continue;
    // Se já é exatamente igual ao que foi digitado, não precisa poluir a lista
    if (normTag === normalizedQuery && rawQuery.trim().toLowerCase().replace(/^#/, "") === item.tag.toLowerCase()) {
      continue;
    }

    let rank = -1;
    if (normTag.startsWith(normalizedQuery)) {
      rank = 0;
    } else {
      const words = normTag.split(" ");
      if (words.some((w) => w.startsWith(normalizedQuery))) {
        rank = 1;
      } else if (normTag.includes(normalizedQuery)) {
        rank = 2;
      }
    }

    if (rank >= 0) {
      scored.push({ item, rank });
    }
  }

  scored.sort(
    (a, b) =>
      a.rank - b.rank ||
      b.item.count - a.item.count ||
      a.item.tag.localeCompare(b.item.tag, "pt-BR")
  );

  return scored.slice(0, limit).map((s) => s.item);
}

/**
 * Em um input de tags separadas por vírgula, identifica o trecho (token) atual sob o cursor.
 */
export function getActiveCommaToken(
  value: string,
  cursorPos: number
): CommaTokenContext {
  const safeCursor = Math.max(0, Math.min(cursorPos, value.length));
  const lastCommaBefore = value.lastIndexOf(",", safeCursor - 1);
  const nextCommaAfter = value.indexOf(",", safeCursor);

  const start = lastCommaBefore === -1 ? 0 : lastCommaBefore + 1;
  const end = nextCommaAfter === -1 ? value.length : nextCommaAfter;
  const token = value.slice(start, end).trim();

  const beforeTokens =
    start > 0
      ? value
          .slice(0, start - 1)
          .split(",")
          .map((t) => t.replace(/^#/, "").trim())
          .filter(Boolean)
      : [];
  const afterTokens =
    end < value.length
      ? value
          .slice(end + 1)
          .split(",")
          .map((t) => t.replace(/^#/, "").trim())
          .filter(Boolean)
      : [];

  return {
    token,
    start,
    end,
    otherTokens: [...beforeTokens, ...afterTokens],
  };
}

/**
 * Aplica uma sugestão apenas no token atual (quando o usuário clica ou confirma explicitamente).
 */
export function applyCommaTokenSuggestion(
  value: string,
  range: Pick<CommaTokenContext, "start" | "end">,
  suggestion: string
): { nextValue: string; nextCursor: number } {
  const prefix = value.slice(0, range.start);
  const suffix = value.slice(range.end);

  const needsLeadingSpace = prefix.length > 0 && !prefix.endsWith(" ");
  const leading = needsLeadingSpace ? " " : "";

  const trimmedSuffix = suffix.replace(/^\s*/, "");
  if (trimmedSuffix.startsWith(",")) {
    const nextValue = `${prefix}${leading}${suggestion}${suffix}`;
    const nextCursor = prefix.length + leading.length + suggestion.length;
    return { nextValue, nextCursor };
  }

  const nextValue = `${prefix}${leading}${suggestion}, ${trimmedSuffix}`;
  const nextCursor = prefix.length + leading.length + suggestion.length + 2;
  return { nextValue, nextCursor };
}
