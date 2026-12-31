"use client";

import React, { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Bold,
  Eye,
  Heading2,
  ImagePlus,
  Italic,
  LayoutGrid,
  Link2,
  List,
  PenLine,
  Sparkles,
  Table2,
  X,
} from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import type { WikiPage } from "@/lib/data/types";
import type { RichBlockKind } from "@/components/wiki/RichBlockBuilderModal";
import { MarkdownRenderer } from "@/components/wiki/MarkdownRenderer";
import { TagSuggestionPopover } from "@/components/ui/TagSuggestionPopover";
import {
  matchesIdentityQuery,
  scoreIdentityMatch,
} from "@/lib/tags/tag-autocomplete";
import {
  MAX_ARTICLE_IMAGE_SIZE_BYTES,
  validateImageFile,
} from "@/lib/media/image-optimizer";

const TableBuilderModal = dynamic(
  () =>
    import("@/components/wiki/TableBuilderModal").then(
      (mod) => mod.TableBuilderModal
    ),
  { ssr: false }
);

const RichBlockBuilderModal = dynamic(
  () =>
    import("@/components/wiki/RichBlockBuilderModal").then(
      (mod) => mod.RichBlockBuilderModal
    ),
  { ssr: false }
);

interface ProfileRichEditorProps {
  value: string;
  onChange: (value: string) => void;
  pages: WikiPage[];
  previewCardStyle?: React.CSSProperties;
}

const SLASH_COMMANDS: Array<{
  id: string;
  label: string;
  description: string;
  action: "table" | "image" | RichBlockKind;
}> = [
  { id: "tabela", label: "Tabela", description: "Linhas e colunas visuais", action: "table" },
  { id: "imagem", label: "Imagem / GIF", description: "URL externa ou upload WebP", action: "image" },
  { id: "galeria", label: "Galeria de Figuras", description: "Cards com legenda e zoom", action: "gallery" },
  { id: "abas", label: "Abas (Tabs)", description: "Alternar seções", action: "tabs" },
  { id: "recolhivel", label: "Spoiler / Recolhível", description: "Acordeão expansível", action: "spoiler" },
  { id: "colunas", label: "Colunas", description: "Layout lado a lado", action: "columns" },
  { id: "radar", label: "Gráfico de Radar", description: "Atributos em hexágono", action: "radar" },
  { id: "grafico", label: "Gráfico", description: "Barras, pizza ou linha", action: "chart" },
  { id: "medidores", label: "Barras / Medidores", description: "Progresso e afinidade", action: "meters" },
  { id: "arvore", label: "Árvore / Diagrama", description: "Hierarquia com [[Links]]", action: "tree" },
  { id: "statblock", label: "Statblock de RPG", description: "Ficha compacta estilo livro", action: "statblock" },
  { id: "timeline", label: "Linha do Tempo", description: "Marcos cronológicos", action: "timeline" },
  { id: "vinculos", label: "Vínculos", description: "Cards de relacionamento", action: "relations" },
  { id: "citacao", label: "Citação de Lore", description: "Pergaminho com autor", action: "lore" },
  { id: "submapa", label: "Sub-mapa Local", description: "Mapa clicável com pins", action: "submap" },
  { id: "badge", label: "Badge / Tecla / Spoiler", description: "Pílulas coloridas", action: "inline" },
];

