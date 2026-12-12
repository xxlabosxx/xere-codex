"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ExternalLink, Maximize2, Network, Search, X, ZoomIn, ZoomOut } from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import {
  getCategoryBadgeStyle,
  UNCATEGORIZED_CATEGORY,
  UNCATEGORIZED_ID,
} from "@/lib/data/infobox-templates";
import type { PageCategory } from "@/lib/data/types";
import { TagSuggestionPopover } from "@/components/ui/TagSuggestionPopover";
import {
  collectExistingTags,
  filterTagSuggestions,
  matchesIdentityQuery,
  normalizeTagSearch,
} from "@/lib/tags/tag-autocomplete";
import type {
  GraphLinkItem,
  GraphNodeItem,
} from "@/components/graph/KnowledgeGraphCanvas";

const KnowledgeGraphCanvas = dynamic(
  () =>
    import("@/components/graph/KnowledgeGraphCanvas").then(
      (mod) => mod.KnowledgeGraphCanvas
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center text-sm text-[var(--text-muted)]">
        Renderizando grafo de conexões...
      </div>
    ),
  }
);

export default function GraphPage() {
  const { pages, links, categories, getCategory } = useWiki();
  const [filterCat, setFilterCat] = useState<PageCategory | "all">("all");
  const [search, setSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [tagActiveIndex, setTagActiveIndex] = useState(-1);
  const [selectedNode, setSelectedNode] = useState<GraphNodeItem | null>(null);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [zoomInTrigger, setZoomInTrigger] = useState(0);
  const [zoomOutTrigger, setZoomOutTrigger] = useState(0);

  const allExistingTags = useMemo(() => collectExistingTags(pages), [pages]);
  const tagSuggestions = useMemo(() => {
    if (!searchFocused) return [];
    return filterTagSuggestions(allExistingTags, search, {
      limit: allExistingTags.length || 200,
    });
  }, [allExistingTags, search, searchFocused]);

  const applyGraphTagSuggestion = (tag: string) => {
    setSearch(`#${tag}`);
    setTagActiveIndex(-1);
    setSearchFocused(false);
  };

  const handleGraphSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!searchFocused || tagSuggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setTagActiveIndex((prev) => (prev + 1) % tagSuggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setTagActiveIndex((prev) =>
        prev <= 0 ? tagSuggestions.length - 1 : prev - 1
      );
    } else if ((e.key === "Enter" || e.key === "Tab") && tagActiveIndex >= 0) {
      e.preventDefault();
      const chosen = tagSuggestions[tagActiveIndex];
      if (chosen) applyGraphTagSuggestion(chosen.tag);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setSearchFocused(false);
      setTagActiveIndex(-1);
    }
  };

  const activeCategoryIds = useMemo(
    () => new Set(categories.map((c) => c.id)),
    [categories]
  );

  const hasUncategorizedPages = useMemo(
    () => pages.some((p) => !activeCategoryIds.has(p.category)),
    [activeCategoryIds, pages]
  );

  const filterableCategories = useMemo(
    () =>
      hasUncategorizedPages || filterCat === UNCATEGORIZED_ID
        ? [...categories, UNCATEGORIZED_CATEGORY]
        : categories,
    [categories, filterCat, hasUncategorizedPages]
  );

  const { graphNodes, graphLinks } = useMemo(() => {
    const rawQ = search.trim();
    const isTagOnly = rawQ.startsWith("#");
    const normQ = normalizeTagSearch(rawQ);
    const filteredPages = pages.filter((p) => {
      const effectiveCat = activeCategoryIds.has(p.category)
        ? p.category
        : UNCATEGORIZED_ID;
      if (filterCat !== "all" && effectiveCat !== filterCat) return false;
      if (normQ) {
        if (isTagOnly) {
          const hasTag = p.tags.some((t) => matchesIdentityQuery(t, rawQ));
          if (!hasTag) return false;
        } else {
          const hay = `${p.title} ${p.tags.join(" ")}`;
          if (!matchesIdentityQuery(hay, rawQ)) return false;
        }
      }
      return true;
    });

    const visibleIds = new Set(filteredPages.map((p) => p.id));
    const degreeCount = new Map<string, number>();

    const validLinks: GraphLinkItem[] = [];
    for (const l of links) {
      if (
        l.target_page_id &&
        visibleIds.has(l.source_page_id) &&
        visibleIds.has(l.target_page_id) &&
        l.source_page_id !== l.target_page_id
      ) {
        validLinks.push({ source: l.source_page_id, target: l.target_page_id });
        degreeCount.set(l.source_page_id, (degreeCount.get(l.source_page_id) ?? 0) + 1);
        degreeCount.set(l.target_page_id, (degreeCount.get(l.target_page_id) ?? 0) + 1);
      }
    }

    const nodes: GraphNodeItem[] = filteredPages.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      category: p.category,
      color: getCategory(p.category).color,
      degree: degreeCount.get(p.id) ?? 0,
    }));

    return { graphNodes: nodes, graphLinks: validLinks };
  }, [activeCategoryIds, filterCat, getCategory, links, pages, search]);

  const selectedPage = useMemo(
    () => (selectedNode ? pages.find((p) => p.id === selectedNode.id) ?? null : null),
    [pages, selectedNode]
  );

  return (
    <div className="relative h-[calc(100vh-3.5rem)] w-full overflow-hidden">
      {/* Controles flutuantes */}
      <div className="pointer-events-none absolute left-3 right-3 top-3 z-20 flex flex-wrap items-center justify-between gap-2">
        <div
          className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-xl border p-2 shadow-xl backdrop-blur-md"
          style={{
            backgroundColor: "color-mix(in srgb, var(--bg-surface) 90%, transparent)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <span className="inline-flex items-center gap-1.5 px-2 text-xs font-semibold">
            <Network className="h-4 w-4 text-amber-500" />
            Grafo ({graphNodes.length} nós, {graphLinks.length} links)
          </span>

          <div className="relative">
            <div className="flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}>
              <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                value={search}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => {
                  setSearchFocused(false);
                  setTagActiveIndex(-1);
                }}
                onKeyDown={handleGraphSearchKeyDown}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setTagActiveIndex(-1);
                  setSearchFocused(true);
                }}
                placeholder="Filtrar nó ou #tag..."
                className="w-36 bg-transparent outline-none"
              />
            </div>

            {searchFocused && tagSuggestions.length > 0 && (
              <TagSuggestionPopover
                suggestions={tagSuggestions}
                activeIndex={tagActiveIndex}
                onSelect={applyGraphTagSuggestion}
                onHoverIndex={setTagActiveIndex}
                className="absolute left-0 top-full mt-1.5"
              />
            )}
          </div>

          <select
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value as PageCategory | "all")}
            className="rounded-lg border px-2.5 py-1 text-xs outline-none"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <option value="all">Todas categorias</option>
            {filterableCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        {/* Legenda responsiva */}
        <div
          className="pointer-events-auto hidden max-w-2xl flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border px-3 py-2 text-[11px] backdrop-blur-md lg:flex"
          style={{
            backgroundColor: "color-mix(in srgb, var(--bg-surface) 90%, transparent)",
            borderColor: "var(--border-subtle)",
          }}
        >
          {filterableCategories.map((cat) => (
            <span key={cat.id} className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: cat.color }}
              />
              <span className="truncate max-w-[130px]">{cat.label}</span>
            </span>
          ))}
        </div>
      </div>

      <KnowledgeGraphCanvas
        nodes={graphNodes}
        links={graphLinks}
        selectedNodeId={selectedNode?.id ?? null}
        fitTrigger={fitTrigger}
        zoomInTrigger={zoomInTrigger}
        zoomOutTrigger={zoomOutTrigger}
        onSelectNode={(n) => setSelectedNode(n)}
      />

      {/* Controles de Zoom / Centralizar */}
      <div
        className="absolute bottom-4 right-4 z-20 flex flex-col gap-1.5 rounded-xl border p-1.5 shadow-xl backdrop-blur-md"
        style={{
          backgroundColor: "color-mix(in srgb, var(--bg-surface) 90%, transparent)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <button
          type="button"
          onClick={() => setZoomInTrigger((n) => n + 1)}
          className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          title="Aproximar zoom"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setZoomOutTrigger((n) => n + 1)}
          className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          title="Afastar zoom"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setFitTrigger((n) => n + 1)}
          className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          title="Centralizar grafo"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
      </div>

      {selectedPage && (
        <div
          className="absolute bottom-4 left-4 z-20 w-80 rounded-2xl border p-4 shadow-2xl backdrop-blur-md"
          style={{
            backgroundColor: "color-mix(in srgb, var(--bg-surface) 95%, transparent)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <span
              className="inline-block rounded border px-2 py-0.5 text-[10px] font-semibold"
              style={getCategoryBadgeStyle(getCategory(selectedPage.category).color)}
            >
              {getCategory(selectedPage.category).label}
            </span>
            <button
              type="button"
              onClick={() => setSelectedNode(null)}
              className="rounded-lg p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              title="Fechar detalhes"
              aria-label="Fechar detalhes do nó"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <h3 className="font-display mt-1.5 text-lg font-bold">
            {selectedPage.title}
          </h3>
          <p className="mt-1 line-clamp-3 text-xs text-[var(--text-secondary)]">
            {selectedPage.summary || "Sem resumo cadastrado."}
          </p>
          <Link
            href={`/wiki/${selectedPage.slug}`}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-500"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Abrir Página
          </Link>
        </div>
      )}
    </div>
  );
}
