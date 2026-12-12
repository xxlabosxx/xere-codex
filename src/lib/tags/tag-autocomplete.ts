import type { WikiPage } from "@/lib/data/types";
import {
  matchesIdentityQuery,
  normalizeBaseText,
  normalizeIdentityText,
  scoreIdentityMatch,
} from "@/lib/text/gender-normalizer";

export { matchesIdentityQuery, normalizeIdentityText, scoreIdentityMatch };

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
  return normalizeBaseText(input);
}

/**
 * Coleta todas as tags existentes nas páginas acessíveis com contagem de uso,
 * agrupando variações de gênero/acento (ex.: #aliada + #aliado, #humana + #humano)
 * sob a grafia mais frequente.
 */
export function collectExistingTags(
  pages: Pick<WikiPage, "tags">[]
): TagSuggestion[] {
  const groups = new Map<
    string,
    { total: number; variants: Map<string, number> }
  >();

  for (const page of pages) {
    // Evita contar duas tags equivalentes na mesma página em duplicidade
    const seenInPage = new Set<string>();
    for (const rawTag of page.tags) {
      const cleaned = rawTag.replace(/^#/, "").trim();
      if (!cleaned) continue;
      const displayForm = cleaned.toLowerCase();
      const canonicalKey = normalizeIdentityText(displayForm);
      if (!canonicalKey) continue;

      let group = groups.get(canonicalKey);
      if (!group) {
        group = { total: 0, variants: new Map() };
        groups.set(canonicalKey, group);
      }
      group.variants.set(
        displayForm,
        (group.variants.get(displayForm) ?? 0) + 1
      );
      if (!seenInPage.has(canonicalKey)) {
        seenInPage.add(canonicalKey);
        group.total += 1;
      }
    }
  }

  return Array.from(groups.entries())
    .map(([canonicalKey, { total, variants }]) => {
      const preferredTag = Array.from(variants.entries()).sort((a, b) => {
        if (b[1] !== a[1]) return b[1] - a[1];
        const aIsCanon = normalizeTagSearch(a[0]) === canonicalKey ? 0 : 1;
        const bIsCanon = normalizeTagSearch(b[0]) === canonicalKey ? 0 : 1;
        if (aIsCanon !== bIsCanon) return aIsCanon - bIsCanon;
        return a[0].localeCompare(b[0], "pt-BR");
      })[0][0];
      return { tag: preferredTag, count: total };
    })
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
    (options?.exclude ?? []).map((t) => normalizeIdentityText(t)).filter(Boolean)
  );

  const normalizedQuery = normalizeTagSearch(rawQuery);
  if (!normalizedQuery) {
    if (!allowEmpty) return [];
    return allTags
      .filter((item) => !excludedSet.has(normalizeIdentityText(item.tag)))
      .slice(0, limit);
  }

  const scored: Array<{ item: TagSuggestion; rank: number }> = [];

  for (const item of allTags) {
    const canonTag = normalizeIdentityText(item.tag);
    if (!canonTag || excludedSet.has(canonTag)) continue;
    // Se já é exatamente igual ao que foi digitado, não precisa poluir a lista
    if (
      normalizeTagSearch(item.tag) === normalizedQuery &&
      rawQuery.trim().toLowerCase().replace(/^#/, "") === item.tag.toLowerCase()
    ) {
      continue;
    }

    const rank = scoreIdentityMatch(item.tag, rawQuery);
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