export function ProfileRichEditor({
  value,
  onChange,
  pages,
  previewCardStyle,
}: ProfileRichEditorProps) {
  const { uploadImageAsset } = useWiki();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [richModalKind, setRichModalKind] = useState<RichBlockKind | null>(null);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [imgUrl, setImgUrl] = useState("");
  const [imgCaption, setImgCaption] = useState("");
  const [uploadingImg, setUploadingImg] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);

  const [wikiTrigger, setWikiTrigger] = useState<{
    query: string;
    startIndex: number;
  } | null>(null);
  const [wikiActiveIndex, setWikiActiveIndex] = useState(0);

  const [slashTrigger, setSlashTrigger] = useState<{
    query: string;
    startIndex: number;
  } | null>(null);
  const [slashActiveIndex, setSlashActiveIndex] = useState(0);

  const wikiMatches = useMemo(() => {
    if (!wikiTrigger) return [];
    const q = wikiTrigger.query.trim();
    if (!q) return pages.slice(0, 8);
    return pages
      .filter((p) => matchesIdentityQuery(p.title, q))
      .sort((a, b) => scoreIdentityMatch(a.title, q) - scoreIdentityMatch(b.title, q))
      .slice(0, 8);
  }, [pages, wikiTrigger]);

  const slashMatches = useMemo(() => {
    if (!slashTrigger) return [];
    const q = slashTrigger.query
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (cmd) => cmd.id.includes(q) || cmd.label.toLowerCase().includes(q)
    );
  }, [slashTrigger]);

  const insertSnippet = (before: string, after = "", placeholder = "") => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${before}${placeholder}${after}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.slice(start, end) || placeholder;
    const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
    onChange(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = start + before.length + selected.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const applyWikiSuggestion = (title: string) => {
    if (!wikiTrigger || !textareaRef.current) return;
    const el = textareaRef.current;
    const cursor = el.selectionStart;
    const before = value.slice(0, wikiTrigger.startIndex);
    const after = value.slice(cursor);
    const next = `${before}[[${title}]]${after}`;
    onChange(next);
    setWikiTrigger(null);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = before.length + title.length + 4;
      el.setSelectionRange(pos, pos);
    });
  };

  const applySlashCommand = (cmd: (typeof SLASH_COMMANDS)[number]) => {
    if (slashTrigger && textareaRef.current) {
      const cursor = textareaRef.current.selectionStart;
      const cleaned = `${value.slice(0, slashTrigger.startIndex)}${value.slice(cursor)}`;
      onChange(cleaned);
    }
    setSlashTrigger(null);
    if (cmd.action === "table") {
      setTableModalOpen(true);
    } else if (cmd.action === "image") {
      setImageModalOpen(true);
    } else {
      setRichModalKind(cmd.action);
    }
  };

  const handleTextareaChange = (nextVal: string, cursor: number) => {
    onChange(nextVal);
    const textBefore = nextVal.slice(0, cursor);
    const openIdx = textBefore.lastIndexOf("[[");
    if (openIdx >= 0) {
      const afterOpen = textBefore.slice(openIdx + 2);
      if (!afterOpen.includes("]]") && !afterOpen.includes("\n")) {
        setWikiTrigger({ query: afterOpen, startIndex: openIdx });
        setWikiActiveIndex(0);
        setSlashTrigger(null);
        return;
      }
    }
    setWikiTrigger(null);

    const lineStart = textBefore.lastIndexOf("\n") + 1;
    const currentLine = textBefore.slice(lineStart);
    const slashMatch = /^\/([^\s/]*)$/.exec(currentLine);
    if (slashMatch) {
      setSlashTrigger({ query: slashMatch[1], startIndex: lineStart });
      setSlashActiveIndex(0);
      return;
    }
    setSlashTrigger(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (wikiTrigger && wikiMatches.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setWikiActiveIndex((i) => (i + 1) % wikiMatches.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setWikiActiveIndex((i) => (i - 1 + wikiMatches.length) % wikiMatches.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        applyWikiSuggestion(wikiMatches[wikiActiveIndex].title);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setWikiTrigger(null);
        return;
      }
    }

    if (slashTrigger && slashMatches.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSlashActiveIndex((i) => (i + 1) % slashMatches.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSlashActiveIndex((i) => (i - 1 + slashMatches.length) % slashMatches.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        applySlashCommand(slashMatches[slashActiveIndex]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setSlashTrigger(null);
      }
    }
  };

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    const err = validateImageFile(file, MAX_ARTICLE_IMAGE_SIZE_BYTES);
    if (err) {
      setImgError(err);
      return;
    }
    setImgError(null);
    setUploadingImg(true);
    try {
      const res = await uploadImageAsset(file, "articles");
      setImgUrl(res.url);
    } catch (e) {
      setImgError(e instanceof Error ? e.message : "Erro ao enviar imagem.");
    } finally {
      setUploadingImg(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => insertSnippet("**", "**", "texto")}
            className="rounded border p-1.5 hover:bg-[var(--bg-hover)]"
            style={{ borderColor: "var(--border-subtle)" }}
            title="Negrito"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet("*", "*", "texto")}
            className="rounded border p-1.5 hover:bg-[var(--bg-hover)]"
            style={{ borderColor: "var(--border-subtle)" }}
            title="Itálico"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet("\n## ", "\n", "Seção")}
            className="rounded border p-1.5 hover:bg-[var(--bg-hover)]"
            style={{ borderColor: "var(--border-subtle)" }}
            title="Título"
          >
            <Heading2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet("\n- ", "", "Item")}
            className="rounded border p-1.5 hover:bg-[var(--bg-hover)]"
            style={{ borderColor: "var(--border-subtle)" }}
            title="Lista"
          >
            <List className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet("[[", "]]", "Nome da Página")}
            className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium hover:bg-[var(--bg-hover)]"
            style={{ borderColor: "var(--border-subtle)" }}
            title="Citar página da wiki"
          >
            <Link2 className="h-3.5 w-3.5 text-amber-400" />
            [[Link]]
          </button>
          <button
            type="button"
            onClick={() => setTableModalOpen(true)}
            className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium hover:bg-[var(--bg-hover)]"
            style={{ borderColor: "var(--border-subtle)" }}
            title="Inserir tabela"
          >
            <Table2 className="h-3.5 w-3.5" />
            Tabela
          </button>
          <button
            type="button"
            onClick={() => setImageModalOpen(true)}
            className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium hover:bg-[var(--bg-hover)]"
            style={{ borderColor: "var(--border-subtle)" }}
            title="Inserir imagem ou GIF"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Imagem
          </button>
          <button
            type="button"
            onClick={() => setRichModalKind("lore")}
            className="inline-flex items-center gap-1 rounded border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-400 hover:bg-amber-500/20"
            title="Inserir blocos ricos da wiki (radar, statblock, timeline, galeria, abas...)"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Blocos Ricos
          </button>
        </div>

        <div
          className="inline-flex overflow-hidden rounded-lg border text-[11px]"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <button
            type="button"
            onClick={() => setMode("edit")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 font-medium ${
              mode === "edit"
                ? "bg-[var(--accent-soft)] text-amber-400"
                : "text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            <PenLine className="h-3 w-3" />
            Editar
          </button>
          <button
            type="button"
            onClick={() => setMode("preview")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 font-medium ${
              mode === "preview"
                ? "bg-[var(--accent-soft)] text-amber-400"
                : "text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            <Eye className="h-3 w-3" />
            Preview
          </button>
        </div>
      </div>

      {mode === "edit" ? (
        <div className="relative">
          <textarea
            ref={textareaRef}
            rows={10}
            value={value}
            onChange={(e) => handleTextareaChange(e.target.value, e.target.selectionStart)}
            onKeyDown={handleKeyDown}
            placeholder="Escreva sua bio livremente. Use [[Nome da Página]] para citar qualquer coisa da wiki ou digite / no início da linha para abrir blocos ricos (tabelas, gráficos, galeria, abas, statblock, citações...)."
            className="w-full rounded-xl border p-3 font-mono-code text-xs leading-relaxed outline-none focus:border-amber-500"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          />

          {wikiTrigger && wikiMatches.length > 0 && (
            <TagSuggestionPopover
              title="Citar página [[...]]"
              suggestions={wikiMatches.map((p) => ({
                tag: p.title,
                count: 1,
                meta: p.folder_path,
              }))}
              activeIndex={wikiActiveIndex}
              onSelect={applyWikiSuggestion}
              onHoverIndex={setWikiActiveIndex}
              className="mt-1"
            />
          )}

          {slashTrigger && slashMatches.length > 0 && (
            <div
              className="mt-1 max-h-56 overflow-y-auto rounded-xl border p-1.5 shadow-xl"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="mb-1 flex items-center gap-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <Sparkles className="h-3 w-3 text-amber-400" />
                Blocos da Wiki
              </div>
              {slashMatches.map((cmd, idx) => (
                <button
                  key={cmd.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applySlashCommand(cmd);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs ${
                    idx === slashActiveIndex
                      ? "bg-[var(--accent-soft)] text-amber-400"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <span className="font-semibold">{cmd.label}</span>
                  <span className="text-[10px] text-[var(--text-muted)]">{cmd.description}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div
          className="profile-themed-prose min-h-[220px] rounded-xl border p-4"
          style={
            previewCardStyle ?? {
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }
          }
        >
          {value.trim() ? (
            <MarkdownRenderer content={value} pages={pages} />
          ) : (
            <p className="text-xs italic text-[var(--text-muted)]">
              Nada escrito ainda.
            </p>
          )}
        </div>
      )}

      <p className="text-[11px] text-[var(--text-muted)]">
        Dica: aceita exatamente tudo que uma página da wiki aceita — digite{" "}
        <code className="text-amber-400">[[</code> para citar páginas ou{" "}
        <code className="text-amber-400">/</code> no início de uma linha para blocos ricos.
      </p>

      <TableBuilderModal
        open={tableModalOpen}
        onClose={() => setTableModalOpen(false)}
        onInsert={(md) => {
          insertSnippet(`\n${md}\n`, "");
          setTableModalOpen(false);
        }}
      />

      {richModalKind && (
        <RichBlockBuilderModal
          open
          initialKind={richModalKind}
          pages={pages}
          onClose={() => setRichModalKind(null)}
          onInsert={(md) => {
            insertSnippet(`\n${md}\n`, "");
            setRichModalKind(null);
          }}
        />
      )}

      {imageModalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setImageModalOpen(false)}
        >
          <div
            className="w-full max-w-md space-y-3 rounded-2xl border p-5 shadow-2xl"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Inserir Imagem ou GIF</h3>
              <button
                type="button"
                onClick={() => setImageModalOpen(false)}
                className="rounded p-1 hover:bg-[var(--bg-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {imgError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2 text-xs text-rose-300">
                {imgError}
              </div>
            )}
            <input
              value={imgUrl}
              onChange={(e) => setImgUrl(e.target.value)}
              placeholder="Cole a URL externa (Imgur, Discord, Catbox...)"
              className="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-amber-500"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            />
            <label
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs hover:bg-[var(--bg-hover)]"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <ImagePlus className="h-3.5 w-3.5" />
              {uploadingImg ? "Otimizando..." : "Ou enviar imagem (WebP/GIF)"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleImageUpload(e.target.files?.[0])}
              />
            </label>
            <input
              value={imgCaption}
              onChange={(e) => setImgCaption(e.target.value)}
              placeholder="Legenda opcional"
              className="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-amber-500"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setImageModalOpen(false)}
                className="rounded-lg border px-3 py-1.5 text-xs"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!imgUrl.trim()}
                onClick={() => {
                  const caption = imgCaption.trim() || "Imagem";
                  insertSnippet(`\n![${caption}](${imgUrl.trim()})\n`, "");
                  setImgUrl("");
                  setImgCaption("");
                  setImageModalOpen(false);
                }}
                className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
              >
                Inserir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
