"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Compass,
  FilePlus2,
  Folder,
  FolderPlus,
  FolderTree,
  Hash,
  Home,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Sun,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { PAGE_CATEGORIES } from "@/lib/data/infobox-templates";
import type { PageCategory, WikiPage } from "@/lib/data/types";
import { canAccessWiki, isStaff } from "@/lib/permissions";
import {
  canDropFolderInto,
  computeMovedFolderPath,
  remapPageFolderPath,
} from "@/lib/folders/folder-tree";
import { normalizeFolderPath } from "@/lib/markdown/wikilinks";

const CUSTOM_FOLDERS_STORAGE_KEY = "wiki_rpg_custom_folders_v1";
const COLLAPSED_FOLDERS_STORAGE_KEY = "wiki_rpg_collapsed_folders_v1";

function loadCollapsedFolders(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(COLLAPSED_FOLDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      .map((x) => normalizeFolderPath(x))
      .filter((x) => x !== "/");
  } catch {
    return [];
  }
}

function saveCollapsedFolders(folders: string[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      COLLAPSED_FOLDERS_STORAGE_KEY,
      JSON.stringify(Array.from(new Set(folders)))
    );
  } catch {
    // Ignore storage quota errors
  }
}

function loadCustomFolders(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_FOLDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      .map((x) => normalizeFolderPath(x))
      .filter((x) => x !== "/");
  } catch {
    return [];
  }
}

function saveCustomFolders(folders: string[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      CUSTOM_FOLDERS_STORAGE_KEY,
      JSON.stringify(Array.from(new Set(folders)))
    );
  } catch {
    // Ignore storage quota errors
  }
}

type ExplorerTab = "folders" | "categories" | "tags";

type DragItem =
  | { type: "page"; id: string; folderPath: string }
  | { type: "folder"; path: string };

function isValidDrop(dragItem: DragItem | null, targetFolderPath: string): boolean {
  if (!dragItem) return false;
  if (dragItem.type === "page") {
    return (
      normalizeFolderPath(dragItem.folderPath) !==
      normalizeFolderPath(targetFolderPath)
    );
  }
  return canDropFolderInto(dragItem.path, targetFolderPath);
}

interface FolderNode {
  name: string;
  path: string;
  children: Map<string, FolderNode>;
  pages: WikiPage[];
}

function buildFolderTree(
  pages: WikiPage[],
  customFolders: string[] = []
): FolderNode {
  const root: FolderNode = {
    name: "Raiz",
    path: "/",
    children: new Map(),
    pages: [],
  };

  const ensureFolderPath = (folderPath: string): FolderNode => {
    const parts = folderPath.split("/").filter(Boolean);
    let current = root;
    let accum = "";
    for (const part of parts) {
      accum += `/${part}`;
      if (!current.children.has(part)) {
        current.children.set(part, {
          name: part,
          path: accum,
          children: new Map(),
          pages: [],
        });
      }
      current = current.children.get(part)!;
    }
    return current;
  };

  for (const folderPath of customFolders) {
    ensureFolderPath(folderPath);
  }

  for (const page of [...pages].sort((a, b) => a.title.localeCompare(b.title))) {
    const targetNode = ensureFolderPath(page.folder_path);
    targetNode.pages.push(page);
  }

  return root;
}

