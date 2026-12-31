"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Edit3,
  FilePlus2,
  FileWarning,
  Gamepad2,
  Link2Off,
  MapPin as MapPinIcon,
  Network,
  Unlink,
} from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import { getCategoryBadgeStyle } from "@/lib/data/infobox-templates";
import { slugify } from "@/lib/markdown/wikilinks";
import { buildWorldContextMarkdown } from "@/lib/wiki/wiki-context-export";
import {
  buildWikiHealthReport,
  formatBytesCompact,
  type IncompleteReason,
} from "@/lib/wiki/wiki-health";

type HealthSection =
  | "broken"
  | "orphans"
  | "codexdle"
  | "incomplete"
  | "map"
  | "media";

const REASON_LABELS: Record<IncompleteReason, string> = {
  no_summary: "Sem resumo",
  short_content: "Texto curto",
  no_tags: "Sem tags",
  uncategorized: "Sem categoria",
};

function getScoreVisual(score: number): {
  label: string;
  textClass: string;
  barClass: string;
  badgeClass: string;
} {
  if (score >= 80) {
    return {
      label: "Excelente",
      textClass: "text-emerald-400",
      barClass: "bg-emerald-500",
      badgeClass: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
    };
  }
  if (score >= 50) {
    return {
      label: "Atenção",
      textClass: "text-amber-400",
      barClass: "bg-amber-500",
      badgeClass: "border-amber-500/40 bg-amber-500/10 text-amber-400",
    };
  }
  return {
    label: "Crítico",
    textClass: "text-rose-400",
    barClass: "bg-rose-500",
    badgeClass: "border-rose-500/40 bg-rose-500/10 text-rose-400",
  };
}

