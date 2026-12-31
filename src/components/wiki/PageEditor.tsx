"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  Bold,
  Columns2,
  Eye,
  Heading2,
  ImagePlus,
  Italic,
  LayoutGrid,
  Link2,
  List,
  PenLine,
  Plus,
  Save,
  ShieldAlert,
  Sparkles,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import {
  UNCATEGORIZED_CATEGORY,
  UNCATEGORIZED_ID,
} from "@/lib/data/infobox-templates";
import type {
  CustomInfoboxField,
  InfoboxData,
  InfoboxGalleryImage,
  PageCategory,
  PageInput,
  WikiPage,
} from "@/lib/data/types";
import type { RichBlockKind } from "@/components/wiki/RichBlockBuilderModal";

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
import { canCreateSpoiler, canManageCategories } from "@/lib/permissions";
import { CategoryFormModal } from "@/components/wiki/CategoryManagerModal";
import {
  extractInlineTags,
  normalizeFolderPath,
} from "@/lib/markdown/wikilinks";
import { MarkdownRenderer } from "@/components/wiki/MarkdownRenderer";
import { TagSuggestionPopover } from "@/components/ui/TagSuggestionPopover";
import {
  SmartSuggestInput,
  type PlainSuggestionOption,
} from "@/components/ui/SmartSuggestInput";
import {
  applyCommaTokenSuggestion,
  collectExistingTags,
  filterTagSuggestions,
  getActiveCommaToken,
  matchesIdentityQuery,
  normalizeIdentityText,
  normalizeTagSearch,
  scoreIdentityMatch,
} from "@/lib/tags/tag-autocomplete";
import {
  MAX_ARTICLE_IMAGE_SIZE_BYTES,
  validateImageFile,
} from "@/lib/media/image-optimizer";

interface PageEditorProps {
  existingPage?: WikiPage;
  initialTitle?: string;
  initialFolder?: string;
  hasExplicitFolder?: boolean;
}

const SELECTED_FOLDER_STORAGE_KEY = "wiki_rpg_selected_folder_v1";

const DEFAULT_NEW_PAGE_CONTENT_MD =
  `## Visão Geral\n\nEscreva aqui a história, personagens ou detalhes. Use \`[[Nome de Outra Página]]\` para conectar notas ou digite \`/\` no início de uma linha para inserir tabelas, imagens, gráficos e blocos.\n\n## Detalhes\n- \n`;

function readStoredSelectedFolder(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SELECTED_FOLDER_STORAGE_KEY);
    if (!raw) return null;
    const norm = normalizeFolderPath(raw);
    return norm === "/" ? null : norm;
  } catch {
    return null;
  }
}

interface EditorDraft {
  title: string;
  folderPath: string;
  category: PageCategory;
  summary: string;
  coverImageUrl: string;
  tagsRaw: string;
  isSpoiler: boolean;
  infoboxData: InfoboxData;
  customFields: CustomInfoboxField[];
  galleryImages?: InfoboxGalleryImage[];
  contentMd: string;
  changeNote: string;
  savedAt: string;
}

interface SlashCommandItem {
  id: string;
  label: string;
  description: string;
  action: "table" | "image" | RichBlockKind;
}

const SLASH_COMMANDS: SlashCommandItem[] = [
  { id: "tabela", label: "Tabela", description: "Construtor visual de linhas e colunas", action: "table" },
  { id: "imagem", label: "Imagem / GIF", description: "URL externa (0 bytes) ou upload WebP", action: "image" },
  { id: "galeria", label: "Galeria de Figuras", description: "Cards lado a lado com legenda e zoom", action: "gallery" },
  { id: "abas", label: "Abas (Tabs)", description: "Alternar seções dentro da página", action: "tabs" },
  { id: "recolhivel", label: "Seção Recolhível / Spoiler", description: "Acordeão expansível", action: "spoiler" },
  { id: "colunas", label: "Colunas (2 ou 3)", description: "Layout lado a lado", action: "columns" },
  { id: "radar", label: "Gráfico de Radar", description: "Pentágono/hexágono de atributos", action: "radar" },
  { id: "grafico", label: "Gráfico (Barras / Pizza / Linha)", description: "Visualização de dados", action: "chart" },
  { id: "medidores", label: "Barras / Medidores", description: "Reputação, poder ou progresso", action: "meters" },
  { id: "arvore", label: "Árvore / Diagrama", description: "Hierarquia com [[Wikilinks]]", action: "tree" },
  { id: "statblock", label: "Statblock de RPG", description: "Ficha compacta estilo livro", action: "statblock" },
  { id: "timeline", label: "Linha do Tempo", description: "Marcos cronológicos", action: "timeline" },
  { id: "vinculos", label: "Relacionamentos / Vínculos", description: "Cards com retrato e relação", action: "relations" },
  { id: "citacao", label: "Citação de Lore", description: "Caixa pergaminho com autor", action: "lore" },
  { id: "submapa", label: "Sub-mapa Local", description: "Mapa clicável com pins", action: "submap" },
  { id: "badge", label: "Badge / Tecla / Spoiler Inline", description: "Pílulas coloridas e teclas", action: "inline" },
];

function getDraftStorageKey(pageId?: string): string {
  return `wiki_editor_draft_v1:${pageId ?? "new"}`;
}