function FolderTreeBranch({
  node,
  activeSlug,
  depth = 0,
  collapsedFolders,
  onToggleFolder,
  dragItem,
  dropTargetPath,
  onStartDrag,
  onEndDrag,
  onHoverTarget,
  onDropTarget,
}: {
  node: FolderNode;
  activeSlug?: string;
  depth?: number;
  collapsedFolders: Set<string>;
  onToggleFolder: (path: string) => void;
  dragItem: DragItem | null;
  dropTargetPath: string | null;
  onStartDrag: (item: DragItem) => void;
  onEndDrag: () => void;
  onHoverTarget: (path: string | null) => void;
  onDropTarget: (targetFolderPath: string) => void;
}) {
  const expanded = depth === 0 || !collapsedFolders.has(node.path);
  const subFolders = Array.from(node.children.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  const isFolderDragged =
    dragItem?.type === "folder" && dragItem.path === node.path;
  const isFolderDropTarget = dropTargetPath === node.path;
  const canDropHere = isValidDrop(dragItem, node.path);

  return (
    <div className="space-y-0.5">
      {depth > 0 && (
        <button
          type="button"
          draggable
          onDragStart={(e) => {
            e.stopPropagation();
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", `folder:${node.path}`);
            onStartDrag({ type: "folder", path: node.path });
          }}
          onDragEnd={() => onEndDrag()}
          onDragOver={(e) => {
            if (!canDropHere) return;
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = "move";
            if (dropTargetPath !== node.path) onHoverTarget(node.path);
          }}
          onDragLeave={(e) => {
            e.stopPropagation();
            if (dropTargetPath === node.path) onHoverTarget(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (canDropHere) onDropTarget(node.path);
          }}
          onClick={() => onToggleFolder(node.path)}
          className={`flex w-full cursor-grab items-center gap-1.5 rounded-md px-2 py-1 text-left text-xs font-medium transition active:cursor-grabbing ${
            isFolderDropTarget
              ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/70"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          } ${isFolderDragged ? "opacity-45" : ""}`}
          style={{ paddingLeft: `${depth * 10 + 6}px` }}
          title="Arraste para mover esta pasta ou solte itens aqui"
        >
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
          )}
          <Folder className="h-3.5 w-3.5 shrink-0 text-amber-500/80" />
          <span className="truncate">{node.name}</span>
        </button>
      )}

      {(depth === 0 || expanded) && (
        <>
          {subFolders.map((child) => (
            <FolderTreeBranch
              key={child.path}
              node={child}
              activeSlug={activeSlug}
              depth={depth + 1}
              collapsedFolders={collapsedFolders}
              onToggleFolder={onToggleFolder}
              dragItem={dragItem}
              dropTargetPath={dropTargetPath}
              onStartDrag={onStartDrag}
              onEndDrag={onEndDrag}
              onHoverTarget={onHoverTarget}
              onDropTarget={onDropTarget}
            />
          ))}

          {node.pages.map((page) => {
            const isActive = activeSlug === page.slug;
            const isPageDragged =
              dragItem?.type === "page" && dragItem.id === page.id;
            return (
              <Link
                key={page.id}
                href={`/wiki/${page.slug}`}
                draggable
                onDragStart={(e) => {
                  e.stopPropagation();
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", `page:${page.id}`);
                  onStartDrag({
                    type: "page",
                    id: page.id,
                    folderPath: page.folder_path,
                  });
                }}
                onDragEnd={() => onEndDrag()}
                onDragOver={(e) => {
                  if (!canDropHere) return;
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = "move";
                  if (dropTargetPath !== node.path) onHoverTarget(node.path);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (canDropHere) onDropTarget(node.path);
                }}
                className={`flex cursor-grab items-center justify-between gap-2 rounded-md px-2 py-1 text-xs transition active:cursor-grabbing ${
                  isActive
                    ? "bg-[var(--accent-soft)] font-semibold text-amber-500"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                } ${isPageDragged ? "opacity-45" : ""}`}
                style={{ paddingLeft: `${(depth + 1) * 10 + 8}px` }}
                title="Arraste para mover esta página para outra pasta"
              >
                <span className="truncate">{page.title}</span>
                {page.is_spoiler && (
                  <ShieldAlert className="h-3 w-3 shrink-0 text-rose-400" />
                )}
              </Link>
            );
          })}
        </>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    mode,
    loading,
    theme,
    setTheme,
    settings,
    currentUser,
    profiles,
    pages,
    switchDemoUser,
    resetDemo,
    signOut,
    movePageToFolder,
    moveFolder,
  } = useWiki();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [explorerTab, setExplorerTab] = useState<ExplorerTab>("folders");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [initialSearchQuery, setInitialSearchQuery] = useState("");
  const [dragItem, setDragItem] = useState<DragItem | null>(null);
  const [dropTargetPath, setDropTargetPath] = useState<string | null>(null);
  const [movingTree, setMovingTree] = useState(false);
  const [customFolders, setCustomFolders] = useState<string[]>([]);
  const [collapsedFoldersList, setCollapsedFoldersList] = useState<string[]>([]);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");

  useEffect(() => {
    setCustomFolders(loadCustomFolders());
    setCollapsedFoldersList(loadCollapsedFolders());
  }, []);

  const collapsedFoldersSet = useMemo(
    () => new Set(collapsedFoldersList),
    [collapsedFoldersList]
  );

  const handleToggleFolder = (folderPath: string) => {
    setCollapsedFoldersList((prev) => {
      const next = prev.includes(folderPath)
        ? prev.filter((p) => p !== folderPath)
        : [...prev, folderPath];
      saveCollapsedFolders(next);
      return next;
    });
  };

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeFolderPath(newFolderName);
    if (normalized === "/") {
      setCreatingFolder(false);
      setNewFolderName("");
      return;
    }
    setCustomFolders((prev) => {
      if (prev.includes(normalized)) return prev;
      const next = [...prev, normalized];
      saveCustomFolders(next);
      return next;
    });
    setCreatingFolder(false);
    setNewFolderName("");
  };

  const handleDropToFolder = async (targetFolderPath: string) => {
    const currentDrag = dragItem;
    setDragItem(null);
    setDropTargetPath(null);
    if (!currentDrag || !isValidDrop(currentDrag, targetFolderPath)) return;

    setMovingTree(true);
    try {
      if (currentDrag.type === "page") {
        await movePageToFolder(currentDrag.id, targetFolderPath);
      } else {
        const newFolderPath = computeMovedFolderPath(
          currentDrag.path,
          targetFolderPath
        );
        if (newFolderPath) {
          setCustomFolders((prev) => {
            const next = prev.map(
              (f) => remapPageFolderPath(f, currentDrag.path, newFolderPath) ?? f
            );
            saveCustomFolders(next);
            return next;
          });
          setCollapsedFoldersList((prev) => {
            const next = prev.map(
              (f) => remapPageFolderPath(f, currentDrag.path, newFolderPath) ?? f
            );
            saveCollapsedFolders(next);
            return next;
          });
        }
        await moveFolder(currentDrag.path, targetFolderPath);
      }
    } finally {
      setMovingTree(false);
    }
  };

  const isPublicAuthRoute =
    pathname === "/login" ||
    pathname.startsWith("/invite/") ||
    pathname === "/pending";

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setInitialSearchQuery("");
        setSearchOpen((prev) => !prev);
      }
    };
    const onOpenSearch = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail ?? "";
      setInitialSearchQuery(detail);
      setSearchOpen(true);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("wiki:open-search", onOpenSearch);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("wiki:open-search", onOpenSearch);
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const activeSlug = pathname.startsWith("/wiki/")
    ? pathname.split("/")[2]
    : undefined;

  const folderTree = useMemo(
    () => buildFolderTree(pages, customFolders),
    [pages, customFolders]
  );

  const pagesByCategory = useMemo(() => {
    const grouped: Record<PageCategory, WikiPage[]> = {
      location: [],
      character: [],
      item: [],
      faction: [],
      event: [],
      note: [],
      other: [],
    };
    for (const p of pages) {
      grouped[p.category].push(p);
    }
    return grouped;
  }, [pages]);

  const tagsWithCount = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of pages) {
      for (const tag of p.tags) {
        map.set(tag, (map.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [pages]);

  const pendingCount = useMemo(
    () => profiles.filter((p) => p.status === "pending").length,
    [profiles]
  );

  const staff = isStaff(currentUser);
  const hasAccess = canAccessWiki(currentUser);

  // Demo banner component
  const demoBanner =
    mode === "demo" ? (
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-1.5 text-xs"
        style={{
          backgroundColor: "var(--bg-elevated)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex items-center gap-2">
          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-semibold text-amber-400">
            MODO DEMO LOCAL
          </span>
          <span className="hidden text-[var(--text-muted)] sm:inline">
            Sem Supabase configurado — teste permissões, spoilers e mapa direto no navegador.
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-[var(--text-muted)]" htmlFor="demo-persona">
            Atuar como:
          </label>
          <select
            id="demo-persona"
            value={currentUser?.id ?? ""}
            onChange={(e) => switchDemoUser(e.target.value || null)}
            className="rounded border px-2 py-0.5 text-xs outline-none"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.display_name} ({p.role} / {p.status})
              </option>
            ))}
            <option value="">Visitante (deslogado)</option>
          </select>
          <button
            onClick={resetDemo}
            className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs hover:bg-[var(--bg-hover)]"
            style={{ borderColor: "var(--border-subtle)" }}
            title="Restaurar dados iniciais de demonstração"
          >
            <RotateCcw className="h-3 w-3" />
            Resetar Demo
          </button>
        </div>
      </div>
    ) : null;

  // Guard para rotas privadas (sem vazamento de layout nem sidebar)
  if (!isPublicAuthRoute) {
    if (loading) {
      return (
        <div className="flex min-h-screen flex-col">
          {demoBanner}
          <div className="flex flex-1 items-center justify-center p-8 text-sm text-[var(--text-muted)]">
            Carregando grimório da mesa...
          </div>
        </div>
      );
    }

    if (!currentUser) {
      return (
        <div className="flex min-h-screen flex-col">
          {demoBanner}
          <div className="flex flex-1 items-center justify-center p-6">
            <div
              className="w-full max-w-md rounded-2xl border p-6 text-center shadow-xl"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <Shield className="mx-auto mb-3 h-10 w-10 text-amber-500" />
              <h1 className="font-display text-xl font-bold">{settings.world_name}</h1>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                Esta wiki é privada para os membros do grupo. Faça login ou utilize o link de convite enviado pelo Mestre.
              </p>
              <div className="mt-5 flex flex-col gap-2">
                <Link
                  href="/login"
                  className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500"
                >
                  Ir para Login
                </Link>
                {mode === "demo" && (
                  <Link
                    href={`/invite/${settings.invite_token}`}
                    className="rounded-lg border px-4 py-2 text-sm hover:bg-[var(--bg-hover)]"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    Testar fluxo de Link de Convite
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (!hasAccess) {
      return (
        <div className="flex min-h-screen flex-col">
          {demoBanner}
          <div className="flex flex-1 items-center justify-center p-6">
            <div
              className="w-full max-w-md rounded-2xl border p-6 text-center shadow-xl"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-amber-500" />
              <h1 className="font-display text-xl font-bold">
                {currentUser.status === "pending"
                  ? "Aguardando Aprovação"
                  : "Acesso Revogado"}
              </h1>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                {currentUser.status === "pending"
                  ? `Olá, ${currentUser.display_name}. Sua solicitação de entrada está pendente. Assim que um Mestre ou Administrador aprovar sua presença, você terá acesso completo à wiki e ao mapa.`
                  : "Seu acesso a esta wiki foi revogado por um Administrador."}
              </p>
              <div className="mt-5 flex justify-center gap-2">
                <button
                  onClick={() => void signOut()}
                  className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm hover:bg-[var(--bg-hover)]"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <LogOut className="h-4 w-4" />
                  Sair
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }
  }

  if (isPublicAuthRoute) {
    return (
      <div className="flex min-h-screen flex-col">
        {demoBanner}
        <main className="flex-1">{children}</main>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 p-3">
        <Link
          href="/wiki/new"
          className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-500"
        >
          <FilePlus2 className="h-4 w-4" />
          Nova Página
        </Link>
        <button
          type="button"
          onClick={() => {
            setExplorerTab("folders");
            setCreatingFolder((v) => !v);
            setNewFolderName("");
          }}
          className="inline-flex shrink-0 items-center justify-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:border-amber-500/50 hover:bg-[var(--bg-hover)] hover:text-amber-400"
          style={{ borderColor: "var(--border-subtle)" }}
          title="Criar nova pasta"
          aria-label="Criar nova pasta"
        >
          <FolderPlus className="h-4 w-4 text-amber-500" />
        </button>
      </div>

      {/* Abas estilo Obsidian / Fandom */}
      <div
        className="mx-3 grid grid-cols-3 gap-1 rounded-lg border p-1"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <button
          onClick={() => setExplorerTab("folders")}
          className={`flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-medium transition ${
            explorerTab === "folders"
              ? "bg-[var(--bg-surface)] text-amber-500 shadow-sm"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
          title="Árvore de Pastas"
        >
          <FolderTree className="h-3.5 w-3.5" />
          Pastas
        </button>
        <button
          onClick={() => setExplorerTab("categories")}
          className={`flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-medium transition ${
            explorerTab === "categories"
              ? "bg-[var(--bg-surface)] text-amber-500 shadow-sm"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
          title="Categorias estilo Wiki"
        >
          <BookOpen className="h-3.5 w-3.5" />
          Tipos
        </button>
        <button
          onClick={() => setExplorerTab("tags")}
          className={`flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-medium transition ${
            explorerTab === "tags"
              ? "bg-[var(--bg-surface)] text-amber-500 shadow-sm"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
          title="Tags"
        >
          <Tag className="h-3.5 w-3.5" />
          Tags
        </button>
      </div>

      <div
        className="flex-1 overflow-y-auto px-2 py-3"
        onDragOver={(e) => {
          if (explorerTab !== "folders" || !isValidDrop(dragItem, "/")) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          if (dropTargetPath !== "/") setDropTargetPath("/");
        }}
        onDragLeave={() => {
          if (dropTargetPath === "/") setDropTargetPath(null);
        }}
        onDrop={(e) => {
          if (explorerTab !== "folders" || !isValidDrop(dragItem, "/")) return;
          e.preventDefault();
          void handleDropToFolder("/");
        }}
      >
        {explorerTab === "folders" && (
          <div className="space-y-1.5">
            {creatingFolder && (
              <form
                onSubmit={handleCreateFolder}
                className="flex items-center gap-1 rounded-lg border p-1.5"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <FolderPlus className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                <input
                  autoFocus
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setCreatingFolder(false);
                      setNewFolderName("");
                    }
                  }}
                  placeholder="Nome ou /Pasta/Sub"
                  className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-[var(--text-muted)]"
                />
                <button
                  type="submit"
                  className="rounded bg-amber-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-amber-500"
                >
                  Criar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreatingFolder(false);
                    setNewFolderName("");
                  }}
                  className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
                  aria-label="Cancelar nova pasta"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </form>
            )}

            {movingTree && (
              <div className="rounded-md bg-amber-500/10 px-2 py-1 text-center text-[11px] font-medium text-amber-400">
                Movendo...
              </div>
            )}

            {dragItem && isValidDrop(dragItem, "/") && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = "move";
                  if (dropTargetPath !== "/") setDropTargetPath("/");
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  void handleDropToFolder("/");
                }}
                className={`rounded-md border border-dashed px-2.5 py-1.5 text-center text-[11px] font-medium transition ${
                  dropTargetPath === "/"
                    ? "border-amber-500 bg-amber-500/20 text-amber-300"
                    : "border-[var(--border-subtle)] text-[var(--text-muted)]"
                }`}
              >
                Soltar aqui para mover para a Raiz (/)
              </div>
            )}

            <FolderTreeBranch
              node={folderTree}
              activeSlug={activeSlug}
              collapsedFolders={collapsedFoldersSet}
              onToggleFolder={handleToggleFolder}
              dragItem={dragItem}
              dropTargetPath={dropTargetPath}
              onStartDrag={setDragItem}
              onEndDrag={() => {
                setDragItem(null);
                setDropTargetPath(null);
              }}
              onHoverTarget={setDropTargetPath}
              onDropTarget={(target) => {
                void handleDropToFolder(target);
              }}
            />
          </div>
        )}

        {explorerTab === "categories" && (
          <div className="space-y-3">
            {(Object.keys(PAGE_CATEGORIES) as PageCategory[]).map((catId) => {
              const meta = PAGE_CATEGORIES[catId];
              const list = pagesByCategory[catId];
              if (list.length === 0) return null;
              return (
                <div key={catId}>
                  <div className="mb-1 flex items-center justify-between px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <span>{meta.pluralLabel}</span>
                    <span>{list.length}</span>
                  </div>
                  <div className="space-y-0.5">
                    {list.map((p) => (
                      <Link
                        key={p.id}
                        href={`/wiki/${p.slug}`}
                        className={`flex items-center justify-between rounded-md px-2.5 py-1 text-xs transition ${
                          activeSlug === p.slug
                            ? "bg-[var(--accent-soft)] font-semibold text-amber-500"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                        }`}
                      >
                        <span className="truncate">{p.title}</span>
                        {p.is_spoiler && (
                          <ShieldAlert className="h-3 w-3 shrink-0 text-rose-400" />
                        )}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {explorerTab === "tags" && (
          <div className="space-y-2 px-1">
            <div className="flex flex-wrap gap-1.5">
              {tagsWithCount.map(([tag, count]) => (
                <button
                  key={tag}
                  onClick={() =>
                    setSelectedTag((prev) => (prev === tag ? null : tag))
                  }
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition ${
                    selectedTag === tag
                      ? "border-amber-500 bg-amber-500/20 text-amber-400"
                      : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <Hash className="h-2.5 w-2.5" />
                  {tag}
                  <span className="text-[10px] opacity-70">({count})</span>
                </button>
              ))}
            </div>

            {selectedTag && (
              <div className="mt-2 space-y-1 border-t pt-2" style={{ borderColor: "var(--border-subtle)" }}>
                <div className="px-1 text-[11px] font-semibold text-amber-500">
                  Páginas com #{selectedTag}
                </div>
                {pages
                  .filter((p) => p.tags.includes(selectedTag))
                  .map((p) => (
                    <Link
                      key={p.id}
                      href={`/wiki/${p.slug}`}
                      className="block truncate rounded-md px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                    >
                      {p.title}
                    </Link>
                  ))}
              </div>
            )}
          </div>
        )}
      </div>

      {staff && (
        <div
          className="border-t p-2.5 text-xs"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <Link
            href="/admin?tab=trash"
            className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Lixeira e Auditoria
          </Link>
        </div>
      )}

      {currentUser && (
        <div
          className="flex items-center justify-between gap-2 border-t p-3 text-xs sm:hidden"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="min-w-0">
            <div className="truncate font-semibold">{currentUser.display_name}</div>
            <div className="text-[10px] uppercase tracking-wider text-amber-500">
              {currentUser.role}
            </div>
          </div>
          <button
            onClick={async () => {
              await signOut();
              router.push("/login");
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 py-1.5 text-rose-400 hover:bg-rose-500/10"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sair
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col">
      {demoBanner}

      {/* Topbar */}
      <header
        className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b px-3 lg:px-5"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] lg:hidden"
            aria-label="Abrir menu lateral"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <button
            onClick={() => setSidebarOpen((v) => !v)}
            className="hidden rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] lg:inline-flex"
            title={sidebarOpen ? "Recolher explorador" : "Expandir explorador"}
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" />
            )}
          </button>

          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500 ring-1 ring-amber-500/30">
              <Compass className="h-4 w-4" />
            </div>
            <span className="font-display max-w-[180px] truncate text-base font-bold sm:max-w-xs">
              {settings.world_name}
            </span>
          </Link>
        </div>

        {/* Busca Global Ctrl+K */}
        <button
          onClick={() => setSearchOpen(true)}
          className="hidden max-w-md flex-1 items-center justify-between rounded-lg border px-3 py-1.5 text-xs text-[var(--text-muted)] transition hover:border-amber-500/50 md:flex"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5" />
            Buscar cidades, NPCs, #tags ou locais...
          </span>
          <kbd className="rounded border px-1.5 py-0.5 text-[10px]" style={{ borderColor: "var(--border-subtle)" }}>
            Ctrl K
          </kbd>
        </button>

        {/* Navegação principal */}
        <nav className="flex items-center gap-1 sm:gap-1.5">
          <button
            onClick={() => setSearchOpen(true)}
            className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] md:hidden"
            aria-label="Buscar"
          >
            <Search className="h-4 w-4" />
          </button>

          <Link
            href="/"
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              pathname === "/"
                ? "bg-[var(--accent-soft)] text-amber-500"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            <Home className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Wiki</span>
          </Link>

          <Link
            href="/map"
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              pathname.startsWith("/map")
                ? "bg-[var(--accent-soft)] text-amber-500"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Mapa</span>
          </Link>

          <Link
            href="/graph"
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              pathname.startsWith("/graph")
                ? "bg-[var(--accent-soft)] text-amber-500"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            }`}
          >
            <Network className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Grafo</span>
          </Link>

          {staff && (
            <>
              <Link
                href="/import"
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  pathname.startsWith("/import")
                    ? "bg-[var(--accent-soft)] text-amber-500"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Obsidian</span>
              </Link>

              <Link
                href="/admin"
                className={`relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  pathname.startsWith("/admin")
                    ? "bg-[var(--accent-soft)] text-amber-500"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                <Settings className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Admin</span>
                {pendingCount > 0 && (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-black">
                    {pendingCount}
                  </span>
                )}
              </Link>
            </>
          )}

          <button
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            title={theme === "dark" ? "Mudar para modo claro" : "Mudar para modo escuro"}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          {currentUser && (
            <div className="hidden items-center gap-2 border-l pl-2 sm:flex" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="text-right leading-tight">
                <div className="max-w-[120px] truncate text-xs font-medium">
                  {currentUser.display_name}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-amber-500">
                  {currentUser.role}
                </div>
              </div>
              <button
                onClick={async () => {
                  await signOut();
                  router.push("/login");
                }}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-rose-400"
                title="Sair"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </nav>
      </header>

      {/* Corpo com Sidebar */}
      <div className="relative flex flex-1">
        {/* Desktop Sidebar */}
        {sidebarOpen && (
          <aside
            className="hidden w-64 shrink-0 border-r lg:block"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="sticky top-14 h-[calc(100vh-3.5rem)]">
              {sidebarContent}
            </div>
          </aside>
        )}

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/60"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside
              className="relative z-50 w-72 border-r"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              {sidebarContent}
            </aside>
          </div>
        )}

        <main className="min-w-0 flex-1">{children}</main>
      </div>

      <CommandPalette
        open={searchOpen}
        initialQuery={initialSearchQuery}
        onClose={() => {
          setSearchOpen(false);
          setInitialSearchQuery("");
        }}
      />
    </div>
  );
}
