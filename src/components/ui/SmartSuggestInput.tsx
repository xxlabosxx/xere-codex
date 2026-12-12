"use client";

import React, { useMemo, useRef, useState } from "react";
import { FileText, Folder, Hash, Link2, Tag } from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import type { WikiPage } from "@/lib/data/types";
import {
  collectExistingTags,
  filterTagSuggestions,
  matchesIdentityQuery,
  normalizeIdentityText,
  normalizeTagSearch,
  scoreIdentityMatch,
} from "@/lib/tags/tag-autocomplete";

export interface PlainSuggestionOption {
  value: string;
  meta?: string;
  kind?: "page" | "tag" | "folder" | "value";
  /** Se true, ao aplicar em modo texto livre, envolve em [[valor]]. */
  wrapAsWikilink?: boolean;
}

interface SmartSuggestInputProps {
  value: string;
  onChange: (value: string) => void;
  pages: WikiPage[];
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
  required?: boolean;
  multiline?: boolean;
  rows?: number;
  /** Permite sugestões de [[wikilink]] ao digitar "[[" */
  enableWikilinks?: boolean;
  /** Permite sugestões de #tag ao digitar "#" */
  enableHashTags?: boolean;
  /** Sugestões contextuais em texto livre (ex.: valores existentes, títulos, pastas, tags) */
  plainSuggestions?: PlainSuggestionOption[];
  /** Se true, inclui também tags existentes nas sugestões em texto livre */
  suggestExistingTagsInPlain?: boolean;
  /** Se true, inclui títulos de páginas existentes nas sugestões em texto livre */
  suggestPagesInPlain?: boolean;
  /** Se true, páginas sugeridas em texto livre são inseridas como [[Título]] */
  insertPlainPagesAsWikilink?: boolean;
  /** Em campos com múltiplos itens separados por vírgula, sugere por token */
  commaSeparated?: boolean;
  maxSuggestions?: number;
  ariaLabel?: string;
}

interface ResolvedSuggestion {
  key: string;
  display: string;
  insertText: string;
  meta?: string;
  kind: "wikilink" | "tag" | "folder" | "value" | "page";
  replaceStart: number;
  replaceEnd: number;
  appendAfter?: string;
}

function getCommaRange(value: string, cursor: number) {
  const safe = Math.max(0, Math.min(cursor, value.length));
  const prevComma = value.lastIndexOf(",", safe - 1);
  const nextComma = value.indexOf(",", safe);
  const start = prevComma === -1 ? 0 : prevComma + 1;
  const end = nextComma === -1 ? value.length : nextComma;
  return {
    start,
    end,
    token: value.slice(start, end).trim(),
  };
}

