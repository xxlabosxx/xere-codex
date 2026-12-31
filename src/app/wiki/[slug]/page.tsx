"use client";

import React, { use, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Edit3,
  FolderOpen,
  Hash,
  History,
  Link2,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import { getCategoryBadgeStyle } from "@/lib/data/infobox-templates";
import { ExportPageButton } from "@/components/wiki/ExportPageButton";
import { InfoboxCard } from "@/components/wiki/InfoboxCard";
import { MarkdownRenderer } from "@/components/wiki/MarkdownRenderer";
import { WikilinkText } from "@/components/wiki/WikilinkText";
import { extractHeadings } from "@/lib/markdown/wikilinks";
import { canDeleteEntity, canEditPage, isStaff } from "@/lib/permissions";
import { formatDateTime } from "@/lib/utils";

export default function WikiArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const {
    currentUser,
    getCategory,
    profiles,
    pages,
    links,
    pins,
    spoilerAccess,
    softDeletePage,
    setSpoilerAccess,
  } = useWiki();

  const [spoilerModalOpen, setSpoilerModalOpen] = useState(false);
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [savingAccess, setSavingAccess] = useState(false);
  const articleExportRef = useRef<HTMLDivElement | null>(null);

  const page = useMemo(
    () => pages.find((p) => p.slug === slug),
    [pages, slug]
  );

  const staff = isStaff(currentUser);
  const canDelete = canDeleteEntity(currentUser);

  const profilesById = useMemo(
    () => new Map(profiles.map((u) => [u.id, u])),
    [profiles]
  );

  const linkedPin = useMemo(
    () => (page ? pins.find((pin) => pin.page_id === page.id) ?? null : null),
    [page, pins]
  );

  const headings = useMemo(
    () => (page ? extractHeadings(page.content_md) : []),
    [page]
  );

  const backlinks = useMemo(() => {
    if (!page) return [];
    const pagesById = new Map(pages.map((p) => [p.id, p]));
    const sourceIds = links
      .filter((l) => l.target_page_id === page.id && l.source_page_id !== page.id)
      .map((l) => l.source_page_id);

    return Array.from(new Set(sourceIds))
      .map((id) => pagesById.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [links, page, pages]);

  if (!page) {
    return (
      <div className="mx-auto max-w-3xl p-8 text-center">
        <h1 className="font-display text-2xl font-bold">Página não encontrada</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Esta página ainda não existe ou é restrita.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-xs hover:bg-[var(--bg-hover)]"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar ao Início
          </Link>
          <Link
            href={`/wiki/new?title=${encodeURIComponent(slug.replace(/-/g, " "))}`}
            className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500"
          >
            Criar esta Página
          </Link>
        </div>
      </div>
    );
  }

  const cat = getCategory(page.category);
  const allowedIdsForPage = spoilerAccess
    .filter((s) => s.page_id === page.id)
    .map((s) => s.user_id);
  const canEdit = canEditPage(currentUser, page, allowedIdsForPage);

  const openSpoilerModal = () => {
    setSelectedPlayerIds(allowedIdsForPage);
    setSpoilerModalOpen(true);
  };

  const handleSaveSpoilerAccess = async () => {
    setSavingAccess(true);
    try {
      await setSpoilerAccess(page.id, selectedPlayerIds);
      setSpoilerModalOpen(false);
    } finally {
      setSavingAccess(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Mover "${page.title}" para a lixeira?`)) return;
    await softDeletePage(page.id);
    router.push("/");
  };

  const activePlayers = profiles.filter(
    (u) => u.status === "active" && u.role === "player"
  );

  const creator = page.created_by ? profilesById.get(page.created_by) : null;
  const updater = page.updated_by ? profilesById.get(page.updated_by) : null;

  return (
    <div
      ref={articleExportRef}
      className="mx-auto max-w-7xl p-4 lg:p-8 print:max-w-none print:p-2"
    >
      {/* Banner de Spoiler */}
      {page.is_spoiler && (
        <div
          data-export-ignore="true"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300 print:hidden"
        >
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
            <span>
              <strong>Página Spoiler:</strong> oculta para jogadores comuns, buscas, grafo e mapa.
            </span>
          </div>
          {staff && (
            <button
              onClick={openSpoilerModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 font-semibold text-rose-200 hover:bg-rose-500/30"
            >
              <Users className="h-3.5 w-3.5" />
              Gerenciar Acesso ({allowedIdsForPage.length})
            </button>
          )}
        </div>
      )}

      {/* Cabeçalho do Artigo */}
      <div
        className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b pb-5"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              <FolderOpen className="h-3.5 w-3.5" />
              {page.folder_path}
            </span>
            <span>/</span>
            <span
              className="rounded border px-2 py-0.5 text-[11px] font-semibold"
              style={getCategoryBadgeStyle(cat.color)}
            >
              {cat.label}
            </span>
          </div>

          <h1 className="font-display text-3xl font-bold tracking-tight lg:text-4xl">
            {page.title}
          </h1>

          {page.summary && (
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
              <WikilinkText text={page.summary} pages={pages} />
            </p>
          )}

          {page.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {page.tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent("wiki:open-search", { detail: `#${tag}` })
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] text-[var(--text-secondary)] transition hover:border-amber-500/60 hover:text-amber-400"
                  style={{ borderColor: "var(--border-subtle)" }}
                  title={`Buscar páginas com #${tag}`}
                >
                  <Hash className="h-2.5 w-2.5 text-amber-500" />
                  {tag}
                </button>
              ))}
            </div>
          )}
        </div>

        <div
          data-export-ignore="true"
          className="flex flex-wrap items-center gap-2 print:hidden"
        >
          <ExportPageButton
            targetRef={articleExportRef}
            slug={page.slug}
            title={page.title}
          />
          {canEdit && (
            <Link
              href={`/wiki/${page.slug}/edit`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-500"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Editar
            </Link>
          )}
          <Link
            href={`/wiki/${page.slug}/history`}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium hover:bg-[var(--bg-hover)]"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <History className="h-3.5 w-3.5" />
            Histórico
          </Link>
          {canDelete && (
            <button
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Excluir
            </button>
          )}
        </div>
      </div>

      {/* Layout Artigo + Sidebar Direita (Infobox + TOC) */}
      <div className="grid gap-8 lg:grid-cols-12">
        <article className="min-w-0 lg:col-span-8">
          <div className="lg:hidden mb-6">
            <InfoboxCard page={page} pages={pages} linkedPin={linkedPin} />
          </div>

          <MarkdownRenderer content={page.content_md} pages={pages} />

          {/* Backlinks & Auditoria da Página */}
          <section
            data-export-ignore="true"
            className="mt-10 space-y-4 border-t pt-6 print:hidden"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <div>
              <h2 className="font-display mb-2 flex items-center gap-2 text-base font-bold">
                <Link2 className="h-4 w-4 text-amber-500" />
                Citado em ({backlinks.length})
              </h2>
              {backlinks.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  Nenhuma outra página acessível referencia &ldquo;{page.title}&rdquo; ainda.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {backlinks.map((src) => (
                    <Link
                      key={src.id}
                      href={`/wiki/${src.slug}`}
                      className="rounded-lg border p-3 transition hover:border-amber-500/50 hover:bg-[var(--bg-elevated)]"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <div className="text-sm font-semibold text-amber-400">
                        {src.title}
                      </div>
                      {src.summary && (
                        <div className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                          <WikilinkText text={src.summary} pages={pages} interactive={false} />
                        </div>
                      )}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <span>
                Criado por{" "}
                {creator ? (
                  <Link
                    href={`/profile/${creator.id}`}
                    className="font-semibold text-amber-400 hover:underline"
                  >
                    {creator.display_name}
                  </Link>
                ) : (
                  <strong>Membro</strong>
                )}{" "}
                em {formatDateTime(page.created_at)}
              </span>
              <span>
                Última edição por{" "}
                {updater ? (
                  <Link
                    href={`/profile/${updater.id}`}
                    className="font-semibold text-amber-400 hover:underline"
                  >
                    {updater.display_name}
                  </Link>
                ) : (
                  <strong>Membro</strong>
                )}{" "}
                em {formatDateTime(page.updated_at)}
              </span>
            </div>
          </section>
        </article>

        {/* Coluna Direita Desktop: Infobox + Sumário */}
        <div className="hidden space-y-5 lg:col-span-4 lg:block">
          <InfoboxCard page={page} pages={pages} linkedPin={linkedPin} />

          {headings.length > 0 && (
            <div
              data-export-ignore="true"
              className="rounded-xl border p-4 print:hidden"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Sumário
              </div>
              <nav className="space-y-1 text-xs">
                {headings.map((h) => (
                  <a
                    key={h.id}
                    href={`#${h.id}`}
                    className={`block truncate text-[var(--text-secondary)] hover:text-amber-400 ${
                      h.level === 3 ? "pl-3 text-[11px]" : "font-medium"
                    }`}
                  >
                    {h.text}
                  </a>
                ))}
              </nav>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Acesso Individual ao Spoiler */}
      {spoilerModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setSpoilerModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border p-5 shadow-2xl"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                Liberar Spoiler para Jogadores
              </h3>
              <button
                onClick={() => setSpoilerModalOpen(false)}
                className="rounded p-1 hover:bg-[var(--bg-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-4 text-xs text-[var(--text-muted)]">
              Mestres e Admins sempre enxergam páginas Spoiler. Selecione abaixo os jogadores que descobriram este segredo em jogo:
            </p>

            <div className="max-h-60 space-y-2 overflow-y-auto">
              {activePlayers.length === 0 ? (
                <div className="text-xs text-[var(--text-muted)]">
                  Nenhum jogador ativo cadastrado.
                </div>
              ) : (
                activePlayers.map((pl) => {
                  const checked = selectedPlayerIds.includes(pl.id);
                  return (
                    <label
                      key={pl.id}
                      className="flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs hover:bg-[var(--bg-hover)]"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <span>{pl.display_name}</span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          setSelectedPlayerIds((prev) =>
                            e.target.checked
                              ? [...prev, pl.id]
                              : prev.filter((id) => id !== pl.id)
                          );
                        }}
                        className="accent-amber-500"
                      />
                    </label>
                  );
                })
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setSpoilerModalOpen(false)}
                className="rounded-lg border px-3 py-1.5 text-xs hover:bg-[var(--bg-hover)]"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                Cancelar
              </button>
              <button
                onClick={handleSaveSpoilerAccess}
                disabled={savingAccess}
                className="rounded-lg bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
              >
                {savingAccess ? "Salvando..." : "Salvar Permissões"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
