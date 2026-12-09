"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Columns2,
  Eye,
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
import { MarkdownRenderer } from "@/components/wiki/MarkdownRenderer";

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

const DEFAULT_DND_RADAR_ROWS = [
  { label: "Força", value: "10" },
  { label: "Destreza", value: "10" },
  { label: "Constituição", value: "10" },
  { label: "Inteligência", value: "10" },
  { label: "Sabedoria", value: "10" },
  { label: "Carisma", value: "10" },
];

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

  // Gallery
  const [galleryCols, setGalleryCols] = useState<"auto" | "2" | "3" | "4">("auto");
  const [galleryItems, setGalleryItems] = useState<{ url: string; caption: string }[]>([
    { url: "", caption: "" },
  ]);

  // Tabs / Columns / Spoiler (vazios com placeholders reais)
  const [tabItems, setTabItems] = useState<{ title: string; content: string }[]>([
    { title: "", content: "" },
    { title: "", content: "" },
  ]);
  const [spoilerTitle, setSpoilerTitle] = useState("");
  const [spoilerFlag, setSpoilerFlag] = useState(false);
  const [spoilerBody, setSpoilerBody] = useState("");
  const [colCount, setColCount] = useState<2 | 3>(2);
  const [colTexts, setColTexts] = useState<string[]>(["", "", ""]);

  // Radar padrão D&D 5e (régua 20)
  const [radarTitle, setRadarTitle] = useState("");
  const [radarMax, setRadarMax] = useState("20");
  const [radarColor, setRadarColor] = useState("#f59e0b");
  const [radarRows, setRadarRows] = useState<{ label: string; value: string }[]>(
    () => DEFAULT_DND_RADAR_ROWS.map((r) => ({ ...r }))
  );

  // Chart
  const [chartType, setChartType] = useState<"barras" | "pizza" | "linha">("barras");
  const [chartTitle, setChartTitle] = useState("");
  const [chartUnit, setChartUnit] = useState("");
  const [chartRows, setChartRows] = useState<{ label: string; value: string }[]>([
    { label: "", value: "" },
    { label: "", value: "" },
  ]);

  // Meters
  const [meterRows, setMeterRows] = useState<
    { label: string; value: string; max: string; color: string }[]
  >([{ label: "", value: "", max: "100", color: "#10b981" }]);

  // Tree
  const [treeEdges, setTreeEdges] = useState<
    { parent: string; child: string; note: string }[]
  >([{ parent: "", child: "", note: "" }]);

  // Statblock
  const [sbName, setSbName] = useState("");
  const [sbSub, setSbSub] = useState("");
  const [sbAttrs, setSbAttrs] = useState("");
  const [sbProps, setSbProps] = useState("");
  const [sbActions, setSbActions] = useState("");

  // Timeline
  const [timelineRows, setTimelineRows] = useState<
    { date: string; title: string; description: string }[]
  >([{ date: "", title: "", description: "" }]);

  // Relations
  const [relationRows, setRelationRows] = useState<
    { target: string; relation: string; description: string; tone: string }[]
  >([{ target: "", relation: "", description: "", tone: "aliado" }]);

  // Lore quote
  const [loreText, setLoreText] = useState("");
  const [loreAuthor, setLoreAuthor] = useState("");

  // Submap
  const primaryMapUrl = (maps.find((m) => m.is_primary) ?? maps[0])?.image_url ?? "";
  const [submapTitle, setSubmapTitle] = useState("");
  const [submapSourceMode, setSubmapSourceMode] = useState<"primary" | "url" | "upload">(
    primaryMapUrl ? "primary" : "url"
  );
  const [submapCustomUrl, setSubmapCustomUrl] = useState("");
  const [submapPins, setSubmapPins] = useState<
    { x: number; y: number; label: string; note: string; color: string }[]
  >([]);

  // Inline helpers
  const [inlineType, setInlineType] = useState<"badge" | "kbd" | "bar" | "spoiler">("badge");
  const [inlineText, setInlineText] = useState("");
  const [inlineTone, setInlineTone] = useState("amber");

  useEffect(() => {
    if (open) {
      setKind(initialKind);
      setError(null);
    }
  }, [open, initialKind]);

  const buildMarkdown = (forPreview: boolean): string => {
    switch (kind) {
      case "gallery": {
        const valid = galleryItems.filter((i) => i.url.trim());
        const items =
          valid.length > 0
            ? valid
            : forPreview
            ? [
                {
                  url: primaryMapUrl || "https://placehold.co/320x200/1a202c/f59e0b?text=Figura+1",
                  caption: "Legenda da figura 1",
                },
                {
                  url: primaryMapUrl || "https://placehold.co/320x200/1a202c/38bdf8?text=Figura+2",
                  caption: "Legenda da figura 2",
                },
              ]
            : [];
        if (items.length === 0) return "";
        const lines = [
          `colunas: ${galleryCols}`,
          ...items.map((i) => `${i.url.trim()} | ${i.caption.trim()}`),
        ];
        return `\`\`\`wiki-gallery\n${lines.join("\n")}\n\`\`\``;
      }
      case "tabs": {
        const filled = tabItems.filter((t) => t.title.trim() || t.content.trim());
        const items =
          filled.length > 0
            ? filled.map((t, i) => ({
                title: t.title.trim() || `Aba ${i + 1}`,
                content: t.content.trim() || "Conteúdo da aba...",
              }))
            : forPreview
            ? [
                { title: "Aba 1", content: "Conteúdo da primeira aba." },
                { title: "Aba 2", content: "Conteúdo da segunda aba." },
              ]
            : [];
        if (items.length === 0) return "";
        const sections = items
          .map((t) => `@tab ${t.title}\n${t.content}`)
          .join("\n\n");
        return `\`\`\`\`wiki-tabs\n${sections}\n\`\`\`\``;
      }
      case "spoiler": {
        const title = spoilerTitle.trim() || (forPreview ? "Título da seção recolhível" : "Detalhes");
        const body = spoilerBody.trim() || (forPreview ? "Conteúdo oculto que aparece ao expandir." : "");
        const header = `${title} | ${forPreview ? "aberto" : "fechado"}${
          spoilerFlag ? " | spoiler" : ""
        }`;
        return `\`\`\`\`wiki-spoiler\n${header}\n${body}\n\`\`\`\``;
      }
      case "columns": {
        const slice = colTexts.slice(0, colCount);
        const hasAny = slice.some((c) => c.trim().length > 0);
        const cols = hasAny
          ? slice.map((c, i) => c.trim() || `Coluna ${i + 1}`)
          : forPreview
          ? Array.from({ length: colCount }, (_, i) => `Conteúdo da coluna ${i + 1}.`)
          : [];
        if (cols.length === 0) return "";
        return `\`\`\`\`wiki-columns\n${cols.join("\n@col\n")}\n\`\`\`\``;
      }
      case "radar": {
        const validRows = radarRows.filter((r) => r.label.trim());
        const lines = [
          `titulo: ${radarTitle.trim() || "Atributos"}`,
          `max: ${Number(radarMax) || 20}`,
          `cor: ${radarColor}`,
          ...validRows.map((r) => `${r.label.trim()}: ${Number(r.value) || 0}`),
        ];
        return `\`\`\`wiki-radar\n${lines.join("\n")}\n\`\`\``;
      }
      case "chart": {
        const validRows = chartRows.filter((r) => r.label.trim() && r.value.trim());
        const rowsToUse =
          validRows.length > 0
            ? validRows
            : forPreview
            ? [
                { label: "Item A", value: "60" },
                { label: "Item B", value: "40" },
              ]
            : [];
        if (rowsToUse.length === 0) return "";
        const lines = [
          `tipo: ${chartType}`,
          `titulo: ${chartTitle.trim() || "Título do gráfico"}`,
          ...(chartUnit.trim() ? [`unidade: ${chartUnit.trim()}`] : []),
          ...rowsToUse.map((r) => `${r.label.trim()} | ${Number(r.value) || 0}`),
        ];
        return `\`\`\`wiki-chart\n${lines.join("\n")}\n\`\`\``;
      }
      case "meters": {
        const validRows = meterRows.filter((m) => m.label.trim());
        const rowsToUse =
          validRows.length > 0
            ? validRows
            : forPreview
            ? [{ label: "Progresso", value: "75", max: "100", color: "#10b981" }]
            : [];
        if (rowsToUse.length === 0) return "";
        const lines = rowsToUse.map(
          (m) =>
            `${m.label.trim()} | ${Number(m.value) || 0} | ${Number(m.max) || 100} | ${m.color}`
        );
        return `\`\`\`wiki-meters\n${lines.join("\n")}\n\`\`\``;
      }
      case "tree": {
        const validEdges = treeEdges.filter((e) => e.parent.trim() && e.child.trim());
        const edgesToUse =
          validEdges.length > 0
            ? validEdges
            : forPreview
            ? [{ parent: "Origem", child: "Destino", note: "relação" }]
            : [];
        if (edgesToUse.length === 0) return "";
        const lines = edgesToUse.map((e) =>
          e.note.trim()
            ? `${e.parent.trim()} -> ${e.child.trim()} | ${e.note.trim()}`
            : `${e.parent.trim()} -> ${e.child.trim()}`
        );
        return `\`\`\`wiki-tree\n${lines.join("\n")}\n\`\`\``;
      }
      case "statblock": {
        const hasAny =
          sbName.trim() || sbSub.trim() || sbAttrs.trim() || sbProps.trim() || sbActions.trim();
        if (!hasAny && !forPreview) return "";
        const header = [
          `nome: ${sbName.trim() || "Nome da ficha"}`,
          sbSub.trim() || forPreview ? `subtitulo: ${sbSub.trim() || "Tipo / Descrição"}` : "",
          sbAttrs.trim() || forPreview
            ? `atributos: ${
                sbAttrs.trim() ||
                "FOR 10 (+0) | DES 10 (+0) | CON 10 (+0) | INT 10 (+0) | SAB 10 (+0) | CAR 10 (+0)"
              }`
            : "",
          sbProps.trim() || (forPreview ? "Defesa: 15\nVida: 30" : ""),
        ]
          .filter(Boolean)
          .join("\n");
        const actions = sbActions.trim() || (forPreview ? "Ação: Descrição da habilidade." : "");
        return `\`\`\`wiki-statblock\n${header}\n---\n${actions}\n\`\`\``;
      }
      case "timeline": {
        const validRows = timelineRows.filter((t) => t.title.trim() || t.date.trim());
        const rowsToUse =
          validRows.length > 0
            ? validRows
            : forPreview
            ? [{ date: "Data / Era", title: "Evento", description: "Resumo do acontecimento." }]
            : [];
        if (rowsToUse.length === 0) return "";
        const lines = rowsToUse.map(
          (t) => `${t.date.trim()} | ${t.title.trim() || "Evento"} | ${t.description.trim()}`
        );
        return `\`\`\`wiki-timeline\n${lines.join("\n")}\n\`\`\``;
      }
      case "relations": {
        const validRows = relationRows.filter((r) => r.target.trim());
        const rowsToUse =
          validRows.length > 0
            ? validRows
            : forPreview
            ? [
                {
                  target: "Nome do personagem",
                  relation: "Aliado",
                  description: "Descrição breve do vínculo.",
                  tone: "aliado",
                },
              ]
            : [];
        if (rowsToUse.length === 0) return "";
        const lines = rowsToUse.map(
          (r) =>
            `${r.target.trim()} | ${r.relation.trim()} | ${r.description.trim()} | ${r.tone}`
        );
        return `\`\`\`wiki-relations\n${lines.join("\n")}\n\`\`\``;
      }
      case "lore": {
        const text = loreText.trim() || (forPreview ? "Texto da citação ou narração de lore." : "");
        if (!text) return "";
        const author = loreAuthor.trim() || (forPreview ? "Fonte / Autor" : "");
        return `\`\`\`wiki-lore\n${text}${author ? `\nautor: ${author}` : ""}\n\`\`\``;
      }
      case "submap": {
        const src = submapSourceMode === "primary" ? "primary" : submapCustomUrl.trim();
        if (!src && !forPreview) return "";
        const lines = [
          `titulo: ${submapTitle.trim() || "Sub-mapa"}`,
          `fonte: ${src || "primary"}`,
          ...submapPins.map(
            (p) => `pin: ${p.x}, ${p.y} | ${p.label} | ${p.note} | ${p.color}`
          ),
        ];
        return `\`\`\`wiki-submap\n${lines.join("\n")}\n\`\`\``;
      }
      case "inline": {
        const text =
          inlineText.trim() ||
          (forPreview
            ? inlineType === "bar"
              ? "75/100"
              : inlineType === "kbd"
              ? "Tecla"
              : inlineType === "spoiler"
              ? "Texto secreto"
              : "Etiqueta"
            : "");
        if (!text) return "";
        if (inlineType === "kbd") return `[kbd:${text}]`;
        if (inlineType === "bar") return `[bar:${text}|${inlineTone}]`;
        if (inlineType === "spoiler") return `||${text}||`;
        return `[badge:${text}|${inlineTone}]`;
      }
    }
  };

  const previewMarkdown = useMemo(
    () => buildMarkdown(true),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      kind,
      galleryCols,
      galleryItems,
      tabItems,
      spoilerTitle,
      spoilerFlag,
      spoilerBody,
      colCount,
      colTexts,
      radarTitle,
      radarMax,
      radarColor,
      radarRows,
      chartType,
      chartTitle,
      chartUnit,
      chartRows,
      meterRows,
      treeEdges,
      sbName,
      sbSub,
      sbAttrs,
      sbProps,
      sbActions,
      timelineRows,
      relationRows,
      loreText,
      loreAuthor,
      submapTitle,
      submapSourceMode,
      submapCustomUrl,
      submapPins,
      inlineType,
      inlineText,
      inlineTone,
      primaryMapUrl,
    ]
  );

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

  const handleInsertClick = () => {
    const md = buildMarkdown(false);
    if (!md) {
      setError("Preencha ao menos um campo antes de inserir o bloco.");
      return;
    }
    const formatted = kind === "inline" ? md : `\n${md}\n`;
    onInsert(formatted);
    onClose();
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
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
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
              Preencha os campos e acompanhe a pré-visualização ao vivo.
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

        {/* Seletor de blocos sem barra de scroll horizontal */}
        <div
          className="flex flex-wrap gap-1.5 border-b px-4 py-2.5"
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
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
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

        {/* Corpo dividido: Formulário à esquerda + Pré-visualização ao vivo à direita */}
        <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
          <div className="space-y-4 p-4 text-xs sm:p-5 lg:col-span-7 lg:overflow-y-auto">
            {error && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-300">
                {error}
              </div>
            )}

            {kind === "gallery" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[var(--text-muted)]">
                    Figuras lado a lado com legenda e zoom ao clicar.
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
                        placeholder="URL da imagem ou GIF"
                        className="w-full rounded-lg border px-2.5 py-1.5 outline-none focus:border-amber-500"
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                        }}
                      />
                      <label
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 hover:bg-[var(--bg-hover)]"
                        style={{ borderColor: "var(--border-subtle)" }}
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
                      placeholder="Legenda"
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
                  Adicionar figura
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
                        placeholder={`Nome da aba ${idx + 1}`}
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
                      placeholder="Conteúdo da aba"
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
                    setTabItems((prev) => [...prev, { title: "", content: "" }])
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
                  placeholder="Título da seção"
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
                  Destacar como Spoiler
                </label>
                <textarea
                  rows={4}
                  value={spoilerBody}
                  onChange={(e) => setSpoilerBody(e.target.value)}
                  placeholder="Conteúdo recolhido"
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
                <div className="flex items-center gap-2">
                  <span className="text-[var(--text-muted)]">Colunas:</span>
                  <button
                    type="button"
                    onClick={() => setColCount(2)}
                    className={`rounded-lg border px-3 py-1 ${
                      colCount === 2 ? "border-amber-500 bg-amber-500/15 text-amber-400" : ""
                    }`}
                  >
                    2
                  </button>
                  <button
                    type="button"
                    onClick={() => setColCount(3)}
                    className={`rounded-lg border px-3 py-1 ${
                      colCount === 3 ? "border-amber-500 bg-amber-500/15 text-amber-400" : ""
                    }`}
                  >
                    3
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
                      placeholder={`Conteúdo da coluna ${i + 1}`}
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
                    className="rounded-lg border px-2.5 py-1.5 outline-none focus:border-amber-500"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  <input
                    type="number"
                    value={radarMax}
                    onChange={(e) => setRadarMax(e.target.value)}
                    placeholder="Máximo (20)"
                    className="rounded-lg border px-2.5 py-1.5 outline-none focus:border-amber-500"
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
                      className="flex-1 rounded-lg border px-2.5 py-1.5 outline-none focus:border-amber-500"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-subtle)",
                      }}
                    />
                    <input
                      type="number"
                      min={0}
                      max={Number(radarMax) || 20}
                      value={row.value}
                      onChange={(e) =>
                        setRadarRows((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, value: e.target.value } : x
                          )
                        )
                      }
                      placeholder="Valor"
                      className="w-24 rounded-lg border px-2.5 py-1.5 outline-none focus:border-amber-500"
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
                    setRadarRows((prev) => [...prev, { label: "", value: "10" }])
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
                    placeholder="Unidade"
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
                      placeholder="Nome"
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
                    setChartRows((prev) => [...prev, { label: "", value: "" }])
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
                      placeholder="Máximo"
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
                      { label: "", value: "", max: "100", color: "#f59e0b" },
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
                      placeholder="Origem"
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
                      placeholder="Relação"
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
                      placeholder="Destino"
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
                    placeholder="Nome"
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
                  placeholder="Atributos separados por |"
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
                  placeholder="Propriedades (uma por linha: Chave: Valor)"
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
                  placeholder="Habilidades ou ações (uma por linha: Nome: Descrição)"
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
                      placeholder="Data"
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
                      placeholder="Evento"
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
                      placeholder="Descrição"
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
                      placeholder="Nome ou [[Página]]"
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
                      placeholder="Relação"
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
                      placeholder="Nota"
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
                      { target: "", relation: "", description: "", tone: "aliado" },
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
                  placeholder="Texto da citação"
                  className="w-full rounded-lg border p-3"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
                <input
                  value={loreAuthor}
                  onChange={(e) => setLoreAuthor(e.target.value)}
                  placeholder="Autor ou fonte"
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
                  <strong>Modo Econômico:</strong> prefira <em>Mapa Principal</em> ou <em>URL Externa</em> (0 bytes no banco).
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
                      Mapa Principal (0 bytes)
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
                    <span>{uploading ? "Enviando..." : "Upload (≤1.5 MB)"}</span>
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
                    placeholder="URL da imagem"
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
                      Clique na imagem para marcar um ponto:
                    </div>
                    <div className="relative max-h-52 overflow-auto rounded-lg border border-amber-500/30">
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
                        <img src={submapPreviewUrl} alt="Selecionar pontos" className="block w-full" />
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
                      placeholder="Descrição"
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
                    <option value="kbd">Tecla / Comando</option>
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
                      <option value="rose">Rosa</option>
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
                      ? "75/100"
                      : inlineType === "kbd"
                      ? "Nome da tecla"
                      : "Texto"
                  }
                  className="w-full rounded-lg border px-3 py-2"
                  style={{ backgroundColor: "var(--bg-canvas)", borderColor: "var(--border-subtle)" }}
                />
              </div>
            )}
          </div>

          {/* Painel de Pré-visualização ao vivo */}
          <div
            className="border-t p-4 sm:p-5 lg:col-span-5 lg:overflow-y-auto lg:border-l lg:border-t-0"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <Eye className="h-3.5 w-3.5 text-amber-500" />
                Pré-visualização
              </span>
              <span className="text-[10px] text-[var(--text-muted)]">
                Como fica na página
              </span>
            </div>

            <div className="min-w-0 break-words">
              {previewMarkdown ? (
                <MarkdownRenderer content={previewMarkdown} pages={pages} />
              ) : (
                <div className="rounded-xl border border-dashed p-6 text-center text-xs text-[var(--text-muted)]" style={{ borderColor: "var(--border-subtle)" }}>
                  Preencha os campos para visualizar o resultado.
                </div>
              )}
            </div>
          </div>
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
            onClick={handleInsertClick}
            className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
          >
            Inserir no Texto
          </button>
        </div>
      </div>
    </div>
  );
}