export function SmartSuggestInput({
  value,
  onChange,
  pages,
  placeholder,
  className = "",
  style,
  required,
  multiline = false,
  rows = 3,
  enableWikilinks = true,
  enableHashTags = true,
  plainSuggestions = [],
  suggestExistingTagsInPlain = false,
  suggestPagesInPlain = false,
  insertPlainPagesAsWikilink = false,
  commaSeparated = false,
  maxSuggestions = 6,
  ariaLabel,
}: SmartSuggestInputProps) {
  const { getCategory } = useWiki();
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const [focused, setFocused] = useState(false);
  const [cursorPos, setCursorPos] = useState(0);
  const [activeIndex, setActiveIndex] = useState(-1);

  const allExistingTags = useMemo(() => collectExistingTags(pages), [pages]);

  const { headerTitle, suggestions } = useMemo<{
    headerTitle: string;
    suggestions: ResolvedSuggestion[];
  }>(() => {
    if (!focused) return { headerTitle: "", suggestions: [] };

    const safeCursor = Math.max(0, Math.min(cursorPos, value.length));
    const beforeCursor = value.slice(0, safeCursor);

    // 1. Trigger [[wikilink
    if (enableWikilinks) {
      const wikiMatch = /\[\[([^[\]\n]*)$/.exec(beforeCursor);
      if (wikiMatch) {
        const query = wikiMatch[1];
        const normQ = normalizeTagSearch(query);
        const start = safeCursor - query.length;
        const suffix = value.slice(safeCursor);
        const hasClosing = suffix.startsWith("]]");

        const matchedPages = pages
          .filter((p) => {
            if (!normQ) return true;
            return (
              matchesIdentityQuery(p.title, query) ||
              matchesIdentityQuery(p.slug, query)
            );
          })
          .sort((a, b) => {
            if (!normQ) return a.title.localeCompare(b.title, "pt-BR");
            const rA = scoreIdentityMatch(a.title, query);
            const rB = scoreIdentityMatch(b.title, query);
            const sA = rA < 0 ? 99 : rA;
            const sB = rB < 0 ? 99 : rB;
            return sA - sB || a.title.localeCompare(b.title, "pt-BR");
          })
          .slice(0, maxSuggestions);

        return {
          headerTitle: "Citar [[Página]]",
          suggestions: matchedPages.map((p) => ({
            key: `wl-${p.id}`,
            display: p.title,
            insertText: hasClosing ? p.title : `${p.title}]]`,
            meta: getCategory(p.category).label,
            kind: "wikilink" as const,
            replaceStart: start,
            replaceEnd: safeCursor,
          })),
        };
      }
    }

    // 2. Trigger #tag
    if (enableHashTags) {
      const tagMatch = /(?:^|[\s(,;])#([a-zA-ZÀ-ÿ0-9_-]{1,40})$/.exec(beforeCursor);
      if (tagMatch) {
        const query = tagMatch[1];
        const start = safeCursor - query.length;
        const matchedTags = filterTagSuggestions(allExistingTags, query, {
          limit: maxSuggestions,
        });

        return {
          headerTitle: "Tags existentes",
          suggestions: matchedTags.map((t) => ({
            key: `ht-${t.tag}`,
            display: t.tag,
            insertText: t.tag,
            meta: String(t.count),
            kind: "tag" as const,
            replaceStart: start,
            replaceEnd: safeCursor,
          })),
        };
      }
    }

    // 3. Sugestões em texto livre (títulos, valores de infobox, pastas, tags)
    const hasPlainPool =
      plainSuggestions.length > 0 ||
      suggestExistingTagsInPlain ||
      suggestPagesInPlain;

    if (!hasPlainPool) {
      return { headerTitle: "", suggestions: [] };
    }

    const range = commaSeparated
      ? getCommaRange(value, safeCursor)
      : { start: 0, end: value.length, token: value.trim() };

    const normQ = normalizeTagSearch(range.token);
    if (!normQ) return { headerTitle: "", suggestions: [] };

    const candidates: Array<{
      option: PlainSuggestionOption;
      rank: number;
    }> = [];
    const seen = new Set<string>();

    const pushCandidate = (opt: PlainSuggestionOption) => {
      const canonVal = normalizeIdentityText(opt.value);
      const normVal = normalizeTagSearch(opt.value);
      const dedupeKey = opt.kind === "folder" || opt.kind === "page" ? normVal : canonVal;
      if (!dedupeKey || seen.has(dedupeKey)) return;
      if (
        normVal === normQ &&
        range.token.toLowerCase() === opt.value.toLowerCase()
      ) {
        return;
      }

      const rank = scoreIdentityMatch(opt.value, range.token);
      if (rank >= 0) {
        seen.add(dedupeKey);
        candidates.push({ option: opt, rank });
      }
    };

    for (const opt of plainSuggestions) {
      pushCandidate(opt);
    }

    if (suggestPagesInPlain) {
      for (const p of pages) {
        pushCandidate({
          value: p.title,
          meta: getCategory(p.category).label,
          kind: "page",
          wrapAsWikilink: insertPlainPagesAsWikilink,
        });
      }
    }

    if (suggestExistingTagsInPlain) {
      for (const t of allExistingTags) {
        pushCandidate({
          value: t.tag,
          meta: `#${t.count}`,
          kind: "tag",
        });
      }
    }

    candidates.sort(
      (a, b) =>
        a.rank - b.rank || a.option.value.localeCompare(b.option.value, "pt-BR")
    );

    const leadingSpace =
      commaSeparated && range.start > 0 && !value.slice(0, range.start).endsWith(" ")
        ? " "
        : "";

    const resolved: ResolvedSuggestion[] = candidates
      .slice(0, maxSuggestions)
      .map(({ option }, idx) => {
        const formatted = option.wrapAsWikilink
          ? `[[${option.value}]]`
          : option.value;
        return {
          key: `pl-${option.kind ?? "val"}-${idx}-${option.value}`,
          display: option.value,
          insertText: `${leadingSpace}${formatted}`,
          meta: option.meta,
          kind: option.kind ?? "value",
          replaceStart: range.start,
          replaceEnd: range.end,
        };
      });

    return {
      headerTitle: "Sugestões",
      suggestions: resolved,
    };
  }, [
    focused,
    cursorPos,
    value,
    enableWikilinks,
    enableHashTags,
    getCategory,
    pages,
    allExistingTags,
    plainSuggestions,
    suggestExistingTagsInPlain,
    suggestPagesInPlain,
    insertPlainPagesAsWikilink,
    commaSeparated,
    maxSuggestions,
  ]);

  const applySuggestion = (item: ResolvedSuggestion) => {
    const prefix = value.slice(0, item.replaceStart);
    const suffix = value.slice(item.replaceEnd);
    const nextValue = `${prefix}${item.insertText}${item.appendAfter ?? ""}${suffix}`;
    const nextCursor =
      prefix.length + item.insertText.length + (item.appendAfter?.length ?? 0);

    onChange(nextValue);
    setCursorPos(nextCursor);
    setActiveIndex(-1);

    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    if (!focused || suggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev <= 0 ? suggestions.length - 1 : prev - 1
      );
    } else if ((e.key === "Enter" || e.key === "Tab") && activeIndex >= 0) {
      e.preventDefault();
      const chosen = suggestions[activeIndex];
      if (chosen) applySuggestion(chosen);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setFocused(false);
      setActiveIndex(-1);
    }
  };

  const renderIcon = (kind: ResolvedSuggestion["kind"]) => {
    switch (kind) {
      case "wikilink":
        return <Link2 className="h-3 w-3 shrink-0 text-amber-400" />;
      case "tag":
        return <Hash className="h-3 w-3 shrink-0 text-amber-500/80" />;
      case "page":
        return <FileText className="h-3 w-3 shrink-0 text-sky-400" />;
      case "folder":
        return <Folder className="h-3 w-3 shrink-0 text-amber-500/80" />;
      default:
        return <Tag className="h-3 w-3 shrink-0 text-[var(--text-muted)]" />;
    }
  };

  const sharedProps = {
    value,
    required,
    placeholder,
    "aria-label": ariaLabel,
    className,
    style,
    onFocus: (
      e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
      setFocused(true);
      setCursorPos(e.target.selectionStart ?? e.target.value.length);
    },
    onBlur: () => {
      setFocused(false);
      setActiveIndex(-1);
    },
    onClick: (
      e: React.MouseEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
      const target = e.currentTarget;
      setCursorPos(target.selectionStart ?? target.value.length);
    },
    onKeyUp: (
      e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
      const target = e.currentTarget;
      setCursorPos(target.selectionStart ?? target.value.length);
    },
    onKeyDown: handleKeyDown,
    onChange: (
      e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
      onChange(e.target.value);
      setCursorPos(e.target.selectionStart ?? e.target.value.length);
      setActiveIndex(-1);
      setFocused(true);
    },
  };

  return (
    <div className="relative w-full">
      {multiline ? (
        <textarea
          ref={(el) => {
            inputRef.current = el;
          }}
          rows={rows}
          {...sharedProps}
        />
      ) : (
        <input
          ref={(el) => {
            inputRef.current = el;
          }}
          {...sharedProps}
        />
      )}

      {focused && suggestions.length > 0 && (
        <div
          role="listbox"
          aria-label={headerTitle}
          className="absolute left-0 top-full z-40 mt-1 w-full min-w-[210px] max-w-sm overflow-hidden rounded-lg border shadow-xl backdrop-blur-md"
          style={{
            backgroundColor: "var(--bg-elevated)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div
            className="flex items-center justify-between border-b px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <span>{headerTitle}</span>
            <span className="font-normal normal-case opacity-80">sugestão</span>
          </div>

          <div className="max-h-44 overflow-y-auto p-1">
            {suggestions.map((item, idx) => {
              const isHighlighted = idx === activeIndex;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="option"
                  aria-selected={isHighlighted}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applySuggestion(item);
                  }}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-xs transition ${
                    isHighlighted
                      ? "bg-[var(--accent-soft)] text-amber-400"
                      : "text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    {renderIcon(item.kind)}
                    <span className="truncate font-medium">{item.display}</span>
                  </span>
                  {item.meta && (
                    <span
                      className="shrink-0 rounded px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]"
                      style={{ backgroundColor: "var(--bg-canvas)" }}
                    >
                      {item.meta}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div
            className="border-t px-2.5 py-1 text-[10px] text-[var(--text-muted)]"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            ↑↓ escolher · Enter/Tab aplicar · Esc fechar
          </div>
        </div>
      )}
    </div>
  );
}
