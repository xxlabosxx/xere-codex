"use client";

import React, { useEffect, useState } from "react";
import {
  BarChart3,
  Columns2,
  EyeOff,
  GitBranch,
  ImagePlus,
  LayoutGrid,
  MapPin,
  Plus,
  Quote,
  Radar,
  ShieldAlert,
  Sparkles,
  Swords,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import type { WikiPage } from "@/lib/data/types";
import {
  MAX_ARTICLE_IMAGE_SIZE_BYTES,
  MAX_SUBMAP_IMAGE_SIZE_BYTES,
  validateImageFile,
} from "@/lib/media/image-optimizer";

export type RichBlockKind =
  | "gallery"
  | "tabs"
  | "spoiler"
  | "columns"
  | "radar"
  | "chart"
  | "meters"
  | "tree"
  | "statblock"
  | "timeline"
  | "relations"
  | "lore"
  | "submap"
  | "inline";

interface RichBlockBuilderModalProps {
  open: boolean;
  initialKind: RichBlockKind;
  pages: WikiPage[];
  onClose: () => void;
  onInsert: (markdownSnippet: string) => void;
}

export function RichBlockBuilderModal({
  open,
  initialKind,
  pages,
  onClose,
  onInsert,
}: RichBlockBuilderModalProps) {
  const { maps, uploadImageAsset } = useWiki();
  const [kind, setKind] = useState<RichBlockKind>(initialKind);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Gallery state
  const [galleryCols, setGalleryCols] = useState<"auto" | "2" | "3" | "4">("auto");
  const [galleryItems, setGalleryItems] = useState<{ url: string; caption: string }[]>([
    { url: "", caption: "" },
  ]);

  // Tabs / Columns / Spoiler
  const [tabItems, setTabItems] = useState<{ title: string; content: string }[]>([
    { title: "História", content: "Escreva os detalhes aqui..." },
    { title: "Habilidades", content: "- Habilidade 1" },
  ]);
  const [spoilerTitle, setSpoilerTitle] = useState("Segredo / Lista detalhada");
  const [spoilerFlag, setSpoilerFlag] = useState(false);
  const [spoilerBody, setSpoilerBody] = useState("Conteúdo recolhido...");
  const [colCount, setColCount] = useState<2 | 3>(2);
  const [colTexts, setColTexts] = useState<string[]>([
    "Conteúdo da coluna 1...",
    "Conteúdo da coluna 2...",
    "Conteúdo da coluna 3...",
  ]);

  // Radar
  const [radarTitle, setRadarTitle] = useState("Perfil de Atributos");
  const [radarMax, setRadarMax] = useState("100");
  const [radarColor, setRadarColor] = useState("#f59e0b");
  const [radarRows, setRadarRows] = useState<{ label: string; value: string }[]>([
    { label: "Força", value: "80" },
    { label: "Agilidade", value: "65" },
    { label: "Arcano", value: "90" },
    { label: "Influência", value: "55" },
    { label: "Resistência", value: "70" },
  ]);

  // Chart
  const [chartType, setChartType] = useState<"barras" | "pizza" | "linha">("barras");
  const [chartTitle, setChartTitle] = useState("Distribuição");
  const [chartUnit, setChartUnit] = useState("%");
  const [chartRows, setChartRows] = useState<{ label: string; value: string }[]>([
    { label: "Guilda A", value: "45" },
    { label: "Guilda B", value: "35" },
    { label: "Independentes", value: "20" },
  ]);

  // Meters
  const [meterRows, setMeterRows] = useState<
    { label: string; value: string; max: string; color: string }[]
  >([
    { label: "Reputação", value: "75", max: "100", color: "#10b981" },
    { label: "Nível de Ameaça", value: "40", max: "100", color: "#ef4444" },
  ]);

  // Tree
  const [treeEdges, setTreeEdges] = useState<
    { parent: string; child: string; note: string }[]
  >([
    { parent: "Conselho Maior", child: "[[Ordem Arcana]]", note: "lidera" },
    { parent: "[[Ordem Arcana]]", child: "[[Aprendizes]]", note: "treina" },
  ]);

  // Statblock
  const [sbName, setSbName] = useState("Nome da Criatura / Item");
  const [sbSub, setSbSub] = useState("Humanoide Médio, Neutro");
  const [sbAttrs, setSbAttrs] = useState("FOR 14 (+2) | DES 16 (+3) | CON 12 (+1) | INT 15 (+2) | SAB 13 (+1) | CAR 10 (+0)");
  const [sbProps, setSbProps] = useState("CA: 15\nPV: 42 (6d8+12)\nDeslocamento: 9m");
  const [sbActions, setSbActions] = useState("Ataque Múltiplo: Realiza dois ataques corpo a corpo.\nLâmina Arcana: +5 para acertar, 1d8+3 de dano.");

  // Timeline
  const [timelineRows, setTimelineRows] = useState<
    { date: string; title: string; description: string }[]
  >([{ date: "Era 1 — Ano 12", title: "Fundação", description: "Evento inicial envolvendo [[Página]]." }]);

  // Relations
  const [relationRows, setRelationRows] = useState<
    { target: string; relation: string; description: string; tone: string }[]
  >([
    {
      target: pages[0]?.title ? `[[${pages[0].title}]]` : "[[Personagem]]",
      relation: "Aliado",
      description: "Lutaram juntos na fronteira.",
      tone: "aliado",
    },
  ]);

  // Lore quote
  const [loreText, setLoreText] = useState("Aqueles que esquecem os sinos antigos estão condenados a ouvi-los no escuro.");
  const [loreAuthor, setLoreAuthor] = useState("Crônicas do Reino");

  // Submap
  const primaryMapUrl = (maps.find((m) => m.is_primary) ?? maps[0])?.image_url ?? "";
  const [submapTitle, setSubmapTitle] = useState("Planta / Região");
  const [submapSourceMode, setSubmapSourceMode] = useState<"primary" | "url" | "upload">(
    primaryMapUrl ? "primary" : "url"
  );
  const [submapCustomUrl, setSubmapCustomUrl] = useState("");
  const [submapPins, setSubmapPins] = useState<
    { x: number; y: number; label: string; note: string; color: string }[]
  >([]);

  // Inline helpers
  const [inlineType, setInlineType] = useState<"badge" | "kbd" | "bar" | "spoiler">("badge");
  const [inlineText, setInlineText] = useState("Lendário");
  const [inlineTone, setInlineTone] = useState("amber");

  useEffect(() => {
    if (open) {
      setKind(initialKind);
      setError(null);
    }
  }, [open, initialKind]);

  if (!open) return null;

  const handleUploadForGallery = async (idx: number, file: File) => {
    const err = validateImageFile(file, MAX_ARTICLE_IMAGE_SIZE_BYTES);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const res = await uploadImageAsset(file, "articles");
      setGalleryItems((prev) =>
        prev.map((item, i) => (i === idx ? { ...item, url: res.url } : item))
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao enviar imagem.");
    } finally {
      setUploading(false);
    }
  };

  const handleUploadForSubmap = async (file: File) => {
    const err = validateImageFile(file, MAX_SUBMAP_IMAGE_SIZE_BYTES);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const res = await uploadImageAsset(file, "articles");
      setSubmapCustomUrl(res.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao enviar sub-mapa.");
    } finally {
      setUploading(false);
    }
  };

  const submapPreviewUrl =
    submapSourceMode === "primary" ? primaryMapUrl : submapCustomUrl;

  const buildAndInsert = () => {
    let snippet = "";
    switch (kind) {
      case "gallery": {
        const lines = [
          `colunas: ${galleryCols}`,
          ...galleryItems
            .filter((i) => i.url.trim())
            .map((i) => `${i.url.trim()} | ${i.caption.trim()}`),
        ];
        snippet = `\n\`\`\`wiki-gallery\n${lines.join("\n")}\n\`\`\`\n`;
        break;
      }
      case "tabs": {
        const sections = tabItems
          .filter((t) => t.title.trim())
          .map((t) => `@tab ${t.title.trim()}\n${t.content.trim()}`)
          .join("\n\n");
        snippet = `\n\`\`\`\`wiki-tabs\n${sections}\n\`\`\`\`\n`;
        break;
      }
      case "spoiler": {
        const header = `${spoilerTitle.trim() || "Detalhes"} | fechado${
          spoilerFlag ? " | spoiler" : ""
        }`;
        snippet = `\n\`\`\`\`wiki-spoiler\n${header}\n${spoilerBody.trim()}\n\`\`\`\`\n`;
        break;
      }
      case "columns": {
        const cols = colTexts.slice(0, colCount).map((c) => c.trim()).join("\n@col\n");
        snippet = `\n\`\`\`\`wiki-columns\n${cols}\n\`\`\`\`\n`;
        break;
      }
      case "radar": {
        const lines = [
          `titulo: ${radarTitle.trim()}`,
          `max: ${Number(radarMax) || 100}`,
          `cor: ${radarColor}`,
          ...radarRows
            .filter((r) => r.label.trim())
            .map((r) => `${r.label.trim()}: ${Number(r.value) || 0}`),
        ];
        snippet = `\n\`\`\`wiki-radar\n${lines.join("\n")}\n\`\`\`\n`;
        break;
      }
      case "chart": {
        const lines = [
          `tipo: ${chartType}`,
          `titulo: ${chartTitle.trim()}`,
          ...(chartUnit.trim() ? [`unidade: ${chartUnit.trim()}`] : []),
          ...chartRows
            .filter((r) => r.label.trim())
            .map((r) => `${r.label.trim()} | ${Number(r.value) || 0}`),
        ];
        snippet = `\n\`\`\`wiki-chart\n${lines.join("\n")}\n\`\`\`\n`;
        break;
      }
      case "meters": {
        const lines = meterRows
          .filter((m) => m.label.trim())
          .map(
            (m) =>
              `${m.label.trim()} | ${Number(m.value) || 0} | ${Number(m.max) || 100} | ${m.color}`
          );
        snippet = `\n\`\`\`wiki-meters\n${lines.join("\n")}\n\`\`\`\n`;
        break;
      }
      case "tree": {
        const lines = treeEdges
          .filter((e) => e.parent.trim() && e.child.trim())
          .map((e) =>
            e.note.trim()
              ? `${e.parent.trim()} -> ${e.child.trim()} | ${e.note.trim()}`
              : `${e.parent.trim()} -> ${e.child.trim()}`
          );
        snippet = `\n\`\`\`wiki-tree\n${lines.join("\n")}\n\`\`\`\n`;
        break;
      }
      case "statblock": {
        const header = [
          `nome: ${sbName.trim()}`,
          sbSub.trim() ? `subtitulo: ${sbSub.trim()}` : "",
          sbAttrs.trim() ? `atributos: ${sbAttrs.trim()}` : "",
          sbProps.trim(),
        ]
          .filter(Boolean)
          .join("\n");
        snippet = `\n\`\`\`wiki-statblock\n${header}\n---\n${sbActions.trim()}\n\`\`\`\n`;
        break;
      }
      case "timeline": {
        const lines = timelineRows
          .filter((t) => t.title.trim())
          .map((t) => `${t.date.trim()} | ${t.title.trim()} | ${t.description.trim()}`);
        snippet = `\n\`\`\`wiki-timeline\n${lines.join("\n")}\n\`\`\`\n`;
        break;
      }
      case "relations": {
        const lines = relationRows
          .filter((r) => r.target.trim())
          .map(
            (r) =>
              `${r.target.trim()} | ${r.relation.trim()} | ${r.description.trim()} | ${r.tone}`
          );
        snippet = `\n\`\`\`wiki-relations\n${lines.join("\n")}\n\`\`\`\n`;
        break;
      }
      case "lore": {
        snippet = `\n\`\`\`wiki-lore\n${loreText.trim()}${
          loreAuthor.trim() ? `\nautor: ${loreAuthor.trim()}` : ""
        }\n\`\`\`\n`;
        break;
      }
      case "submap": {
        const src =
          submapSourceMode === "primary" ? "primary" : submapCustomUrl.trim();
        const lines = [
          `titulo: ${submapTitle.trim() || "Sub-mapa"}`,
          `fonte: ${src}`,
          ...submapPins.map(
            (p) => `pin: ${p.x}, ${p.y} | ${p.label} | ${p.note} | ${p.color}`
          ),
        ];
        snippet = `\n\`\`\`wiki-submap\n${lines.join("\n")}\n\`\`\`\n`;
        break;
      }
      case "inline": {
        if (inlineType === "kbd") snippet = `[kbd:${inlineText.trim()}]`;
        else if (inlineType === "bar")
          snippet = `[bar:${inlineText.trim()}|${inlineTone}]`;
        else if (inlineType === "spoiler")
          snippet = `||${inlineText.trim()}||`;
        else snippet = `[badge:${inlineText.trim()}|${inlineTone}]`;
        break;
      }
    }

    if (snippet) {
      onInsert(snippet);
      onClose();
    }
  };

  const TABS: { id: RichBlockKind; label: string; icon: React.ReactNode }[] = [
    { id: "gallery", label: "Galeria", icon: <LayoutGrid className="h-3.5 w-3.5" /> },
    { id: "tabs", label: "Abas", icon: <Columns2 className="h-3.5 w-3.5" /> },
    { id: "spoiler", label: "Recolhível", icon: <EyeOff className="h-3.5 w-3.5" /> },
    { id: "columns", label: "Colunas", icon: <Columns2 className="h-3.5 w-3.5" /> },
    { id: "radar", label: "Radar", icon: <Radar className="h-3.5 w-3.5" /> },
    { id: "chart", label: "Gráfico", icon: <BarChart3 className="h-3.5 w-3.5" /> },
    { id: "meters", label: "Medidores", icon: <Sparkles className="h-3.5 w-3.5" /> },
    { id: "tree", label: "Árvore", icon: <GitBranch className="h-3.5 w-3.5" /> },
    { id: "statblock", label: "Statblock", icon: <Swords className="h-3.5 w-3.5" /> },
    { id: "timeline", label: "Timeline", icon: <Sparkles className="h-3.5 w-3.5" /> },
    { id: "relations", label: "Vínculos", icon: <Users className="h-3.5 w-3.5" /> },
    { id: "lore", label: "Citação Lore", icon: <Quote className="h-3.5 w-3.5" /> },
    { id: "submap", label: "Sub-mapa", icon: <MapPin className="h-3.5 w-3.5" /> },
    { id: "inline", label: "Badge/Tecla", icon: <ShieldAlert className="h-3.5 w-3.5" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-[1260] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b px-4 py-3 sm:px-6"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div>
            <h2 className="font-display text-base font-bold">
              Inserir Bloco Detalhado (Opcional)
            </h2>
            <p className="text-[11px] text-[var(--text-muted)]">
              Preencha visualmente — gera o bloco pronto no texto sem precisar decorar sintaxe.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Seletor horizontal de blocos */}
        <div
          className="flex gap-1 overflow-x-auto border-b px-3 py-2"
          style={{
            backgroundColor: "var(--bg-elevated)",
            borderColor: "var(--border-subtle)",
          }}
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setKind(t.id);
                setError(null);
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                kind === t.id
                  ? "bg-amber-600 text-white"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs sm:p-6">
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-300">
              {error}
            </div>
          )}

          {kind === "gallery" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[var(--text-muted)]">
                  Cards lado a lado com legenda e zoom ao clicar (suporta PNG, JPG, WebP e GIF).
                </span>
                <select
                  value={galleryCols}
                  onChange={(e) =>
                    setGalleryCols(e.target.value as "auto" | "2" | "3" | "4")
                  }
                  className="rounded-lg border px-2.5 py-1"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <option value="auto">Colunas automáticas</option>
                  <option value="2">2 colunas</option>
                  <option value="3">3 colunas</option>
                  <option value="4">4 colunas</option>
                </select>
              </div>

              {galleryItems.map((item, idx) => (
                <div
                  key={idx}
                  className="grid gap-2 rounded-xl border p-2.5 sm:grid-cols-12"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <div className="flex gap-1.5 sm:col-span-6">
                    <input
                      value={item.url}
                      onChange={(e) =>
                        setGalleryItems((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, url: e.target.value } : x
                          )
                        )
                      }
                      placeholder="URL da imagem/GIF (0 bytes)"
                      className="w-full rounded-lg border px-2.5 py-1.5 outline-none focus:border-amber-500"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                      }}
                    />
                    <label
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 hover:bg-[var(--bg-hover)]"
                      style={{ borderColor: "var(--border-subtle)" }}
                      title="Enviar arquivo (WebP/GIF)"
                    >
                      <ImagePlus className="h-3.5 w-3.5 text-amber-500" />
                      <span>{uploading ? "..." : "Subir"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadForGallery(idx, f);
                        }}
                      />
                    </label>
                  </div>
                  <input
                    value={item.caption}
                    onChange={(e) =>
                      setGalleryItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, caption: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Legenda (aceita [[Link]])"
                    className="rounded-lg border px-2.5 py-1.5 outline-none focus:border-amber-500 sm:col-span-5"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  <div className="flex justify-end sm:col-span-1">
                    {galleryItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setGalleryItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded p-1.5 text-[var(--text-muted)] hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  setGalleryItems((prev) => [...prev, { url: "", caption: "" }])
                }
                className="inline-flex items-center gap-1 text-amber-400 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar outra figura
              </button>
            </div>
          )}

          {kind === "tabs" && (
            <div className="space-y-3">
              {tabItems.map((tab, idx) => (
                <div
                  key={idx}
                  className="space-y-2 rounded-xl border p-3"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <div className="flex items-center gap-2">
                    <input
                      value={tab.title}
                      onChange={(e) =>
                        setTabItems((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, title: e.target.value } : x
                          )
                        )
                      }
                      placeholder="Nome da aba"
                      className="flex-1 rounded-lg border px-2.5 py-1.5 font-semibold outline-none focus:border-amber-500"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                      }}
                    />
                    {tabItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setTabItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded p-1 text-[var(--text-muted)] hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={tab.content}
                    onChange={(e) =>
                      setTabItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, content: e.target.value } : x
                        )
                      )
                    }
                    className="w-full rounded-lg border px-2.5 py-1.5 outline-none focus:border-amber-500"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setTabItems((prev) => [
                    ...prev,
                    { title: `Aba ${prev.length + 1}`, content: "" },
                  ])
                }
                className="inline-flex items-center gap-1 text-amber-400 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar aba
              </button>
            </div>
          )}

          {kind === "spoiler" && (
            <div className="space-y-3">
              <input
                value={spoilerTitle}
                onChange={(e) => setSpoilerTitle(e.target.value)}
                placeholder="Título da seção recolhível"
                className="w-full rounded-lg border px-3 py-2 outline-none focus:border-amber-500"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
              <label className="inline-flex items-center gap-2 text-xs text-rose-300">
                <input
                  type="checkbox"
                  checked={spoilerFlag}
                  onChange={(e) => setSpoilerFlag(e.target.checked)}
                />
                Marcar visualmente como Spoiler
              </label>
              <textarea
                rows={4}
                value={spoilerBody}
                onChange={(e) => setSpoilerBody(e.target.value)}
                placeholder="Conteúdo Markdown interno..."
                className="w-full rounded-lg border px-3 py-2 outline-none focus:border-amber-500"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>
          )}

          {kind === "columns" && (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span>Número de colunas:</span>
                <button
                  type="button"
                  onClick={() => setColCount(2)}
                  className={`rounded-lg border px-3 py-1 ${
                    colCount === 2 ? "border-amber-500 bg-amber-500/15 text-amber-400" : ""
                  }`}
                >
                  2 Colunas
                </button>
                <button
                  type="button"
                  onClick={() => setColCount(3)}
                  className={`rounded-lg border px-3 py-1 ${
                    colCount === 3 ? "border-amber-500 bg-amber-500/15 text-amber-400" : ""
                  }`}
                >
                  3 Colunas
                </button>
              </div>
              <div className={`grid gap-3 ${colCount === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                {Array.from({ length: colCount }, (_, i) => (
                  <textarea
                    key={i}
                    rows={5}
                    value={colTexts[i] ?? ""}
                    onChange={(e) =>
                      setColTexts((prev) =>
                        prev.map((x, idx) => (idx === i ? e.target.value : x))
                      )
                    }
                    placeholder={`Coluna ${i + 1} (Markdown)`}
                    className="w-full rounded-lg border p-2.5 outline-none focus:border-amber-500"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {kind === "radar" && (
            <div className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  value={radarTitle}
                  onChange={(e) => setRadarTitle(e.target.value)}
                  placeholder="Título do gráfico"
                  className="rounded-lg border px-2.5 py-1.5 outline-none"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
                <input
                  type="number"
                  value={radarMax}
                  onChange={(e) => setRadarMax(e.target.value)}
                  placeholder="Valor máximo (ex: 100)"
                  className="rounded-lg border px-2.5 py-1.5 outline-none"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
                <input
                  type="color"
                  value={radarColor}
                  onChange={(e) => setRadarColor(e.target.value)}
                  className="h-8 w-full cursor-pointer rounded-lg border p-1"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
              </div>

              {radarRows.map((row, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    value={row.label}
                    onChange={(e) =>
                      setRadarRows((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, label: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Atributo"
                    className="flex-1 rounded-lg border px-2.5 py-1.5 outline-none"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  <input
                    type="number"
                    value={row.value}
                    onChange={(e) =>
                      setRadarRows((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, value: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Valor"
                    className="w-24 rounded-lg border px-2.5 py-1.5 outline-none"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  {radarRows.length > 3 && (
                    <button
                      type="button"
                      onClick={() =>
                        setRadarRows((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded p-1.5 text-[var(--text-muted)] hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setRadarRows((prev) => [...prev, { label: "", value: "50" }])
                }
                className="inline-flex items-center gap-1 text-amber-400 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar eixo
              </button>
            </div>
          )}

          {kind === "chart" && (
            <div className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <select
                  value={chartType}
                  onChange={(e) =>
                    setChartType(e.target.value as "barras" | "pizza" | "linha")
                  }
                  className="rounded-lg border px-2.5 py-1.5"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <option value="barras">Barras</option>
                  <option value="pizza">Pizza / Donut</option>
                  <option value="linha">Linha</option>
                </select>
                <input
                  value={chartTitle}
                  onChange={(e) => setChartTitle(e.target.value)}
                  placeholder="Título"
                  className="rounded-lg border px-2.5 py-1.5 outline-none"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
                <input
                  value={chartUnit}
                  onChange={(e) => setChartUnit(e.target.value)}
                  placeholder="Unidade (ex: %, po)"
                  className="rounded-lg border px-2.5 py-1.5 outline-none"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
              </div>
              {chartRows.map((row, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    value={row.label}
                    onChange={(e) =>
                      setChartRows((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, label: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Item"
                    className="flex-1 rounded-lg border px-2.5 py-1.5 outline-none"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  <input
                    type="number"
                    value={row.value}
                    onChange={(e) =>
                      setChartRows((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, value: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Valor"
                    className="w-28 rounded-lg border px-2.5 py-1.5 outline-none"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  {chartRows.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setChartRows((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded p-1.5 text-[var(--text-muted)] hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setChartRows((prev) => [...prev, { label: "", value: "10" }])
                }
                className="inline-flex items-center gap-1 text-amber-400 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar item
              </button>
            </div>
          )}

          {kind === "meters" && (
            <div className="space-y-2.5">
              {meterRows.map((m, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2">
                  <input
                    value={m.label}
                    onChange={(e) =>
                      setMeterRows((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, label: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Rótulo"
                    className="col-span-5 rounded-lg border px-2.5 py-1.5"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  <input
                    type="number"
                    value={m.value}
                    onChange={(e) =>
                      setMeterRows((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, value: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Atual"
                    className="col-span-3 rounded-lg border px-2 py-1.5"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  <input
                    type="number"
                    value={m.max}
                    onChange={(e) =>
                      setMeterRows((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, max: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Máx"
                    className="col-span-2 rounded-lg border px-2 py-1.5"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  <input
                    type="color"
                    value={m.color}
                    onChange={(e) =>
                      setMeterRows((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, color: e.target.value } : x
                        )
                      )
                    }
                    className="col-span-1 h-8 w-full rounded border p-0.5"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setMeterRows((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="col-span-1 text-[var(--text-muted)] hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setMeterRows((prev) => [
                    ...prev,
                    { label: "", value: "50", max: "100", color: "#f59e0b" },
                  ])
                }
                className="inline-flex items-center gap-1 text-amber-400 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar medidor
              </button>
            </div>
          )}

          {kind === "tree" && (
            <div className="space-y-2.5">
              {treeEdges.map((edge, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2">
                  <input
                    value={edge.parent}
                    onChange={(e) =>
                      setTreeEdges((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, parent: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Origem (aceita [[Link]])"
                    className="col-span-4 rounded-lg border px-2 py-1.5"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  <input
                    value={edge.note}
                    onChange={(e) =>
                      setTreeEdges((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, note: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Relação (ex: gera)"
                    className="col-span-3 rounded-lg border px-2 py-1.5"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  <input
                    value={edge.child}
                    onChange={(e) =>
                      setTreeEdges((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, child: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Destino (aceita [[Link]])"
                    className="col-span-4 rounded-lg border px-2 py-1.5"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setTreeEdges((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="col-span-1 text-[var(--text-muted)] hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setTreeEdges((prev) => [
                    ...prev,
                    { parent: "", child: "", note: "" },
                  ])
                }
                className="inline-flex items-center gap-1 text-amber-400 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar conexão
              </button>
            </div>
          )}

          {kind === "statblock" && (
            <div className="space-y-2.5">
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={sbName}
                  onChange={(e) => setSbName(e.target.value)}
                  placeholder="Nome da criatura/item"
                  className="rounded-lg border px-2.5 py-1.5"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
                <input
                  value={sbSub}
                  onChange={(e) => setSbSub(e.target.value)}
                  placeholder="Subtítulo / Tipo"
                  className="rounded-lg border px-2.5 py-1.5"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
              </div>
              <input
                value={sbAttrs}
                onChange={(e) => setSbAttrs(e.target.value)}
                placeholder="Atributos separados por | (ex: FOR 14 | DES 12)"
                className="w-full rounded-lg border px-2.5 py-1.5"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
              <textarea
                rows={3}
                value={sbProps}
                onChange={(e) => setSbProps(e.target.value)}
                placeholder="Propriedades (Chave: Valor por linha)"
                className="w-full rounded-lg border px-2.5 py-1.5"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
              <textarea
                rows={3}
                value={sbActions}
                onChange={(e) => setSbActions(e.target.value)}
                placeholder="Ações / Habilidades (Nome: Descrição por linha)"
                className="w-full rounded-lg border px-2.5 py-1.5"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>
          )}

          {kind === "timeline" && (
            <div className="space-y-2.5">
              {timelineRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2">
                  <input
                    value={row.date}
                    onChange={(e) =>
                      setTimelineRows((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, date: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Data / Era"
                    className="col-span-3 rounded-lg border px-2 py-1.5"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  <input
                    value={row.title}
                    onChange={(e) =>
                      setTimelineRows((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, title: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Marco / Evento"
                    className="col-span-4 rounded-lg border px-2 py-1.5"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  <input
                    value={row.description}
                    onChange={(e) =>
                      setTimelineRows((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, description: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Descrição (aceita [[Link]])"
                    className="col-span-4 rounded-lg border px-2 py-1.5"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setTimelineRows((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="col-span-1 text-[var(--text-muted)] hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setTimelineRows((prev) => [
                    ...prev,
                    { date: "", title: "", description: "" },
                  ])
                }
                className="inline-flex items-center gap-1 text-amber-400 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar marco
              </button>
            </div>
          )}

          {kind === "relations" && (
            <div className="space-y-2.5">
              {relationRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2">
                  <input
                    value={row.target}
                    onChange={(e) =>
                      setRelationRows((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, target: e.target.value } : x
                        )
                      )
                    }
                    placeholder="[[Página Alvo]]"
                    className="col-span-4 rounded-lg border px-2 py-1.5"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  <input
                    value={row.relation}
                    onChange={(e) =>
                      setRelationRows((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, relation: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Vínculo (ex: Rival)"
                    className="col-span-3 rounded-lg border px-2 py-1.5"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  <select
                    value={row.tone}
                    onChange={(e) =>
                      setRelationRows((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, tone: e.target.value } : x
                        )
                      )
                    }
                    className="col-span-2 rounded-lg border px-1.5 py-1.5"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <option value="aliado">Aliado</option>
                    <option value="rival">Rival</option>
                    <option value="familia">Família</option>
                    <option value="mestre">Mestre</option>
                    <option value="neutro">Neutro</option>
                  </select>
                  <input
                    value={row.description}
                    onChange={(e) =>
                      setRelationRows((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, description: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Nota breve"
                    className="col-span-2 rounded-lg border px-2 py-1.5"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setRelationRows((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="col-span-1 text-[var(--text-muted)] hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setRelationRows((prev) => [
                    ...prev,
                    { target: "[[", relation: "Aliado", description: "", tone: "aliado" },
                  ])
                }
                className="inline-flex items-center gap-1 text-amber-400 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar relacionamento
              </button>
            </div>
          )}

          {kind === "lore" && (
            <div className="space-y-3">
              <textarea
                rows={4}
                value={loreText}
                onChange={(e) => setLoreText(e.target.value)}
                placeholder="Texto da citação ou narração..."
                className="w-full rounded-lg border p-3"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
              <input
                value={loreAuthor}
                onChange={(e) => setLoreAuthor(e.target.value)}
                placeholder="Autor ou fonte (aceita [[Link]])"
                className="w-full rounded-lg border px-3 py-2"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>
          )}

          {kind === "submap" && (
            <div className="space-y-3">
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-300">
                <strong>Modo Econômico:</strong> prefira <em>Reaproveitar Mapa Principal</em> ou <em>URL Externa</em> (0 bytes gastos no Supabase). Só faça upload se for uma planta essencial.
              </div>

              <input
                value={submapTitle}
                onChange={(e) => setSubmapTitle(e.target.value)}
                placeholder="Título do sub-mapa"
                className="w-full rounded-lg border px-3 py-2"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />

              <div className="flex flex-wrap gap-2">
                {primaryMapUrl && (
                  <button
                    type="button"
                    onClick={() => setSubmapSourceMode("primary")}
                    className={`rounded-lg border px-3 py-1.5 ${
                      submapSourceMode === "primary"
                        ? "border-amber-500 bg-amber-500/15 text-amber-400"
                        : ""
                    }`}
                  >
                    Reaproveitar Mapa Principal (0 bytes)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSubmapSourceMode("url")}
                  className={`rounded-lg border px-3 py-1.5 ${
                    submapSourceMode === "url"
                      ? "border-amber-500 bg-amber-500/15 text-amber-400"
                      : ""
                  }`}
                >
                  URL Externa (0 bytes)
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 hover:bg-[var(--bg-hover)]">
                  <ImagePlus className="h-3.5 w-3.5 text-amber-500" />
                  <span>{uploading ? "Enviando..." : "Upload Compacto (≤1.5 MB)"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setSubmapSourceMode("upload");
                        void handleUploadForSubmap(f);
                      }
                    }}
                  />
                </label>
              </div>

              {submapSourceMode !== "primary" && (
                <input
                  value={submapCustomUrl}
                  onChange={(e) => setSubmapCustomUrl(e.target.value)}
                  placeholder="https://... (URL da imagem)"
                  className="w-full rounded-lg border px-3 py-2"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
              )}

              {submapPreviewUrl && (
                <div className="space-y-1.5">
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Clique na imagem abaixo para adicionar um pin na coordenada exata:
                  </div>
                  <div className="relative max-h-56 overflow-auto rounded-lg border border-amber-500/30">
                    <div
                      className="relative cursor-crosshair"
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
                        const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
                        setSubmapPins((prev) => [
                          ...prev,
                          {
                            x: Math.max(0, Math.min(100, x)),
                            y: Math.max(0, Math.min(100, y)),
                            label: `Ponto ${prev.length + 1}`,
                            note: "",
                            color: "#f59e0b",
                          },
                        ]);
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={submapPreviewUrl} alt="Prévia sub-mapa" className="block w-full" />
                      {submapPins.map((p, idx) => (
                        <span
                          key={idx}
                          style={{ left: `${p.x}%`, top: `${p.y}%`, backgroundColor: p.color }}
                          className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {submapPins.map((pin, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2">
                  <input
                    value={pin.label}
                    onChange={(e) =>
                      setSubmapPins((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, label: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Nome do ponto"
                    className="col-span-4 rounded border px-2 py-1"
                    style={{ backgroundColor: "var(--bg-canvas)", borderColor: "var(--border-subtle)" }}
                  />
                  <input
                    value={pin.note}
                    onChange={(e) =>
                      setSubmapPins((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, note: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Descrição ou [[Página]]"
                    className="col-span-6 rounded border px-2 py-1"
                    style={{ backgroundColor: "var(--bg-canvas)", borderColor: "var(--border-subtle)" }}
                  />
                  <span className="col-span-1 self-center text-center text-[10px] text-[var(--text-muted)]">
                    {pin.x}%
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSubmapPins((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="col-span-1 text-[var(--text-muted)] hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {kind === "inline" && (
            <div className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  value={inlineType}
                  onChange={(e) =>
                    setInlineType(e.target.value as "badge" | "kbd" | "bar" | "spoiler")
                  }
                  className="rounded-lg border px-3 py-2"
                  style={{ backgroundColor: "var(--bg-canvas)", borderColor: "var(--border-subtle)" }}
                >
                  <option value="badge">Badge / Pílula colorida</option>
                  <option value="kbd">Tecla / Comando (estilo wiki.gg)</option>
                  <option value="bar">Barra de Progresso inline</option>
                  <option value="spoiler">Spoiler inline clicável</option>
                </select>
                {(inlineType === "badge" || inlineType === "bar") && (
                  <select
                    value={inlineTone}
                    onChange={(e) => setInlineTone(e.target.value)}
                    className="rounded-lg border px-3 py-2"
                    style={{ backgroundColor: "var(--bg-canvas)", borderColor: "var(--border-subtle)" }}
                  >
                    <option value="amber">Âmbar</option>
                    <option value="emerald">Esmeralda</option>
                    <option value="sky">Azul Céu</option>
                    <option value="purple">Roxo</option>
                    <option value="rose">Rosa / Spoiler</option>
                    <option value="red">Vermelho</option>
                    <option value="slate">Neutro</option>
                  </select>
                )}
              </div>
              <input
                value={inlineText}
                onChange={(e) => setInlineText(e.target.value)}
                placeholder={
                  inlineType === "bar"
                    ? "75/100 ou 80%"
                    : inlineType === "kbd"
                    ? "Open / Activate"
                    : "Texto da pílula"
                }
                className="w-full rounded-lg border px-3 py-2"
                style={{ backgroundColor: "var(--bg-canvas)", borderColor: "var(--border-subtle)" }}
              />
            </div>
          )}
        </div>

        <div
          className="flex justify-end gap-2 border-t px-4 py-3 sm:px-6"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border px-3.5 py-2 text-xs font-medium hover:bg-[var(--bg-hover)]"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={buildAndInsert}
            className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
          >
            Inserir no Texto
          </button>
        </div>
      </div>
    </div>
  );
}
