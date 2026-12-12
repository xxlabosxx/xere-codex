"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  FolderOpen,
  Hash,
  MapPin,
  Network,
  Plus,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import { getCategoryBadgeStyle } from "@/lib/data/infobox-templates";
import {
  collectExistingTags,
  filterTagSuggestions,
  matchesIdentityQuery,
  normalizeTagSearch,
} from "@/lib/tags/tag-autocomplete";

interface CommandPaletteProps {
  open: boolean;
  initialQuery?: string;
  onClose: () => void;
}

export function CommandPalette({
  open,
  initialQuery = "",
  onClose,
}: CommandPaletteProps) {
  const router = useRouter();
  const { pages, pins, getCategory } = useWiki();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (open) setQuery(initialQuery);
  }, [open, initialQuery]);

  const allExistingTags = useMemo(() => collectExistingTags(pages), [pages]);

  const tagSuggestions = useMemo(
    () => filterTagSuggestions(allExistingTags, query, { limit: 6 }),
    [allExistingTags, query]
  );

  const filteredPages = useMemo(() => {
    const rawQ = query.trim();
    const normQ = normalizeTagSearch(rawQ);
    if (!normQ) return pages.slice(0, 8);
    if (rawQ.startsWith("#")) {
      return pages
        .filter((p) => p.tags.some((t) => matchesIdentityQuery(t, rawQ)))
        .slice(0, 12);
    }
    return pages
      .filter((p) => {
        const infoboxValues = Object.entries(p.infobox_data ?? {})
          .filter(([k, v]) => k !== "custom_fields" && !k.startsWith("__") && typeof v === "string")
          .map(([, v]) => v as string);
        const haystack = [
          p.title,
          p.summary,
          p.folder_path,
          ...p.tags,
          ...infoboxValues,
          getCategory(p.category).label,
        ].join(" ");
        return matchesIdentityQuery(haystack, rawQ);
      })
      .slice(0, 12);
  }, [getCategory, pages, query]);

  const filteredPins = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    return pins
      .filter(
        (pin) =>
          matchesIdentityQuery(pin.label, q) ||
          matchesIdentityQuery(pin.short_description, q)
      )
      .slice(0, 5);
  }, [pins, query]);

  if (!open) return null;

  const navigate = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-start justify-center bg-black/70 px-4 pt-20 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-xl border shadow-2xl"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 border-b px-4 py-3"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <Search className="h-4 w-4 shrink-0 text-amber-500" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar páginas, #tags, pastas ou locais no mapa..."
            className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--text-muted)]"
          />
          <button
            onClick={onClose}
            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
            aria-label="Fechar busca"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {/* Sugestões compactas de tags existentes */}
          {tagSuggestions.length > 0 && (
            <div
              className="mb-2 flex flex-wrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Tags:
              </span>
              {tagSuggestions.map((item) => (
                <button
                  key={item.tag}
                  type="button"
                  onClick={() => setQuery(`#${item.tag}`)}
                  className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium text-amber-400 transition hover:bg-[var(--accent-soft)]"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <Hash className="h-2.5 w-2.5" />
                  <span>{item.tag}</span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {item.count}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Atalhos rápidos */}
          <div className="mb-2 flex flex-wrap gap-1.5 px-2 pt-1">
            <button
              onClick={() => navigate("/wiki/new")}
              className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-[var(--bg-hover)]"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <Plus className="h-3.5 w-3.5 text-amber-500" />
              Nova Página
            </button>
            <button
              onClick={() => navigate("/map")}
              className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-[var(--bg-hover)]"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <MapPin className="h-3.5 w-3.5 text-sky-400" />
              Mapa Interativo
            </button>
            <button
              onClick={() => navigate("/graph")}
              className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-[var(--bg-hover)]"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <Network className="h-3.5 w-3.5 text-purple-400" />
              Grafo de Conexões
            </button>
          </div>

          <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Páginas da Wiki ({filteredPages.length})
          </div>

          {filteredPages.length === 0 ? (
            <div className="px-3 py-6 text-center text-sm text-[var(--text-muted)]">
              Nenhuma página encontrada para &ldquo;{query}&rdquo;.
              {query.trim().length > 1 && (
                <div className="mt-2">
                  <button
                    onClick={() =>
                      navigate(`/wiki/new?title=${encodeURIComponent(query.trim())}`)
                    }
                    className="inline-flex items-center gap-1.5 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-500"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Criar página &ldquo;{query.trim()}&rdquo;
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-0.5">
              {filteredPages.map((page) => {
                const cat = getCategory(page.category);
                return (
                  <button
                    key={page.id}
                    onClick={() => navigate(`/wiki/${page.slug}`)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition hover:bg-[var(--bg-hover)]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 truncate text-sm font-medium">
                          <span>{page.title}</span>
                          {page.is_spoiler && (
                            <span className="inline-flex items-center gap-1 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-400">
                              <ShieldAlert className="h-2.5 w-2.5" />
                              Spoiler
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 truncate text-xs text-[var(--text-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <FolderOpen className="h-3 w-3" />
                            {page.folder_path}
                          </span>
                          {page.summary && <span>• {page.summary}</span>}
                        </div>
                      </div>
                    </div>
                    <span
                      className="shrink-0 rounded border px-2 py-0.5 text-[11px] font-medium"
                      style={getCategoryBadgeStyle(cat.color)}
                    >
                      {cat.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {filteredPins.length > 0 && (
            <div className="mt-3">
              <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Locais no Mapa ({filteredPins.length})
              </div>
              {filteredPins.map((pin) => (
                <button
                  key={pin.id}
                  onClick={() => navigate(`/map?pin=${pin.id}`)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left transition hover:bg-[var(--bg-hover)]"
                >
                  <MapPin className="h-4 w-4 shrink-0 text-amber-500" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{pin.label}</div>
                    {pin.short_description && (
                      <div className="truncate text-xs text-[var(--text-muted)]">
                        {pin.short_description}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
