"use client";

import React, { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bold,
  Columns2,
  Eye,
  Heading2,
  ImagePlus,
  Italic,
  Link2,
  List,
  PenLine,
  Plus,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import { PAGE_CATEGORIES } from "@/lib/data/infobox-templates";
import type {
  CustomInfoboxField,
  InfoboxData,
  PageCategory,
  PageInput,
  WikiPage,
} from "@/lib/data/types";
import { canCreateSpoiler } from "@/lib/permissions";
import { extractInlineTags } from "@/lib/markdown/wikilinks";
import { MarkdownRenderer } from "@/components/wiki/MarkdownRenderer";
import {
  MAX_ARTICLE_IMAGE_SIZE_BYTES,
  validateImageFile,
} from "@/lib/media/image-optimizer";

interface PageEditorProps {
  existingPage?: WikiPage;
  initialTitle?: string;
}

export function PageEditor({ existingPage, initialTitle = "" }: PageEditorProps) {
  const router = useRouter();
  const {
    currentUser,
    pages,
    createPage,
    updatePage,
    uploadImageAsset,
  } = useWiki();

  const canSpoiler = canCreateSpoiler(currentUser);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [title, setTitle] = useState(existingPage?.title ?? initialTitle);
  const [folderPath, setFolderPath] = useState(existingPage?.folder_path ?? "/");
  const [category, setCategory] = useState<PageCategory>(
    existingPage?.category ?? "location"
  );
  const [summary, setSummary] = useState(existingPage?.summary ?? "");
  const [coverImageUrl, setCoverImageUrl] = useState(
    existingPage?.cover_image_url ?? ""
  );
  const [tagsRaw, setTagsRaw] = useState((existingPage?.tags ?? []).join(", "));
  const [isSpoiler, setIsSpoiler] = useState(existingPage?.is_spoiler ?? false);
  const [infoboxData, setInfoboxData] = useState<InfoboxData>(
    existingPage?.infobox_data ?? {}
  );
  const [customFields, setCustomFields] = useState<CustomInfoboxField[]>(
    existingPage?.infobox_data?.custom_fields ?? []
  );
  const [contentMd, setContentMd] = useState(
    existingPage?.content_md ??
      `# ${initialTitle || "Nova Página"}\n\nEscreva aqui a história, personagens ou detalhes. Use \`[[Nome de Outra Página]]\` para conectar notas.\n\n## Detalhes\n- \n`
  );
  const [changeNote, setChangeNote] = useState("");
  const [viewMode, setViewMode] = useState<"edit" | "split" | "preview">("split");
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Autocomplete [[wikilink
  const [wikiTrigger, setWikiTrigger] = useState<{
    query: string;
    startIndex: number;
  } | null>(null);

  const autocompleteMatches = useMemo(() => {
    if (!wikiTrigger) return [];
    const q = wikiTrigger.query.toLowerCase();
    return pages
      .filter((p) => p.title.toLowerCase().includes(q))
      .slice(0, 7);
  }, [pages, wikiTrigger]);

  const folderSuggestions = useMemo(() => {
    const defaults = [
      "/",
      "/Reinos",
      "/Personagens/NPCs",
      "/Itens",
      "/Facções",
      "/Eventos",
      "/Outros",
    ];
    const fromPages = pages.map((p) => p.folder_path).filter(Boolean);
    return Array.from(new Set([...defaults, ...fromPages])).sort();
  }, [pages]);

  const categoryMeta = PAGE_CATEGORIES[category];

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setContentMd(val);

    const cursor = e.target.selectionStart ?? val.length;
    const beforeCursor = val.slice(0, cursor);
    const match = /\[\[([^[\]\n]*)$/.exec(beforeCursor);
    if (match) {
      setWikiTrigger({
        query: match[1],
        startIndex: cursor - match[1].length,
      });
    } else {
      setWikiTrigger(null);
    }
  };

  const insertWikilinkFromAutocomplete = (targetTitle: string) => {
    if (!wikiTrigger || !textareaRef.current) return;
    const el = textareaRef.current;
    const cursor = el.selectionStart ?? contentMd.length;
    const prefix = contentMd.slice(0, wikiTrigger.startIndex);
    const suffix = contentMd.slice(cursor);
    const hasClosing = suffix.startsWith("]]");
    const insertion = hasClosing ? targetTitle : `${targetTitle}]]`;
    const nextValue = `${prefix}${insertion}${suffix}`;
    setContentMd(nextValue);
    setWikiTrigger(null);
    requestAnimationFrame(() => {
      el.focus();
      const pos = prefix.length + insertion.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const wrapSelection = (before: string, after = "") => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const selected = contentMd.slice(start, end);
    const next =
      contentMd.slice(0, start) +
      before +
      (selected || "texto") +
      after +
      contentMd.slice(end);
    setContentMd(next);
    requestAnimationFrame(() => {
      el.focus();
    });
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validationErr = validateImageFile(file, MAX_ARTICLE_IMAGE_SIZE_BYTES);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setError(null);
    setUploadingCover(true);
    try {
      const res = await uploadImageAsset(file, "covers");
      setCoverImageUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao enviar imagem.");
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("O título da página é obrigatório.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const cleanInfobox: InfoboxData = {
        ...infoboxData,
        custom_fields: customFields.filter(
          (f) => f.label.trim() && f.value.trim()
        ),
      };

      const payload: PageInput = {
        title: title.trim(),
        folder_path: folderPath.trim() || "/",
        category,
        content_md: contentMd,
        summary: summary.trim(),
        cover_image_url: coverImageUrl.trim() || null,
        infobox_data: cleanInfobox,
        tags: Array.from(
          new Set([
            ...tagsRaw
              .split(",")
              .map((t) => t.replace(/^#/, "").trim().toLowerCase())
              .filter(Boolean),
            ...extractInlineTags(contentMd),
          ])
        ),
        is_spoiler: canSpoiler ? isSpoiler : false,
        change_note: changeNote.trim() || undefined,
      };

      const saved = existingPage
        ? await updatePage(existingPage.id, payload)
        : await createPage(payload);

      router.push(`/wiki/${saved.slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar página.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-7xl space-y-6 p-4 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">
            {existingPage ? `Editando: ${existingPage.title}` : "Criar Nova Página"}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Toda edição gera automaticamente uma revisão no histórico e atualiza o grafo de conexões.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => router.back()}
            className="rounded-lg border px-3 py-2 text-xs font-medium hover:bg-[var(--bg-hover)]"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-500 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "Salvando..." : "Salvar Página"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Metadados principais */}
      <div
        className="grid gap-4 rounded-xl border p-4 md:grid-cols-2 lg:grid-cols-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
            Título da Página *
          </label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex: Valdris, Lyra Vance, Espada Solar..."
            className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
            Categoria / Infobox
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as PageCategory)}
            className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          >
            {(Object.keys(PAGE_CATEGORIES) as PageCategory[]).map((catId) => (
              <option key={catId} value={catId}>
                {PAGE_CATEGORIES[catId].label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
            Pasta (estilo Obsidian)
          </label>
          <input
            list="existing-folders"
            value={folderPath}
            onChange={(e) => setFolderPath(e.target.value)}
            placeholder="/Reinos/Norte"
            className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          />
          <datalist id="existing-folders">
            {folderSuggestions.map((f) => (
              <option key={f} value={f} />
            ))}
          </datalist>
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
            Resumo Curto (exibido no mapa e previews)
          </label>
          <input
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Uma frase resumindo este local, NPC ou item..."
            className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
            Tags (separadas por vírgula)
          </label>
          <input
            value={tagsRaw}
            onChange={(e) => setTagsRaw(e.target.value)}
            placeholder="cidade, porto, campanha-principal"
            className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
            Imagem da Infobox (WebP até 2 MB)
          </label>
          <div className="flex gap-2">
            <input
              value={coverImageUrl}
              onChange={(e) => setCoverImageUrl(e.target.value)}
              placeholder="URL ou envie um arquivo"
              className="w-full rounded-lg border px-2.5 py-2 text-xs outline-none focus:border-amber-500"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            />
            <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-2 text-xs hover:bg-[var(--bg-hover)]" style={{ borderColor: "var(--border-subtle)" }}>
              <ImagePlus className="h-3.5 w-3.5 text-amber-500" />
              <span>{uploadingCover ? "..." : "Upload"}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleCoverUpload}
              />
            </label>
          </div>
        </div>

        {canSpoiler && (
          <div className="md:col-span-2 lg:col-span-4">
            <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              <input
                type="checkbox"
                checked={isSpoiler}
                onChange={(e) => setIsSpoiler(e.target.checked)}
                className="accent-rose-500"
              />
              <ShieldAlert className="h-4 w-4 text-rose-400" />
              <span>
                <strong>Página Spoiler:</strong> oculta para jogadores na wiki, busca, grafo e pins do mapa (Mestres podem liberar jogadores específicos depois).
              </span>
            </label>
          </div>
        )}
      </div>

      {/* Área Principal: Editor Markdown + Ficha Infobox */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div
          className="flex flex-col overflow-hidden rounded-xl border lg:col-span-8"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          {/* Toolbar */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => wrapSelection("**", "**")}
                className="rounded p-1.5 hover:bg-[var(--bg-hover)]"
                title="Negrito"
              >
                <Bold className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => wrapSelection("*", "*")}
                className="rounded p-1.5 hover:bg-[var(--bg-hover)]"
                title="Itálico"
              >
                <Italic className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => wrapSelection("\n## ", "")}
                className="rounded p-1.5 hover:bg-[var(--bg-hover)]"
                title="Subtítulo"
              >
                <Heading2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => wrapSelection("\n- ", "")}
                className="rounded p-1.5 hover:bg-[var(--bg-hover)]"
                title="Lista"
              >
                <List className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => wrapSelection("[[", "]]")}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-amber-400 hover:bg-[var(--bg-hover)]"
                title="Inserir Wikilink"
              >
                <Link2 className="h-3.5 w-3.5" />
                [[Link]]
              </button>
              <button
                type="button"
                onClick={() =>
                  wrapSelection("\n> [!note] Observação\n> ", "\n")
                }
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs hover:bg-[var(--bg-hover)]"
                title="Inserir Callout estilo Obsidian"
              >
                <Sparkles className="h-3.5 w-3.5 text-sky-400" />
                Callout
              </button>
            </div>

            <div className="flex rounded-lg border p-0.5 text-xs" style={{ borderColor: "var(--border-subtle)" }}>
              <button
                type="button"
                onClick={() => setViewMode("edit")}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 ${
                  viewMode === "edit" ? "bg-[var(--accent-soft)] text-amber-400" : ""
                }`}
              >
                <PenLine className="h-3 w-3" />
                Editar
              </button>
              <button
                type="button"
                onClick={() => setViewMode("split")}
                className={`hidden items-center gap-1 rounded px-2 py-1 md:inline-flex ${
                  viewMode === "split" ? "bg-[var(--accent-soft)] text-amber-400" : ""
                }`}
              >
                <Columns2 className="h-3 w-3" />
                Dividido
              </button>
              <button
                type="button"
                onClick={() => setViewMode("preview")}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 ${
                  viewMode === "preview" ? "bg-[var(--accent-soft)] text-amber-400" : ""
                }`}
              >
                <Eye className="h-3 w-3" />
                Preview
              </button>
            </div>
          </div>

          <div
            className={`relative grid min-h-[480px] flex-1 ${
              viewMode === "split" ? "md:grid-cols-2" : "grid-cols-1"
            }`}
          >
            {viewMode !== "preview" && (
              <div className="relative flex flex-col border-r" style={{ borderColor: "var(--border-subtle)" }}>
                <textarea
                  ref={textareaRef}
                  value={contentMd}
                  onChange={handleTextareaChange}
                  placeholder="Digite em Markdown... Use [[ para autocomplete de páginas existentes."
                  className="font-mono-code min-h-[480px] w-full flex-1 resize-none bg-transparent p-4 text-xs leading-relaxed outline-none"
                />

                {wikiTrigger && autocompleteMatches.length > 0 && (
                  <div
                    className="absolute bottom-3 left-3 z-20 w-72 rounded-xl border p-1.5 shadow-2xl"
                    style={{
                      backgroundColor: "var(--bg-elevated)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Sugestões de [[Wikilink]]
                    </div>
                    {autocompleteMatches.map((match) => (
                      <button
                        key={match.id}
                        type="button"
                        onClick={() => insertWikilinkFromAutocomplete(match.title)}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-[var(--bg-hover)]"
                      >
                        <span className="truncate font-medium">{match.title}</span>
                        <span className="text-[10px] text-[var(--text-muted)]">
                          {PAGE_CATEGORIES[match.category].label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {viewMode !== "edit" && (
              <div className="max-h-[560px] overflow-y-auto p-5">
                <MarkdownRenderer content={contentMd} pages={pages} />
              </div>
            )}
          </div>
        </div>

        {/* Coluna da Infobox + Nota de Revisão */}
        <div className="space-y-4 lg:col-span-4">
          <div
            className="rounded-xl border p-4"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <h2 className="font-display mb-3 text-base font-bold">
              Infobox ({categoryMeta.label})
            </h2>
            <div className="space-y-3">
              {categoryMeta.fields.map((field) => (
                <div key={field.key}>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                    {field.label}
                  </label>
                  <input
                    value={String(infoboxData[field.key] ?? "")}
                    onChange={(e) =>
                      setInfoboxData((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }))
                    }
                    placeholder={field.placeholder}
                    className="w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-amber-500"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                </div>
              ))}

              <div className="border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
                    Campos Extras
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomFields((prev) => [...prev, { label: "", value: "" }])
                    }
                    className="inline-flex items-center gap-1 text-xs text-amber-400 hover:underline"
                  >
                    <Plus className="h-3 w-3" />
                    Adicionar
                  </button>
                </div>

                <div className="space-y-2">
                  {customFields.map((cf, idx) => (
                    <div key={idx} className="flex gap-1.5">
                      <input
                        value={cf.label}
                        onChange={(e) =>
                          setCustomFields((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, label: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Campo"
                        className="w-1/2 rounded border px-2 py-1 text-xs outline-none"
                        style={{
                          backgroundColor: "var(--bg-canvas)",
                          borderColor: "var(--border-subtle)",
                        }}
                      />
                      <input
                        value={cf.value}
                        onChange={(e) =>
                          setCustomFields((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, value: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Valor"
                        className="w-1/2 rounded border px-2 py-1 text-xs outline-none"
                        style={{
                          backgroundColor: "var(--bg-canvas)",
                          borderColor: "var(--border-subtle)",
                        }}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setCustomFields((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded p-1 text-[var(--text-muted)] hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div
            className="rounded-xl border p-4"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Resumo da Alteração (Histórico)
            </label>
            <input
              value={changeNote}
              onChange={(e) => setChangeNote(e.target.value)}
              placeholder="Ex: Adicionado bairro do Cais e novo NPC"
              className="w-full rounded-lg border px-2.5 py-2 text-xs outline-none focus:border-amber-500"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            />
          </div>
        </div>
      </div>
    </form>
  );
}