export function PageEditor({
  existingPage,
  initialTitle = "",
  initialFolder = "/",
  hasExplicitFolder = false,
}: PageEditorProps) {
  const router = useRouter();
  const {
    currentUser,
    categories,
    getCategory,
    pages,
    createPage,
    updatePage,
    uploadImageAsset,
    createCategory,
  } = useWiki();

  const canSpoiler = canCreateSpoiler(currentUser);
  const allowCreateCategory = canManageCategories(currentUser);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const tagsInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState(existingPage?.title ?? initialTitle);
  const [folderPath, setFolderPath] = useState(
    existingPage?.folder_path ?? normalizeFolderPath(initialFolder)
  );
  const [category, setCategory] = useState<PageCategory>(
    existingPage?.category ?? ""
  );
  const [newCategoryModalOpen, setNewCategoryModalOpen] = useState(false);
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
  const [galleryImages, setGalleryImages] = useState<InfoboxGalleryImage[]>(
    Array.isArray(existingPage?.infobox_data?.gallery_images)
      ? existingPage.infobox_data.gallery_images
      : []
  );
  const [contentMd, setContentMd] = useState(
    existingPage?.content_md ?? DEFAULT_NEW_PAGE_CONTENT_MD
  );
  const [changeNote, setChangeNote] = useState("");
  const [viewMode, setViewMode] = useState<"edit" | "split" | "preview">("split");
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingInlineImage, setUploadingInlineImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [richModalKind, setRichModalKind] = useState<RichBlockKind | null>(null);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [inlineImgUrl, setInlineImgUrl] = useState("");
  const [inlineImgCaption, setInlineImgCaption] = useState("");
  const [inlineImgAlign, setInlineImgAlign] = useState<"center" | "right" | "left">("center");
  const [inlineImgWidth, setInlineImgWidth] = useState("");
  const [slashTrigger, setSlashTrigger] = useState<{
    query: string;
    startIndex: number;
  } | null>(null);
  const [slashActiveIndex, setSlashActiveIndex] = useState(0);

  const draftKey = useMemo(
    () => getDraftStorageKey(existingPage?.id),
    [existingPage?.id]
  );

  // Restaura rascunho salvo localmente no navegador (proteção contra F5)
  // e sincroniza a pasta selecionada na barra lateral para novas páginas
  useEffect(() => {
    if (typeof window === "undefined") return;
    const selectedFromSidebar = !existingPage
      ? hasExplicitFolder
        ? normalizeFolderPath(initialFolder)
        : readStoredSelectedFolder() ?? normalizeFolderPath(initialFolder)
      : null;

    if (selectedFromSidebar && selectedFromSidebar !== "/") {
      setFolderPath(selectedFromSidebar);
    }

    try {
      const raw = window.localStorage.getItem(draftKey);
      if (raw) {
        const draft = JSON.parse(raw) as Partial<EditorDraft>;
        const hasRealDraftContent =
          Boolean(existingPage) ||
          Boolean(draft.title?.trim()) ||
          Boolean(draft.category?.trim()) ||
          Boolean(draft.summary?.trim()) ||
          Boolean(draft.coverImageUrl?.trim()) ||
          Boolean(draft.tagsRaw?.trim()) ||
          Boolean(draft.isSpoiler) ||
          (Array.isArray(draft.customFields) && draft.customFields.length > 0) ||
          (Array.isArray(draft.galleryImages) && draft.galleryImages.length > 0) ||
          (draft.infoboxData &&
            Object.entries(draft.infoboxData).some(
              ([k, v]) =>
                k !== "custom_fields" &&
                k !== "gallery_images" &&
                typeof v === "string" &&
                v.trim().length > 0
            )) ||
          (typeof draft.contentMd === "string" &&
            draft.contentMd.trim() !== DEFAULT_NEW_PAGE_CONTENT_MD.trim());

        if (hasRealDraftContent) {
          if (typeof draft.title === "string") setTitle(draft.title);
          // Só restaura a pasta do rascunho se nenhuma pasta foi selecionada explicitamente
          if (
            typeof draft.folderPath === "string" &&
            (!selectedFromSidebar || selectedFromSidebar === "/")
          ) {
            setFolderPath(normalizeFolderPath(draft.folderPath));
          }
          if (typeof draft.category === "string" && draft.category.trim()) {
            setCategory(draft.category);
          }
          if (typeof draft.summary === "string") setSummary(draft.summary);
          if (typeof draft.coverImageUrl === "string") {
            setCoverImageUrl(draft.coverImageUrl);
          }
          if (typeof draft.tagsRaw === "string") setTagsRaw(draft.tagsRaw);
          if (typeof draft.isSpoiler === "boolean") setIsSpoiler(draft.isSpoiler);
          if (draft.infoboxData && typeof draft.infoboxData === "object") {
            setInfoboxData(draft.infoboxData);
          }
          if (Array.isArray(draft.customFields)) {
            setCustomFields(draft.customFields);
          }
          if (Array.isArray(draft.galleryImages)) {
            setGalleryImages(draft.galleryImages);
          }
          if (typeof draft.contentMd === "string") setContentMd(draft.contentMd);
          if (typeof draft.changeNote === "string") setChangeNote(draft.changeNote);
          setDraftRestored(true);
        } else {
          // Remove rascunho vazio/fantasma para não sobrescrever futuras criações
          window.localStorage.removeItem(draftKey);
        }
      }
    } catch {
      // Ignora rascunho corrompido
    } finally {
      setDraftHydrated(true);
    }
  }, [draftKey, existingPage, hasExplicitFolder, initialFolder]);

  // Atualiza a pasta em tempo real se o usuário selecionar outra pasta na barra lateral
  // enquanto já estiver na tela de criar nova página
  useEffect(() => {
    if (existingPage || typeof window === "undefined") return;
    const handleSelectedFolderEvent = (event: Event) => {
      const customEvent = event as CustomEvent<{ folderPath?: string }>;
      const nextFolder = customEvent.detail?.folderPath ?? "/";
      setFolderPath(normalizeFolderPath(nextFolder));
    };
    window.addEventListener(
      "wiki:selected-folder-changed",
      handleSelectedFolderEvent
    );
    return () => {
      window.removeEventListener(
        "wiki:selected-folder-changed",
        handleSelectedFolderEvent
      );
    };
  }, [existingPage]);

  // Salva rascunho automaticamente no localStorage enquanto edita
  useEffect(() => {
    if (!draftHydrated || typeof window === "undefined") return;
    const hasMeaningfulContent =
      Boolean(existingPage) ||
      Boolean(title.trim()) ||
      Boolean(category.trim()) ||
      Boolean(summary.trim()) ||
      Boolean(coverImageUrl.trim()) ||
      Boolean(tagsRaw.trim()) ||
      Boolean(isSpoiler) ||
      customFields.length > 0 ||
      galleryImages.length > 0 ||
      Object.entries(infoboxData).some(
        ([k, v]) =>
          k !== "custom_fields" &&
          k !== "gallery_images" &&
          typeof v === "string" &&
          v.trim().length > 0
      ) ||
      contentMd.trim() !== DEFAULT_NEW_PAGE_CONTENT_MD.trim();

    const timer = window.setTimeout(() => {
      try {
        if (!hasMeaningfulContent) {
          window.localStorage.removeItem(draftKey);
          return;
        }
        const draft: EditorDraft = {
          title,
          folderPath,
          category,
          summary,
          coverImageUrl,
          tagsRaw,
          isSpoiler,
          infoboxData,
          customFields,
          galleryImages,
          contentMd,
          changeNote,
          savedAt: new Date().toISOString(),
        };
        window.localStorage.setItem(draftKey, JSON.stringify(draft));
      } catch {
        // Ignora erro de cota do localStorage
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [
    draftHydrated,
    draftKey,
    existingPage,
    title,
    folderPath,
    category,
    summary,
    coverImageUrl,
    tagsRaw,
    isSpoiler,
    infoboxData,
    customFields,
    galleryImages,
    contentMd,
    changeNote,
  ]);

  const handleDiscardDraft = () => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(draftKey);
    }
    setTitle(existingPage?.title ?? initialTitle);
    setFolderPath(
      existingPage?.folder_path ?? normalizeFolderPath(initialFolder)
    );
    setCategory(existingPage?.category ?? "");
    setSummary(existingPage?.summary ?? "");
    setCoverImageUrl(existingPage?.cover_image_url ?? "");
    setTagsRaw((existingPage?.tags ?? []).join(", "));
    setIsSpoiler(existingPage?.is_spoiler ?? false);
    setInfoboxData(existingPage?.infobox_data ?? {});
    setCustomFields(existingPage?.infobox_data?.custom_fields ?? []);
    setGalleryImages(
      Array.isArray(existingPage?.infobox_data?.gallery_images)
        ? existingPage.infobox_data.gallery_images
        : []
    );
    setContentMd(existingPage?.content_md ?? DEFAULT_NEW_PAGE_CONTENT_MD);
    setChangeNote("");
    setDraftRestored(false);
  };

  // Autocomplete [[wikilink
  const [wikiTrigger, setWikiTrigger] = useState<{
    query: string;
    startIndex: number;
  } | null>(null);

  // Autocomplete #tag inline no Markdown
  const [inlineTagTrigger, setInlineTagTrigger] = useState<{
    query: string;
    startIndex: number;
  } | null>(null);
  const [inlineTagActiveIndex, setInlineTagActiveIndex] = useState(-1);

  // Autocomplete no campo de Tags (separadas por vírgula)
  const [tagsFocused, setTagsFocused] = useState(false);
  const [tagsCursor, setTagsCursor] = useState(0);
  const [tagsActiveIndex, setTagsActiveIndex] = useState(-1);

  const allExistingTags = useMemo(() => collectExistingTags(pages), [pages]);

  const activeCommaTag = useMemo(
    () => getActiveCommaToken(tagsRaw, tagsCursor),
    [tagsRaw, tagsCursor]
  );

  const tagFieldSuggestions = useMemo(() => {
    if (!tagsFocused) return [];
    return filterTagSuggestions(allExistingTags, activeCommaTag.token, {
      exclude: activeCommaTag.otherTokens,
      limit: allExistingTags.length || 200,
    });
  }, [allExistingTags, activeCommaTag, tagsFocused]);

  const inlineTagSuggestions = useMemo(() => {
    if (!inlineTagTrigger) return [];
    return filterTagSuggestions(allExistingTags, inlineTagTrigger.query, {
      limit: allExistingTags.length || 200,
    });
  }, [allExistingTags, inlineTagTrigger]);

  const autocompleteMatches = useMemo(() => {
    if (!wikiTrigger) return [];
    const q = wikiTrigger.query;
    return pages
      .filter((p) => matchesIdentityQuery(p.title, q))
      .sort((a, b) => {
        const rA = scoreIdentityMatch(a.title, q);
        const rB = scoreIdentityMatch(b.title, q);
        const sA = rA < 0 ? 99 : rA;
        const sB = rB < 0 ? 99 : rB;
        return sA - sB || a.title.localeCompare(b.title, "pt-BR");
      })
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

  const folderSuggestOptions = useMemo<PlainSuggestionOption[]>(
    () => folderSuggestions.map((f) => ({ value: f, kind: "folder" })),
    [folderSuggestions]
  );

  // Coleta valores já utilizados em cada campo da Infobox em outras páginas
  // unificando variações de gênero/acento sob a forma mais frequente
  const infoboxFieldValueOptions = useMemo(() => {
    const map = new Map<string, PlainSuggestionOption[]>();
    const groupsByField = new Map<
      string,
      Map<string, { total: number; variants: Map<string, number> }>
    >();

    for (const p of pages) {
      if (!p.infobox_data) continue;
      for (const [k, v] of Object.entries(p.infobox_data)) {
        if (k === "custom_fields" || k.startsWith("__") || typeof v !== "string" || !v.trim()) {
          continue;
        }
        let fieldGroups = groupsByField.get(k);
        if (!fieldGroups) {
          fieldGroups = new Map();
          groupsByField.set(k, fieldGroups);
        }
        for (const token of v.split(",")) {
          const clean = token.trim();
          if (!clean) continue;
          const canonKey = normalizeIdentityText(clean);
          if (!canonKey) continue;
          let grp = fieldGroups.get(canonKey);
          if (!grp) {
            grp = { total: 0, variants: new Map() };
            fieldGroups.set(canonKey, grp);
          }
          grp.total += 1;
          grp.variants.set(clean, (grp.variants.get(clean) ?? 0) + 1);
        }
      }
    }

    for (const [fieldKey, fieldGroups] of groupsByField.entries()) {
      const options = Array.from(fieldGroups.entries())
        .map(([canonKey, { total, variants }]) => {
          const preferred = Array.from(variants.entries()).sort((a, b) => {
            if (b[1] !== a[1]) return b[1] - a[1];
            const aIsCanon = normalizeTagSearch(a[0]) === canonKey ? 0 : 1;
            const bIsCanon = normalizeTagSearch(b[0]) === canonKey ? 0 : 1;
            if (aIsCanon !== bIsCanon) return aIsCanon - bIsCanon;
            return a[0].localeCompare(b[0], "pt-BR");
          })[0][0];
          return { value: preferred, total };
        })
        .sort((a, b) => b.total - a.total || a.value.localeCompare(b.value, "pt-BR"))
        .map(({ value: val, total }) => ({
          value: val,
          meta: total > 1 ? `${total}x` : undefined,
          kind: "value" as const,
        }));
      map.set(fieldKey, options);
    }

    return map;
  }, [pages]);

  const relationalInfoboxKeys = useMemo(
    () =>
      new Set([
        "region",
        "ruler",
        "factions",
        "notable_places",
        "affiliation",
        "current_location",
        "owner",
        "origin",
        "leader",
        "headquarters",
        "allies",
        "rivals",
        "location",
        "participants",
      ]),
    []
  );

  const categoryMeta = getCategory(category);

  const slashMatches = useMemo(() => {
    if (!slashTrigger) return [];
    const q = slashTrigger.query
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (cmd) =>
        cmd.id.includes(q) ||
        cmd.label
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .includes(q) ||
        cmd.description
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .includes(q)
    );
  }, [slashTrigger]);

  const insertSnippetAtCursor = (snippet: string, replaceStart?: number) => {
    const el = textareaRef.current;
    const cursor = el ? el.selectionStart ?? contentMd.length : contentMd.length;
    const start = replaceStart !== undefined ? replaceStart : cursor;
    const end = el ? el.selectionEnd ?? cursor : cursor;
    const nextValue = `${contentMd.slice(0, start)}${snippet}${contentMd.slice(end)}`;
    setContentMd(nextValue);
    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        const pos = start + snippet.length;
        el.setSelectionRange(pos, pos);
      }
    });
  };

  const executeSlashCommand = (cmd: SlashCommandItem) => {
    if (slashTrigger && textareaRef.current) {
      const cursor = textareaRef.current.selectionStart ?? contentMd.length;
      const cleaned = `${contentMd.slice(0, slashTrigger.startIndex)}${contentMd.slice(
        cursor
      )}`;
      setContentMd(cleaned);
    }
    setSlashTrigger(null);
    setSlashActiveIndex(0);

    if (cmd.action === "table") {
      setTableModalOpen(true);
    } else if (cmd.action === "image") {
      setInlineImgUrl("");
      setInlineImgCaption("");
      setInlineImgAlign("center");
      setInlineImgWidth("");
      setImageModalOpen(true);
    } else {
      setRichModalKind(cmd.action);
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setContentMd(val);

    const cursor = e.target.selectionStart ?? val.length;
    const beforeCursor = val.slice(0, cursor);
    const wikiMatch = /\[\[([^[\]\n]*)$/.exec(beforeCursor);
    if (wikiMatch) {
      setWikiTrigger({
        query: wikiMatch[1],
        startIndex: cursor - wikiMatch[1].length,
      });
      setInlineTagTrigger(null);
      setInlineTagActiveIndex(-1);
      setSlashTrigger(null);
      return;
    }

    setWikiTrigger(null);

    const tagMatch = /(?:^|[\s(,;])#([a-zA-ZÀ-ÿ0-9_-]{1,40})$/.exec(beforeCursor);
    if (tagMatch) {
      setInlineTagTrigger({
        query: tagMatch[1],
        startIndex: cursor - tagMatch[1].length,
      });
      setInlineTagActiveIndex(-1);
      setSlashTrigger(null);
      return;
    }

    setInlineTagTrigger(null);
    setInlineTagActiveIndex(-1);

    const lineStart = beforeCursor.lastIndexOf("\n") + 1;
    const currentLineBeforeCursor = beforeCursor.slice(lineStart);
    const slashMatch = /^\s*\/([a-zA-ZÀ-ÿ0-9-]*)$/.exec(currentLineBeforeCursor);
    if (slashMatch) {
      const slashCharIdx = beforeCursor.lastIndexOf("/");
      setSlashTrigger({
        query: slashMatch[1],
        startIndex: slashCharIdx,
      });
      setSlashActiveIndex(0);
    } else {
      setSlashTrigger(null);
    }
  };

  const insertInlineTagFromAutocomplete = (tag: string) => {
    if (!inlineTagTrigger || !textareaRef.current) return;
    const el = textareaRef.current;
    const cursor = el.selectionStart ?? contentMd.length;
    const prefix = contentMd.slice(0, inlineTagTrigger.startIndex);
    const suffix = contentMd.slice(cursor);
    const inlineValue = tag.includes(" ") ? tag.replace(/\s+/g, "-") : tag;
    const nextValue = `${prefix}${inlineValue}${suffix}`;
    setContentMd(nextValue);
    setInlineTagTrigger(null);
    setInlineTagActiveIndex(-1);

    // Se a tag original tiver espaços (ex: "Associação da Guilda"), garante no campo de tags
    if (tag.includes(" ")) {
      const existing = tagsRaw
        .split(",")
        .map((t) => t.replace(/^#/, "").trim().toLowerCase())
        .filter(Boolean);
      if (!existing.includes(tag.toLowerCase())) {
        setTagsRaw((prev) => (prev.trim() ? `${prev.trim().replace(/,\s*$/, "")}, ${tag}` : tag));
      }
    }

    requestAnimationFrame(() => {
      el.focus();
      const pos = prefix.length + inlineValue.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashTrigger && slashMatches.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSlashActiveIndex((prev) => (prev + 1) % slashMatches.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSlashActiveIndex((prev) =>
          prev <= 0 ? slashMatches.length - 1 : prev - 1
        );
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        const chosen = slashMatches[slashActiveIndex];
        if (chosen) executeSlashCommand(chosen);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setSlashTrigger(null);
        return;
      }
    }

    if (!inlineTagTrigger || inlineTagSuggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setInlineTagActiveIndex((prev) => (prev + 1) % inlineTagSuggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setInlineTagActiveIndex((prev) =>
        prev <= 0 ? inlineTagSuggestions.length - 1 : prev - 1
      );
    } else if ((e.key === "Enter" || e.key === "Tab") && inlineTagActiveIndex >= 0) {
      e.preventDefault();
      const chosen = inlineTagSuggestions[inlineTagActiveIndex];
      if (chosen) insertInlineTagFromAutocomplete(chosen.tag);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setInlineTagTrigger(null);
      setInlineTagActiveIndex(-1);
    }
  };

  const applyTagFieldSuggestion = (tag: string) => {
    const { nextValue, nextCursor } = applyCommaTokenSuggestion(
      tagsRaw,
      activeCommaTag,
      tag
    );
    setTagsRaw(nextValue);
    setTagsCursor(nextCursor);
    setTagsActiveIndex(-1);
    requestAnimationFrame(() => {
      const el = tagsInputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleTagsInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!tagsFocused || tagFieldSuggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setTagsActiveIndex((prev) => (prev + 1) % tagFieldSuggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setTagsActiveIndex((prev) =>
        prev <= 0 ? tagFieldSuggestions.length - 1 : prev - 1
      );
    } else if ((e.key === "Enter" || e.key === "Tab") && tagsActiveIndex >= 0) {
      e.preventDefault();
      const chosen = tagFieldSuggestions[tagsActiveIndex];
      if (chosen) applyTagFieldSuggestion(chosen.tag);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setTagsFocused(false);
      setTagsActiveIndex(-1);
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

  const handleInlineImageFile = async (file: File) => {
    const validationErr = validateImageFile(file, MAX_ARTICLE_IMAGE_SIZE_BYTES);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setError(null);
    setUploadingInlineImage(true);
    try {
      const res = await uploadImageAsset(file, "articles");
      if (imageModalOpen) {
        setInlineImgUrl(res.url);
      } else {
        const cleanName = file.name.replace(/\.[^/.]+$/, "");
        insertSnippetAtCursor(`\n![${cleanName}](${res.url})\n`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao enviar imagem.");
    } finally {
      setUploadingInlineImage(false);
    }
  };

  const handleTextareaPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items ?? []);
    const imageItem = items.find((it) => it.type.startsWith("image/"));
    if (imageItem) {
      const file = imageItem.getAsFile();
      if (file) {
        e.preventDefault();
        void handleInlineImageFile(file);
      }
    }
  };

  const handleTextareaDrop = (e: React.DragEvent<HTMLTextAreaElement>) => {
    const files = Array.from(e.dataTransfer?.files ?? []);
    const imageFile = files.find((f) => f.type.startsWith("image/"));
    if (imageFile) {
      e.preventDefault();
      void handleInlineImageFile(imageFile);
    }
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
    if (!category.trim()) {
      setError("Selecione uma categoria antes de salvar a página.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const cleanGallery = galleryImages
        .map((g) => ({ label: g.label.trim(), url: g.url.trim() }))
        .filter((g) => g.url.length > 0);

      const cleanInfobox: InfoboxData = {
        ...infoboxData,
        custom_fields: customFields.filter(
          (f) => f.label.trim() && f.value.trim()
        ),
        gallery_images: cleanGallery.length > 0 ? cleanGallery : undefined,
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

      if (typeof window !== "undefined") {
        window.localStorage.removeItem(draftKey);
      }
      router.push(`/wiki/${saved.slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar página.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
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

      {draftRestored && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-2 text-xs text-amber-300">
          <span>
            Rascunho recuperado automaticamente do cache local do navegador.
          </span>
          <button
            type="button"
            onClick={handleDiscardDraft}
            className="rounded border border-amber-500/40 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/20"
          >
            Descartar rascunho
          </button>
        </div>
      )}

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
          <SmartSuggestInput
            value={title}
            onChange={setTitle}
            pages={pages}
            enableWikilinks={false}
            enableHashTags={false}
            suggestPagesInPlain
            suggestExistingTagsInPlain
            placeholder={categoryMeta.titlePlaceholder}
            className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="block text-xs font-semibold text-[var(--text-muted)]">
              Categoria / Infobox *
            </label>
            {allowCreateCategory && (
              <button
                type="button"
                onClick={() => setNewCategoryModalOpen(true)}
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-amber-400 hover:underline"
                title="Criar nova categoria"
              >
                <Plus className="h-3 w-3" />
                Nova
              </button>
            )}
          </div>
          <select
            value={
              category === ""
                ? ""
                : categories.some((c) => c.id === category)
                  ? category
                  : UNCATEGORIZED_ID
            }
            onChange={(e) => {
              setCategory(e.target.value);
              if (error && e.target.value) setError(null);
            }}
            className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor:
                !category && error ? "rgb(244 63 94)" : "var(--border-subtle)",
            }}
          >
            <option value="">Selecione uma categoria...</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
            <option value={UNCATEGORIZED_ID}>
              {UNCATEGORIZED_CATEGORY.label}
            </option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
            Pasta
          </label>
          <SmartSuggestInput
            value={folderPath}
            onChange={setFolderPath}
            pages={pages}
            enableWikilinks={false}
            enableHashTags={false}
            plainSuggestions={folderSuggestOptions}
            placeholder="/Pasta/Subpasta"
            className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          />
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
            Resumo Curto (aceita [[links]])
          </label>
          <SmartSuggestInput
            value={summary}
            onChange={setSummary}
            pages={pages}
            enableWikilinks
            enableHashTags
            placeholder="Resumo curto da página"
            className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          />
        </div>

        <div className="relative">
          <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
            Tags (separadas por vírgula)
          </label>
          <input
            ref={tagsInputRef}
            value={tagsRaw}
            onFocus={(e) => {
              setTagsFocused(true);
              setTagsCursor(e.target.selectionStart ?? e.target.value.length);
            }}
            onBlur={() => {
              setTagsFocused(false);
              setTagsActiveIndex(-1);
            }}
            onClick={(e) =>
              setTagsCursor(e.currentTarget.selectionStart ?? e.currentTarget.value.length)
            }
            onKeyUp={(e) =>
              setTagsCursor(e.currentTarget.selectionStart ?? e.currentTarget.value.length)
            }
            onKeyDown={handleTagsInputKeyDown}
            onChange={(e) => {
              setTagsRaw(e.target.value);
              setTagsCursor(e.target.selectionStart ?? e.target.value.length);
              setTagsActiveIndex(-1);
              setTagsFocused(true);
            }}
            placeholder="Tags separadas por vírgula"
            className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          />
          {tagsFocused && tagFieldSuggestions.length > 0 && (
            <TagSuggestionPopover
              suggestions={tagFieldSuggestions}
              activeIndex={tagsActiveIndex}
              onSelect={applyTagFieldSuggestion}
              onHoverIndex={setTagsActiveIndex}
              className="absolute left-0 top-full mt-1"
            />
          )}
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
              <button
                type="button"
                onClick={() => setTableModalOpen(true)}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs hover:bg-[var(--bg-hover)]"
                title="Construtor visual de tabela"
              >
                <Table2 className="h-3.5 w-3.5 text-emerald-400" />
                Tabela
              </button>
              <button
                type="button"
                onClick={() => {
                  setInlineImgUrl("");
                  setInlineImgCaption("");
                  setInlineImgAlign("center");
                  setInlineImgWidth("");
                  setImageModalOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs hover:bg-[var(--bg-hover)]"
                title="Inserir imagem ou GIF no texto"
              >
                <ImagePlus className="h-3.5 w-3.5 text-purple-400" />
                Imagem
              </button>
              <button
                type="button"
                onClick={() => setRichModalKind("gallery")}
                className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-400 hover:bg-amber-500/20"
                title="Inserir galeria, abas, gráficos, statblock, timeline, sub-mapa... (ou digite / no texto)"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                + Inserir
              </button>
              {uploadingInlineImage && (
                <span className="px-2 text-[11px] text-amber-400">
                  Enviando imagem...
                </span>
              )}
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
              <div className="relative flex min-w-0 flex-col border-r" style={{ borderColor: "var(--border-subtle)" }}>
                <textarea
                  ref={textareaRef}
                  value={contentMd}
                  onChange={handleTextareaChange}
                  onKeyDown={handleTextareaKeyDown}
                  onPaste={handleTextareaPaste}
                  onDrop={handleTextareaDrop}
                  placeholder="Digite em Markdown... Use / para blocos (tabela, galeria, gráfico, abas), [[ para links, # para tags ou Ctrl+V para colar imagens."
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
                          {getCategory(match.category).label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {!wikiTrigger && inlineTagTrigger && inlineTagSuggestions.length > 0 && (
                  <TagSuggestionPopover
                    suggestions={inlineTagSuggestions}
                    activeIndex={inlineTagActiveIndex}
                    onSelect={insertInlineTagFromAutocomplete}
                    onHoverIndex={setInlineTagActiveIndex}
                    title="Sugestões de #tag"
                    className="absolute bottom-3 left-3"
                  />
                )}

                {!wikiTrigger &&
                  !inlineTagTrigger &&
                  slashTrigger &&
                  slashMatches.length > 0 && (
                    <div
                      className="absolute bottom-3 left-3 z-30 w-80 max-w-[calc(100%-1.5rem)] overflow-hidden rounded-xl border shadow-2xl"
                      style={{
                        backgroundColor: "var(--bg-elevated)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <div
                        className="flex items-center justify-between border-b px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <span>Inserir Bloco (/)</span>
                        <span className="font-normal normal-case">
                          ↑↓ Enter · Esc
                        </span>
                      </div>
                      <div className="max-h-56 overflow-y-auto p-1">
                        {slashMatches.map((cmd, idx) => (
                          <button
                            key={cmd.id}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              executeSlashCommand(cmd);
                            }}
                            onMouseEnter={() => setSlashActiveIndex(idx)}
                            className={`flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left transition ${
                              idx === slashActiveIndex
                                ? "bg-[var(--accent-soft)] text-amber-400"
                                : "hover:bg-[var(--bg-hover)]"
                            }`}
                          >
                            <span className="text-xs font-semibold">
                              {cmd.label}
                            </span>
                            <span className="text-[10px] text-[var(--text-muted)]">
                              {cmd.description}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            )}

            {viewMode !== "edit" && (
              <div className="max-h-[560px] min-w-0 overflow-x-hidden overflow-y-auto break-words p-5">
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
            <h2 className="font-display mb-1 text-base font-bold">
              Infobox ({category ? categoryMeta.label : "Selecione uma categoria"})
            </h2>
            <p className="mb-3 text-[11px] text-[var(--text-muted)]">
              {category ? (
                <>
                  Use <code className="text-amber-400">[[página]]</code> para citar links clicáveis.
                </>
              ) : (
                "Escolha uma categoria acima para exibir os campos da Infobox."
              )}
            </p>
            <div className="space-y-3">
              {categoryMeta.fields.map((field) => {
                const isRelational = relationalInfoboxKeys.has(field.key);
                return (
                  <div key={field.key}>
                    <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                      {field.label}
                    </label>
                    <SmartSuggestInput
                      value={String(infoboxData[field.key] ?? "")}
                      onChange={(nextVal) =>
                        setInfoboxData((prev) => ({
                          ...prev,
                          [field.key]: nextVal,
                        }))
                      }
                      pages={pages}
                      enableWikilinks
                      enableHashTags
                      commaSeparated
                      plainSuggestions={infoboxFieldValueOptions.get(field.key) ?? []}
                      suggestExistingTagsInPlain
                      suggestPagesInPlain={isRelational}
                      insertPlainPagesAsWikilink={isRelational}
                      placeholder={field.placeholder}
                      className="w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-amber-500"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-subtle)",
                      }}
                    />
                  </div>
                );
              })}

              <div className="border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
                    Abas de Imagem Extras (Infobox)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setGalleryImages((prev) => [
                        ...prev,
                        { label: `Forma ${prev.length + 2}`, url: "" },
                      ])
                    }
                    className="inline-flex items-center gap-1 text-xs text-amber-400 hover:underline"
                  >
                    <Plus className="h-3 w-3" />
                    Aba de Imagem
                  </button>
                </div>

                {galleryImages.length > 0 && (
                  <div className="space-y-2">
                    {galleryImages.map((img, idx) => (
                      <div key={idx} className="flex gap-1.5">
                        <input
                          value={img.label}
                          onChange={(e) =>
                            setGalleryImages((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, label: e.target.value } : item
                              )
                            )
                          }
                          placeholder="Rótulo"
                          className="w-1/3 rounded border px-2 py-1 text-xs outline-none"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            borderColor: "var(--border-subtle)",
                          }}
                        />
                        <input
                          value={img.url}
                          onChange={(e) =>
                            setGalleryImages((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, url: e.target.value } : item
                              )
                            )
                          }
                          placeholder="URL da imagem/GIF"
                          className="w-2/3 rounded border px-2 py-1 text-xs outline-none"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            borderColor: "var(--border-subtle)",
                          }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setGalleryImages((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="rounded p-1 text-[var(--text-muted)] hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
                    Campos Extras
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setCustomFields((prev) => [
                          ...prev,
                          { label: "Nova Seção", value: "__section__" },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:underline"
                      title="Adicionar cabeçalho de seção recolhível"
                    >
                      <Plus className="h-3 w-3" />
                      Seção
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomFields((prev) => [
                          ...prev,
                          { label: "Poder", value: "[bar:80/100|amber]" },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:underline"
                      title="Adicionar campo com barra/medidor"
                    >
                      <Plus className="h-3 w-3" />
                      Barra
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomFields((prev) => [...prev, { label: "", value: "" }])
                      }
                      className="inline-flex items-center gap-1 text-xs text-amber-400 hover:underline"
                    >
                      <Plus className="h-3 w-3" />
                      Campo
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {customFields.map((cf, idx) =>
                    cf.value === "__section__" ? (
                      <div
                        key={idx}
                        className="flex items-center gap-1.5 rounded border border-sky-500/30 bg-sky-500/10 px-2 py-1"
                      >
                        <span className="text-[10px] font-bold uppercase text-sky-400">
                          Seção:
                        </span>
                        <input
                          value={cf.label}
                          onChange={(e) =>
                            setCustomFields((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, label: e.target.value } : item
                              )
                            )
                          }
                          placeholder="Nome da seção"
                          className="min-w-0 flex-1 bg-transparent text-xs font-semibold outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setCustomFields((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="rounded p-1 text-[var(--text-muted)] hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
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
                      <div className="w-1/2">
                        <SmartSuggestInput
                          value={cf.value}
                          onChange={(nextVal) =>
                            setCustomFields((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, value: nextVal } : item
                              )
                            )
                          }
                          pages={pages}
                          enableWikilinks
                          enableHashTags
                          commaSeparated
                          suggestExistingTagsInPlain
                          suggestPagesInPlain
                          insertPlainPagesAsWikilink
                          placeholder="Valor (aceita [[links]])"
                          className="w-full rounded border px-2 py-1 text-xs outline-none focus:border-amber-500"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            borderColor: "var(--border-subtle)",
                          }}
                        />
                      </div>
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
                    )
                  )}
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
            <SmartSuggestInput
              value={changeNote}
              onChange={setChangeNote}
              pages={pages}
              enableWikilinks
              enableHashTags
              placeholder="Descreva brevemente a alteração"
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

    <CategoryFormModal
      open={newCategoryModalOpen}
      editingCategory={null}
      onClose={() => setNewCategoryModalOpen(false)}
      onSave={async (input) => {
        const created = await createCategory(input);
        setCategory(created.id);
      }}
    />

    {tableModalOpen && (
      <TableBuilderModal
        open={tableModalOpen}
        onClose={() => setTableModalOpen(false)}
        onInsert={(md) => insertSnippetAtCursor(md)}
      />
    )}

    {richModalKind !== null && (
      <RichBlockBuilderModal
        open={richModalKind !== null}
        initialKind={richModalKind}
        pages={pages}
        onClose={() => setRichModalKind(null)}
        onInsert={(md) => insertSnippetAtCursor(md)}
      />
    )}

    {imageModalOpen && (
      <div
        className="fixed inset-0 z-[1260] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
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
            <h3 className="font-display text-base font-bold">
              Inserir Imagem / GIF no Texto
            </h3>
            <button
              type="button"
              onClick={() => setImageModalOpen(false)}
              className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-300">
            <strong>Economize espaço:</strong> prefira colar URL externa (0 bytes no banco). Uploads locais são convertidos em WebP compacto (GIFs até 500 KB).
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex gap-2">
              <input
                autoFocus
                value={inlineImgUrl}
                onChange={(e) => setInlineImgUrl(e.target.value)}
                placeholder="https://... (URL da imagem/GIF)"
                className="flex-1 rounded-lg border px-3 py-2 outline-none focus:border-amber-500"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
              <label
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-3 py-2 hover:bg-[var(--bg-hover)]"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <ImagePlus className="h-3.5 w-3.5 text-amber-500" />
                <span>{uploadingInlineImage ? "..." : "Upload"}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleInlineImageFile(f);
                  }}
                />
              </label>
            </div>

            <input
              value={inlineImgCaption}
              onChange={(e) => setInlineImgCaption(e.target.value)}
              placeholder="Legenda opcional abaixo da imagem"
              className="w-full rounded-lg border px-3 py-2 outline-none focus:border-amber-500"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            />

            <div className="grid grid-cols-2 gap-2">
              <select
                value={inlineImgAlign}
                onChange={(e) =>
                  setInlineImgAlign(e.target.value as "center" | "right" | "left")
                }
                className="rounded-lg border px-2.5 py-2"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <option value="center">Centralizada</option>
                <option value="right">À direita (texto ao redor)</option>
                <option value="left">À esquerda (texto ao redor)</option>
              </select>
              <input
                type="number"
                value={inlineImgWidth}
                onChange={(e) => setInlineImgWidth(e.target.value)}
                placeholder="Largura px (ex: 260)"
                className="rounded-lg border px-2.5 py-2 outline-none"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setImageModalOpen(false)}
              className="rounded-lg border px-3 py-1.5 text-xs hover:bg-[var(--bg-hover)]"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={!inlineImgUrl.trim() || uploadingInlineImage}
              onClick={() => {
                const metaParts = [inlineImgCaption.trim() || "Imagem"];
                if (inlineImgAlign !== "center") metaParts.push(inlineImgAlign);
                if (inlineImgWidth.trim()) metaParts.push(inlineImgWidth.trim());
                insertSnippetAtCursor(
                  `\n![${metaParts.join("|")}](${inlineImgUrl.trim()})\n`
                );
                setImageModalOpen(false);
              }}
              className="rounded-lg bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
            >
              Inserir Imagem
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
