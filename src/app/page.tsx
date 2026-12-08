"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Clock,
  Edit3,
  FilePlus2,
  Map as MapIcon,
  Network,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import {
  getCategoryBadgeStyle,
  UNCATEGORIZED_CATEGORY,
  UNCATEGORIZED_ID,
} from "@/lib/data/infobox-templates";
import type { PageCategory, WikiCategory } from "@/lib/data/types";
import { formatDateTime } from "@/lib/utils";
import {
  canDeleteCategory,
  canManageCategories,
  isStaff,
} from "@/lib/permissions";
import { WikilinkText } from "@/components/wiki/WikilinkText";
import {
  CategoryDeleteModal,
  CategoryFormModal,
} from "@/components/wiki/CategoryManagerModal";

export default function HomePage() {
  const {
    settings,
    categories,
    getCategory,
    currentUser,
    pages,
    pins,
    maps,
    links,
    createCategory,
    updateCategory,
    deleteCategory,
  } = useWiki();
  const [selectedCategory, setSelectedCategory] = useState<PageCategory | null>(null);
  const [categoryFormOpen, setCategoryFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<WikiCategory | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<WikiCategory | null>(null);

  const staff = isStaff(currentUser);
  const allowManageCategories = canManageCategories(currentUser);
  const allowDeleteCategory = canDeleteCategory(currentUser);

  const activeCategoryIds = useMemo(
    () => new Set(categories.map((c) => c.id)),
    [categories]
  );

  const countsByCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const cat of categories) {
      counts[cat.id] = 0;
    }
    counts[UNCATEGORIZED_ID] = 0;

    for (const p of pages) {
      const effectiveId = activeCategoryIds.has(p.category)
        ? p.category
        : UNCATEGORIZED_ID;
      counts[effectiveId] = (counts[effectiveId] ?? 0) + 1;
    }
    return counts;
  }, [activeCategoryIds, categories, pages]);

  const visibleCategories = useMemo(() => {
    const list = [...categories];
    if (
      (countsByCategory[UNCATEGORIZED_ID] ?? 0) > 0 ||
      selectedCategory === UNCATEGORIZED_ID
    ) {
      list.push(UNCATEGORIZED_CATEGORY);
    }
    return list;
  }, [categories, countsByCategory, selectedCategory]);

  const displayedPages = useMemo(() => {
    if (!selectedCategory) return pages.slice(0, 6);
    if (selectedCategory === UNCATEGORIZED_ID) {
      return pages
        .filter((p) => !activeCategoryIds.has(p.category))
        .slice(0, 24);
    }
    return pages.filter((p) => p.category === selectedCategory).slice(0, 24);
  }, [activeCategoryIds, pages, selectedCategory]);

  const selectedCategoryMeta = selectedCategory
    ? getCategory(selectedCategory)
    : null;

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-4 lg:p-8">
      {/* Hero do Mundo (100% dinâmico via wiki_settings) */}
      <section
        className="relative overflow-hidden rounded-2xl border p-6 lg:p-8"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-400">
              <Sparkles className="h-3.5 w-3.5" />
              Wiki Colaborativa de RPG
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight lg:text-4xl">
              {settings.world_name}
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)] lg:text-base">
              {settings.description}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/wiki/new"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-500"
            >
              <FilePlus2 className="h-4 w-4" />
              Nova Página
            </Link>
            <Link
              href="/map"
              className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition hover:bg-[var(--bg-hover)]"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <MapIcon className="h-4 w-4 text-amber-500" />
              Explorar Mapa ({pins.length})
            </Link>
            <Link
              href="/graph"
              className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition hover:bg-[var(--bg-hover)]"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <Network className="h-4 w-4 text-sky-400" />
              Grafo ({links.length})
            </Link>
            {staff && (
              <Link
                href="/import"
                className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition hover:bg-[var(--bg-hover)]"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <Upload className="h-4 w-4 text-purple-400" />
                Importar Obsidian
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Cards de Categorias (CRUD + layout responsivo) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold">Explorar por Categoria</h2>
          <div className="flex flex-wrap items-center gap-2">
            {selectedCategory && selectedCategoryMeta && (
              <button
                type="button"
                onClick={() => setSelectedCategory(null)}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs text-amber-400 hover:bg-[var(--bg-hover)]"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <X className="h-3 w-3" />
                Limpar filtro ({selectedCategoryMeta.label})
              </button>
            )}

            {allowManageCategories && (
              <button
                type="button"
                onClick={() => {
                  setEditingCategory(null);
                  setCategoryFormOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-400 transition hover:bg-amber-500/20"
              >
                <Plus className="h-3.5 w-3.5" />
                Nova Categoria
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {visibleCategories.map((meta) => {
            const active = selectedCategory === meta.id;
            const isUncategorized = meta.id === UNCATEGORIZED_ID;
            const count = countsByCategory[meta.id] ?? 0;

            return (
              <div
                key={meta.id}
                className={`group relative flex flex-col justify-between rounded-xl border p-4 transition ${
                  active
                    ? "border-amber-500 bg-[var(--accent-soft)] ring-1 ring-amber-500/40"
                    : "hover:border-amber-500/40"
                }`}
                style={
                  active
                    ? undefined
                    : {
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                      }
                }
              >
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setSelectedCategory((prev) =>
                      prev === meta.id ? null : meta.id
                    )
                  }
                  className="w-full text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className="mb-2 h-1.5 w-8 rounded-full"
                      style={{ backgroundColor: meta.color }}
                    />
                    {!isUncategorized && allowManageCategories && (
                      <span className="h-5 w-12 shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <div className="text-2xl font-bold">{count}</div>
                  <div className="mt-0.5 break-words text-xs leading-snug text-[var(--text-muted)]">
                    {meta.pluralLabel}
                  </div>
                </button>

                {!isUncategorized && allowManageCategories && (
                  <div className="absolute right-2.5 top-2.5 flex items-center gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingCategory(meta);
                        setCategoryFormOpen(true);
                      }}
                      className="rounded-md p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-amber-400"
                      title={`Editar categoria "${meta.label}"`}
                      aria-label={`Editar categoria ${meta.label}`}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>

                    {allowDeleteCategory && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeletingCategory(meta);
                        }}
                        className="rounded-md p-1.5 text-[var(--text-muted)] transition hover:bg-rose-500/15 hover:text-rose-400"
                        title={`Excluir categoria "${meta.label}"`}
                        aria-label={`Excluir categoria ${meta.label}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Atualizadas Recentemente (ou filtradas) + Resumo do Mapa */}
      <section className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display flex items-center gap-2 text-lg font-bold">
              <Clock className="h-4 w-4 text-amber-500" />
              {selectedCategoryMeta
                ? selectedCategoryMeta.pluralLabel
                : "Atualizadas Recentemente"}
            </h2>
            <span className="text-xs text-[var(--text-muted)]">
              {selectedCategory
                ? `${displayedPages.length} nesta categoria`
                : `${pages.length} páginas acessíveis`}
            </span>
          </div>

          {displayedPages.length === 0 ? (
            <div
              className="rounded-xl border p-8 text-center text-xs text-[var(--text-muted)]"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              Nenhuma página nesta categoria ainda. Que tal criar a primeira?
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {displayedPages.map((page) => {
                const meta = getCategory(page.category);
                return (
                  <Link
                    key={page.id}
                    href={`/wiki/${page.slug}`}
                    className="group flex flex-col justify-between rounded-xl border p-4 transition hover:border-amber-500/50 hover:bg-[var(--bg-elevated)]"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-base font-bold group-hover:text-amber-400">
                          {page.title}
                        </h3>
                        <span
                          className="shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                          style={getCategoryBadgeStyle(meta.color)}
                        >
                          {meta.label}
                        </span>
                      </div>
                      {page.is_spoiler && (
                        <span className="mt-1 inline-flex items-center gap-1 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-400">
                          <ShieldAlert className="h-2.5 w-2.5" />
                          Spoiler
                        </span>
                      )}
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {page.summary ? (
                          <WikilinkText text={page.summary} pages={pages} interactive={false} />
                        ) : (
                          "Sem resumo cadastrado."
                        )}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span className="truncate">{page.folder_path}</span>
                      <span>{formatDateTime(page.updated_at)}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Destaque do Mapa */}
        <div className="space-y-3">
          <h2 className="font-display flex items-center gap-2 text-lg font-bold">
            <BookOpen className="h-4 w-4 text-amber-500" />
            Mapa do Universo
          </h2>
          <div
            className="overflow-hidden rounded-xl border"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            {maps[0] ? (
              <>
                <div className="relative aspect-video overflow-hidden bg-black/40">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={maps[0].image_url}
                    alt={maps[0].name}
                    className="h-full w-full object-cover opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3">
                    <div className="font-display text-sm font-bold text-white">
                      {maps[0].name}
                    </div>
                    <div className="text-xs text-slate-300">
                      {pins.length} pontos clicáveis marcados
                    </div>
                  </div>
                </div>
                <div className="p-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Dê zoom no mapa, explore regiões e clique nos marcadores para abrir as páginas das cidades e locais.
                  </p>
                  <Link
                    href="/map"
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-500"
                  >
                    <MapIcon className="h-3.5 w-3.5" />
                    Abrir Mapa Interativo
                  </Link>
                </div>
              </>
            ) : (
              <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                Nenhum mapa base enviado ainda. Mestres e Admins podem enviar uma imagem na aba Mapa.
              </div>
            )}
          </div>
        </div>
      </section>

      <CategoryFormModal
        open={categoryFormOpen}
        editingCategory={editingCategory}
        onClose={() => {
          setCategoryFormOpen(false);
          setEditingCategory(null);
        }}
        onSave={async (input) => {
          if (editingCategory) {
            await updateCategory(editingCategory.id, input);
          } else {
            await createCategory(input);
          }
        }}
      />

      <CategoryDeleteModal
        category={deletingCategory}
        affectedPagesCount={
          deletingCategory ? countsByCategory[deletingCategory.id] ?? 0 : 0
        }
        onClose={() => setDeletingCategory(null)}
        onConfirm={async () => {
          if (!deletingCategory) return;
          const deletedId = deletingCategory.id;
          const hadItems = (countsByCategory[deletedId] ?? 0) > 0;
          await deleteCategory(deletedId);
          if (selectedCategory === deletedId) {
            setSelectedCategory(hadItems ? UNCATEGORIZED_ID : null);
          }
        }}
      />
    </div>
  );
}