export function WikiHealthPanel() {
  const { settings, pages, links, pins, categories, getCategory } = useWiki();

  const handleExportContext = () => {
    const markdown = buildWorldContextMarkdown({
      settings,
      pages,
      links,
      categories,
    });
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slugify(settings.world_name || "wiki")}-contexto.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const [section, setSection] = useState<HealthSection>("broken");
  const [codexdleCatFilter, setCodexdleCatFilter] = useState<
    "all" | "character" | "item" | "location"
  >("all");
  const [incompleteFilter, setIncompleteFilter] = useState<
    "all" | IncompleteReason
  >("all");

  const report = useMemo(
    () => buildWikiHealthReport({ pages, links, pins, categories }),
    [pages, links, pins, categories]
  );

  const scoreStyle = getScoreVisual(report.healthScore);

  const filteredCodexdleMissing = useMemo(() => {
    if (codexdleCatFilter === "all") return report.codexdleMissing;
    return report.codexdleMissing.filter(
      (item) => item.categoryId === codexdleCatFilter
    );
  }, [codexdleCatFilter, report.codexdleMissing]);

  const filteredIncomplete = useMemo(() => {
    if (incompleteFilter === "all") return report.incompletePages;
    return report.incompletePages.filter((item) =>
      item.reasons.includes(incompleteFilter)
    );
  }, [incompleteFilter, report.incompletePages]);

  const mapIssuesCount =
    report.locationsWithoutPin.length + report.pinsWithoutPage.length;
  const mediaAndDupCount =
    report.heavyMediaPages.length + report.possibleDuplicates.length;

  const sectionTabs: Array<{
    id: HealthSection;
    label: string;
    count: number;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: "broken",
      label: "Links Quebrados",
      count: report.brokenLinks.length,
      icon: Link2Off,
    },
    {
      id: "orphans",
      label: "Órfãs",
      count: report.orphanPages.length,
      icon: Unlink,
    },
    {
      id: "codexdle",
      label: "Codexdle",
      count: report.codexdleMissing.length,
      icon: Gamepad2,
    },
    {
      id: "incomplete",
      label: "Incompletas",
      count: report.incompletePages.length,
      icon: FileWarning,
    },
    {
      id: "map",
      label: "Mapa",
      count: mapIssuesCount,
      icon: MapPinIcon,
    },
    {
      id: "media",
      label: "Mídia & Duplicatas",
      count: mediaAndDupCount,
      icon: Database,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Cabeçalho com Índice Geral de Saúde */}
      <div
        className="rounded-2xl border p-5"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-amber-500" />
              <h2 className="font-display text-base font-bold">
                Índice de Saúde da Wiki
              </h2>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${scoreStyle.badgeClass}`}
              >
                {scoreStyle.label}
              </span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Diagnóstico automático de conexões no grafo, links que faltam criar, fichas do Codexdle, mapa e peso de mídia no banco.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportContext}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-amber-500/50 hover:bg-[var(--bg-hover)] hover:text-amber-400"
              style={{ borderColor: "var(--border-subtle)" }}
              title="Baixar arquivo Markdown com o contexto das páginas públicas da wiki"
            >
              <Download className="h-3.5 w-3.5 text-amber-500" />
              Exportar Contexto
            </button>

            <div className="flex items-baseline gap-2">
              <span className={`font-display text-3xl font-bold ${scoreStyle.textClass}`}>
                {report.healthScore}%
              </span>
              <span className="text-xs text-[var(--text-muted)]">/ 100</span>
            </div>
          </div>
        </div>

        <div
          className="mt-3 h-2 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: "var(--bg-canvas)" }}
        >
          <div
            className={`h-full rounded-full transition-all duration-500 ${scoreStyle.barClass}`}
            style={{ width: `${report.healthScore}%` }}
          />
        </div>

        {/* 4 Cards de Resumo Executivo */}
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div
            className="rounded-xl border p-3"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>Páginas & Conexões</span>
              <Network className="h-3.5 w-3.5 text-amber-500" />
            </div>
            <div className="mt-1 text-lg font-bold">
              {report.totals.pages}{" "}
              <span className="text-xs font-normal text-[var(--text-muted)]">
                ({report.totals.publicPages} públicas · {report.totals.spoilerPages} spoiler)
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              {report.totals.links} links válidos · média {report.totals.avgLinksPerPage}/pág · {report.totals.uniqueTags} tags
            </div>
          </div>

          <div
            className="rounded-xl border p-3"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>Links Quebrados</span>
              <Link2Off className="h-3.5 w-3.5 text-rose-400" />
            </div>
            <div className="mt-1 text-lg font-bold text-rose-400">
              {report.totals.brokenLinksCount}
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              Citações <code className="text-amber-400">[[...]]</code> aguardando página
            </div>
          </div>

          <div
            className="rounded-xl border p-3"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>Órfãs & Incompletas</span>
              <FileWarning className="h-3.5 w-3.5 text-amber-400" />
            </div>
            <div className="mt-1 text-lg font-bold">
              {report.totals.orphanPagesCount}{" "}
              <span className="text-xs font-normal text-[var(--text-muted)]">
                órfãs · {report.totals.incompletePagesCount} incompletas
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              Sem conexões no grafo ou sem resumo/tags
            </div>
          </div>

          <div
            className="rounded-xl border p-3"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>Mídia Embutida (Base64)</span>
              <Database className="h-3.5 w-3.5 text-sky-400" />
            </div>
            <div className="mt-1 text-lg font-bold">
              {formatBytesCompact(report.totals.totalInlineMediaBytes)}
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              {report.heavyMediaPages.length > 0
                ? `${report.heavyMediaPages.length} pág(s) acima de 120 KB`
                : "Uso leve no plano gratuito"}
            </div>
          </div>
        </div>
      </div>

      {/* Sub-abas de diagnóstico */}
      <div className="flex flex-wrap gap-1.5">
        {sectionTabs.map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "border-amber-500/50 bg-[var(--accent-soft)] text-amber-400"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  tab.count > 0
                    ? active
                      ? "bg-amber-500 text-black"
                      : "bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                    : "bg-emerald-500/15 text-emerald-400"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Conteúdo de cada sub-aba */}
      <div
        className="rounded-2xl border p-4 sm:p-5"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        {/* 1. Links Quebrados */}
        {section === "broken" && (
          <div className="space-y-3">
            <div>
              <h3 className="font-display text-sm font-bold">
                Páginas Citadas que Ainda Não Existem
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Ordenadas pela quantidade de páginas que citam o termo. Clique em Criar página para já abrir o editor com o título preenchido.
              </p>
            </div>

            {report.brokenLinks.length === 0 ? (
              <EmptyHealthy message="Nenhum link quebrado! Todas as citações [[...]] apontam para páginas existentes." />
            ) : (
              <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {report.brokenLinks.map((item) => (
                  <div
                    key={item.targetTitle}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-rose-400">
                          [[{item.targetTitle}]]
                        </span>
                        <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                          {item.mentionCount}{" "}
                          {item.mentionCount === 1 ? "menção" : "menções"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                        <span>Citada em:</span>
                        {item.sources.map((src) => (
                          <Link
                            key={src.id}
                            href={`/wiki/${src.slug}`}
                            className="rounded border px-1.5 py-0.5 text-[var(--text-secondary)] hover:border-amber-500/40 hover:text-amber-400"
                            style={{
                              backgroundColor: "var(--bg-canvas)",
                              borderColor: "var(--border-subtle)",
                            }}
                          >
                            {src.title}
                          </Link>
                        ))}
                      </div>
                    </div>

                    <Link
                      href={`/wiki/new?title=${encodeURIComponent(item.targetTitle)}`}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-500"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Criar página
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 2. Páginas Órfãs */}
        {section === "orphans" && (
          <div className="space-y-3">
            <div>
              <h3 className="font-display text-sm font-bold">
                Páginas Órfãs (Isoladas no Grafo)
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Páginas que não citam nenhuma outra nota nem são citadas por ninguém. Adicione <code className="text-amber-400">[[wikilinks]]</code> para integrá-las ao mundo.
              </p>
            </div>

            {report.orphanPages.length === 0 ? (
              <EmptyHealthy message="Excelente! Todas as páginas estão conectadas ao Grafo." />
            ) : (
              <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {report.orphanPages.map(({ page, wordCount }) => {
                  const cat = getCategory(page.category);
                  return (
                    <div
                      key={page.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/wiki/${page.slug}`}
                            className="truncate text-sm font-semibold hover:text-amber-400 hover:underline"
                          >
                            {page.title}
                          </Link>
                          <span
                            className="rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                            style={getCategoryBadgeStyle(cat.color)}
                          >
                            {cat.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {page.folder_path} · {wordCount}{" "}
                          {wordCount === 1 ? "palavra" : "palavras"}
                        </p>
                      </div>

                      <Link
                        href={`/wiki/${page.slug}/edit`}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-amber-500/40 hover:bg-[var(--bg-hover)] hover:text-amber-400"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Editar
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 3. Pendências do Codexdle */}
        {section === "codexdle" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold">
                  Completude de Fichas para o Codexdle
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Páginas públicas usadas nos minigames de Personagem, Item e Local (campos vazios aparecem como &quot;Não informado&quot; no jogo).
                </p>
              </div>
            </div>

            {/* Barras de completude por categoria */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {report.codexdleSummaries.map((sum) => (
                <div
                  key={sum.categoryId}
                  className="rounded-xl border p-3"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{sum.label}</span>
                    <span className="text-amber-400">
                      {sum.completenessPercent}%
                    </span>
                  </div>
                  <div
                    className="mt-2 h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: "var(--bg-surface)" }}
                  >
                    <div
                      className="h-full rounded-full bg-amber-500"
                      style={{ width: `${sum.completenessPercent}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                    {sum.completePages} de {sum.totalPages} fichas 100% preenchidas
                  </p>
                </div>
              ))}
            </div>

            {/* Filtro de categoria */}
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: "Todas" },
                  { id: "character", label: "Personagens" },
                  { id: "item", label: "Itens" },
                  { id: "location", label: "Locais" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setCodexdleCatFilter(f.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                    codexdleCatFilter === f.id
                      ? "border-amber-500/50 bg-amber-500/15 font-semibold text-amber-400"
                      : "border-[var(--border-subtle)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredCodexdleMissing.length === 0 ? (
              <EmptyHealthy message="Todas as fichas públicas filtradas estão 100% preenchidas para o Codexdle!" />
            ) : (
              <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {filteredCodexdleMissing.map((item) => {
                  const cat = getCategory(item.page.category);
                  return (
                    <div
                      key={item.page.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/wiki/${item.page.slug}`}
                            className="truncate text-sm font-semibold hover:text-amber-400 hover:underline"
                          >
                            {item.page.title}
                          </Link>
                          <span
                            className="rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                            style={getCategoryBadgeStyle(cat.color)}
                          >
                            {cat.label}
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {item.filledCount}/{item.totalFields} campos
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1 text-[11px]">
                          <span className="text-[var(--text-muted)]">Falta:</span>
                          {item.missingFields.map((f) => (
                            <span
                              key={f}
                              className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300"
                            >
                              {f}
                            </span>
                          ))}
                        </div>
                      </div>

                      <Link
                        href={`/wiki/${item.page.slug}/edit`}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-amber-500/40 hover:bg-[var(--bg-hover)] hover:text-amber-400"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Preencher
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 4. Páginas Incompletas / Stubs */}
        {section === "incomplete" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold">
                  Páginas Incompletas ou Sem Classificação
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Artigos sem resumo curto, com menos de 30 palavras, sem tags ou marcados como &quot;Sem categoria&quot;.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: "Todos" },
                  { id: "no_summary", label: "Sem resumo" },
                  { id: "short_content", label: "Texto curto" },
                  { id: "no_tags", label: "Sem tags" },
                  { id: "uncategorized", label: "Sem categoria" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setIncompleteFilter(f.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                    incompleteFilter === f.id
                      ? "border-amber-500/50 bg-amber-500/15 font-semibold text-amber-400"
                      : "border-[var(--border-subtle)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredIncomplete.length === 0 ? (
              <EmptyHealthy message="Nenhuma página com esta pendência." />
            ) : (
              <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {filteredIncomplete.map((item) => {
                  const cat = getCategory(item.page.category);
                  return (
                    <div
                      key={item.page.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/wiki/${item.page.slug}`}
                            className="truncate text-sm font-semibold hover:text-amber-400 hover:underline"
                          >
                            {item.page.title}
                          </Link>
                          <span
                            className="rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                            style={getCategoryBadgeStyle(cat.color)}
                          >
                            {cat.label}
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {item.wordCount} palavras
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {item.reasons.map((r) => (
                            <span
                              key={r}
                              className="rounded border border-rose-500/30 bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-medium text-rose-300"
                            >
                              {REASON_LABELS[r]}
                            </span>
                          ))}
                        </div>
                      </div>

                      <Link
                        href={`/wiki/${item.page.slug}/edit`}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-amber-500/40 hover:bg-[var(--bg-hover)] hover:text-amber-400"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Editar
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 5. Integridade do Mapa */}
        {section === "map" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <div>
                <h3 className="font-display text-sm font-bold">
                  Reinos / Locais sem Pin no Mapa ({report.locationsWithoutPin.length})
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Páginas da categoria Reino / Local que ainda não têm marcador no mapa interativo.
                </p>
              </div>
              {report.locationsWithoutPin.length === 0 ? (
                <EmptyHealthy message="Todos os locais cadastrados já possuem pin no mapa." />
              ) : (
                <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                  {report.locationsWithoutPin.map((loc) => (
                    <div
                      key={loc.id}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/wiki/${loc.slug}`}
                          className="block truncate text-sm font-semibold hover:text-amber-400 hover:underline"
                        >
                          {loc.title}
                        </Link>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {loc.folder_path}
                        </span>
                      </div>
                      <Link
                        href={`/map?createForPage=${encodeURIComponent(loc.id)}`}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-500"
                      >
                        <MapPinIcon className="h-3 w-3" />
                        Marcar no mapa
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <h3 className="font-display text-sm font-bold">
                  Pins no Mapa sem Página Vinculada ({report.pinsWithoutPage.length})
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Marcadores do mapa que ainda não apontam para nenhum artigo da wiki.
                </p>
              </div>
              {report.pinsWithoutPage.length === 0 ? (
                <EmptyHealthy message="Todos os pins do mapa estão vinculados a uma página." />
              ) : (
                <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                  {report.pinsWithoutPage.map((pin) => (
                    <div
                      key={pin.id}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">
                          {pin.label}
                        </div>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          Tipo: {pin.pin_type}
                        </span>
                      </div>
                      <Link
                        href="/map"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:border-amber-500/40 hover:text-amber-400"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        Ver no mapa
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 6. Mídia Pesada & Possíveis Duplicatas */}
        {section === "media" && (
          <div className="space-y-6">
            <div className="space-y-3">
              <div>
                <h3 className="font-display text-sm font-bold">
                  Páginas com Mídia Base64 Pesada ({report.heavyMediaPages.length})
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Páginas com mais de 120 KB em imagens embutidas no banco. Prefira links externos (Imgur/Discord/Catbox) para manter o plano gratuito do Supabase folgado.
                </p>
              </div>
              {report.heavyMediaPages.length === 0 ? (
                <EmptyHealthy message="Nenhuma página com mídia base64 pesada encontrada!" />
              ) : (
                <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                  {report.heavyMediaPages.map((item) => (
                    <div
                      key={item.page.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/wiki/${item.page.slug}`}
                          className="truncate text-sm font-semibold hover:text-amber-400 hover:underline"
                        >
                          {item.page.title}
                        </Link>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {item.inlineImagesCount}{" "}
                          {item.inlineImagesCount === 1
                            ? "imagem embutida"
                            : "imagens embutidas"}{" "}
                          · ~{formatBytesCompact(item.estimatedBytes)}
                        </p>
                      </div>
                      <Link
                        href={`/wiki/${item.page.slug}/edit`}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-amber-500/40 hover:text-amber-400"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Otimizar / Editar
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div
              className="space-y-3 border-t pt-5"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div>
                <h3 className="font-display flex items-center gap-2 text-sm font-bold">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  Possíveis Títulos Duplicados ({report.possibleDuplicates.length})
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Páginas distintas cujos títulos normalizados coincidem (incluindo acentos ou variação masculino/feminino).
                </p>
              </div>
              {report.possibleDuplicates.length === 0 ? (
                <EmptyHealthy message="Nenhuma duplicata detectada." />
              ) : (
                <div className="space-y-2">
                  {report.possibleDuplicates.map((group) => (
                    <div
                      key={group.canonicalKey}
                      className="flex flex-wrap items-center gap-2 rounded-xl border p-3 text-xs"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <span className="font-semibold text-amber-400">
                        Grupo:
                      </span>
                      {group.pages.map((p) => (
                        <Link
                          key={p.id}
                          href={`/wiki/${p.slug}`}
                          className="rounded-lg border px-2.5 py-1 font-medium hover:border-amber-500/50 hover:text-amber-400"
                          style={{
                            backgroundColor: "var(--bg-surface)",
                            borderColor: "var(--border-subtle)",
                          }}
                        >
                          {p.title} ({p.folder_path})
                        </Link>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function EmptyHealthy({ message }: { message: string }) {
  return (
    <div
      className="flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300"
    >
      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
      <span>{message}</span>
    </div>
  );
}
