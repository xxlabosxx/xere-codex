"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Compass,
  Edit3,
  FilePlus2,
  Folder,
  FolderPlus,
  FolderTree,
  Gamepad2,
  Hash,
  Home,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Sun,
  Tag,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { AvatarWithFrame } from "@/components/profile/AvatarWithFrame";
import { useWiki } from "@/components/providers/WikiProvider";
import { CommandPalette } from "@/components/layout/CommandPalette";
import {
  UNCATEGORIZED_CATEGORY,
  UNCATEGORIZED_ID,
} from "@/lib/data/infobox-templates";
import type { WikiCategory, WikiPage } from "@/lib/data/types";
import {
  canAccessWiki,
  canDeleteCategory,
  canDeleteEntity,
  canManageCategories,
  isStaff,
} from "@/lib/permissions";
import {
  CategoryDeleteModal,
  CategoryFormModal,
} from "@/components/wiki/CategoryManagerModal";
import {
  canDropFolderInto,
  computeMovedFolderPath,
  filterFolderTree,
  isPathInsideFolder,
  remapPageFolderPath,
  type FolderTreeNode,
} from "@/lib/folders/folder-tree";
import { normalizeFolderPath } from "@/lib/markdown/wikilinks";
import {
  collectExistingTags,
  normalizeIdentityText,
  normalizeTagSearch,
} from "@/lib/tags/tag-autocomplete";

const CUSTOM_FOLDERS_STORAGE_KEY = "wiki_rpg_custom_folders_v1";
const COLLAPSED_FOLDERS_STORAGE_KEY = "wiki_rpg_collapsed_folders_v1";
const SELECTED_FOLDER_STORAGE_KEY = "wiki_rpg_selected_folder_v1";

function loadSelectedFolder(): string | null {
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

function saveSelectedFolder(folderPath: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (!folderPath || folderPath === "/") {
      window.localStorage.removeItem(SELECTED_FOLDER_STORAGE_KEY);
    } else {
      window.localStorage.setItem(
        SELECTED_FOLDER_STORAGE_KEY,
        normalizeFolderPath(folderPath)
      );
    }
  } catch {
    // Ignore storage errors
  }
}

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

type FolderNode = FolderTreeNode<WikiPage>;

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

function folderExistsInTree(root: FolderNode, targetPath: string | null): boolean {
  if (!targetPath || targetPath === "/") return false;
  const parts = targetPath.split("/").filter(Boolean);
  let current = root;
  for (const part of parts) {
    const next = current.children.get(part);
    if (!next) return false;
    current = next;
  }
  return true;
}

type PendingTreeDelete =
  | { type: "folder"; path: string; name: string; pagesCount: number }
  | { type: "page"; page: WikiPage };

function FolderTreeBranch({
  node,
  activeSlug,
  depth = 0,
  canDeletePages,
  selectedFolderPath,
  onSelectFolder,
  onRequestDeleteFolder,
  onRequestDeletePage,
  creatingFolder,
  newFolderName,
  onChangeNewFolderName,
  onSubmitCreateFolder,
  onCancelCreateFolder,
  collapsedFolders,
  forceExpand = false,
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
  canDeletePages: boolean;
  selectedFolderPath: string | null;
  onSelectFolder: (path: string | null) => void;
  onRequestDeleteFolder: (folderPath: string, folderName: string) => void;
  onRequestDeletePage: (page: WikiPage) => void;
  creatingFolder: boolean;
  newFolderName: string;
  onChangeNewFolderName: (val: string) => void;
  onSubmitCreateFolder: (e: React.FormEvent) => void;
  onCancelCreateFolder: () => void;
  collapsedFolders: Set<string>;
  forceExpand?: boolean;
  onToggleFolder: (path: string) => void;
  dragItem: DragItem | null;
  dropTargetPath: string | null;
  onStartDrag: (item: DragItem) => void;
  onEndDrag: () => void;
  onHoverTarget: (path: string | null) => void;
  onDropTarget: (targetFolderPath: string) => void;
}) {
  const expanded = depth === 0 || forceExpand || !collapsedFolders.has(node.path);
  const subFolders = Array.from(node.children.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  const isFolderSelected = depth > 0 && selectedFolderPath === node.path;
  const isFolderDragged =
    dragItem?.type === "folder" && dragItem.path === node.path;
  const isFolderDropTarget = dropTargetPath === node.path;
  const canDropHere = isValidDrop(dragItem, node.path);
  const showInlineCreatorHere =
    creatingFolder && depth > 0 && selectedFolderPath === node.path;

  return (
    <div className="space-y-0.5">
      {depth > 0 && (
        <div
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
          onClick={(e) => {
            e.stopPropagation();
            if (isFolderSelected) {
              onToggleFolder(node.path);
            } else {
              onSelectFolder(node.path);
              if (!expanded) {
                onToggleFolder(node.path);
              }
            }
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              if (isFolderSelected) {
                onToggleFolder(node.path);
              } else {
                onSelectFolder(node.path);
                if (!expanded) onToggleFolder(node.path);
              }
            }
          }}
          className={`group/folder flex w-full cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-left text-xs transition active:cursor-grabbing ${
            isFolderDropTarget
              ? "bg-amber-500/25 font-semibold text-amber-300 ring-1 ring-amber-500/70"
              : isFolderSelected
              ? "bg-[var(--accent-soft)] font-semibold text-amber-500 ring-1 ring-amber-500/30"
              : "font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
          } ${isFolderDragged ? "opacity-45" : ""}`}
          style={{ paddingLeft: `${depth * 10 + 6}px` }}
          title="Clique para marcar este diretório (ou arraste para mover)"
        >
          <span
            onClick={(e) => {
              e.stopPropagation();
              onToggleFolder(node.path);
            }}
            className="inline-flex shrink-0 items-center justify-center rounded p-0.5 hover:bg-black/15"
            title={expanded ? "Recolher pasta" : "Expandir pasta"}
          >
            {expanded ? (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
            )}
          </span>
          <Folder
            className={`h-3.5 w-3.5 shrink-0 ${
              isFolderSelected ? "text-amber-400" : "text-amber-500/80"
            }`}
          />
          <span className="min-w-0 flex-1 truncate">{node.name}</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRequestDeleteFolder(node.path, node.name);
            }}
            className="shrink-0 rounded p-0.5 text-[var(--text-muted)] opacity-100 transition hover:bg-rose-500/15 hover:text-rose-400 sm:opacity-0 sm:group-hover/folder:opacity-100"
            title={`Excluir diretório "${node.name}" (páginas vão para a raiz)`}
            aria-label={`Excluir diretório ${node.name}`}
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      )}

      {(depth === 0 || expanded) && (
        <>
          {showInlineCreatorHere && (
            <form
              onSubmit={onSubmitCreateFolder}
              onClick={(e) => e.stopPropagation()}
              className="my-1 flex items-center gap-1 rounded-lg border border-amber-500/40 p-1.5"
              style={{
                marginLeft: `${(depth + 1) * 10 + 4}px`,
                backgroundColor: "var(--bg-canvas)",
              }}
            >
              <FolderPlus className="h-3.5 w-3.5 shrink-0 text-amber-500" />
              <input
                autoFocus
                value={newFolderName}
                onChange={(e) => onChangeNewFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    onCancelCreateFolder();
                  }
                }}
                placeholder="Nova subpasta..."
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
                onClick={onCancelCreateFolder}
                className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
                aria-label="Cancelar nova subpasta"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </form>
          )}

          {subFolders.map((child) => (
            <FolderTreeBranch
              key={child.path}
              node={child}
              activeSlug={activeSlug}
              depth={depth + 1}
              canDeletePages={canDeletePages}
              selectedFolderPath={selectedFolderPath}
              onSelectFolder={onSelectFolder}
              onRequestDeleteFolder={onRequestDeleteFolder}
              onRequestDeletePage={onRequestDeletePage}
              creatingFolder={creatingFolder}
              newFolderName={newFolderName}
              onChangeNewFolderName={onChangeNewFolderName}
              onSubmitCreateFolder={onSubmitCreateFolder}
              onCancelCreateFolder={onCancelCreateFolder}
              collapsedFolders={collapsedFolders}
              forceExpand={forceExpand}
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
              <div
                key={page.id}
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
                className={`group/page flex cursor-grab items-center gap-1 rounded-md pr-1.5 text-xs transition active:cursor-grabbing ${
                  isActive
                    ? "bg-[var(--accent-soft)] font-semibold text-amber-500"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                } ${isPageDragged ? "opacity-45" : ""}`}
                style={{ paddingLeft: `${(depth + 1) * 10 + 8}px` }}
                title="Arraste para mover esta página para outra pasta"
              >
                <Link
                  href={`/wiki/${page.slug}`}
                  className="flex min-w-0 flex-1 items-center justify-between gap-1.5 py-1"
                >
                  <span className="truncate">{page.title}</span>
                  {page.is_spoiler && (
                    <ShieldAlert className="h-3 w-3 shrink-0 text-rose-400" />
                  )}
                </Link>
                {canDeletePages && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRequestDeletePage(page);
                    }}
                    className="shrink-0 rounded p-0.5 text-[var(--text-muted)] opacity-100 transition hover:bg-rose-500/15 hover:text-rose-400 sm:opacity-0 sm:group-hover/page:opacity-100"
                    title={`Excluir página "${page.title}"`}
                    aria-label={`Excluir página ${page.title}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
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
    categories,
    currentUser,
    profiles,
    pages,
    switchDemoUser,
    resetDemo,
    signOut,
    softDeletePage,
    movePageToFolder,
    moveFolder,
    deleteFolder,
    createCategory,
    updateCategory,
    deleteCategory,
  } = useWiki();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [explorerTab, setExplorerTab] = useState<ExplorerTab>("folders");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [initialSearchQuery, setInitialSearchQuery] = useState("");
  const [sidebarSearchOpen, setSidebarSearchOpen] = useState(false);
  const [sidebarSearchQuery, setSidebarSearchQuery] = useState("");
  const sidebarSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [dragItem, setDragItem] = useState<DragItem | null>(null);
  const [dropTargetPath, setDropTargetPath] = useState<string | null>(null);
  const [movingTree, setMovingTree] = useState(false);
  const [customFolders, setCustomFolders] = useState<string[]>([]);
  const [collapsedFoldersList, setCollapsedFoldersList] = useState<string[]>([]);
  const [selectedFolderPath, setSelectedFolderPath] = useState<string | null>(null);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [catFormOpen, setCatFormOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<WikiCategory | null>(null);
  const [deletingCat, setDeletingCat] = useState<WikiCategory | null>(null);
  const [pendingTreeDelete, setPendingTreeDelete] =
    useState<PendingTreeDelete | null>(null);
  const [deleteConfirmStep, setDeleteConfirmStep] = useState<1 | 2>(1);
  const [executingTreeDelete, setExecutingTreeDelete] = useState(false);
  const [treeDeleteError, setTreeDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setCustomFolders(loadCustomFolders());
    setCollapsedFoldersList(loadCollapsedFolders());
    setSelectedFolderPath(loadSelectedFolder());
  }, []);

  const handleSelectFolder = (folderPath: string | null) => {
    const next =
      folderPath && normalizeFolderPath(folderPath) !== "/"
        ? normalizeFolderPath(folderPath)
        : null;
    setSelectedFolderPath(next);
    saveSelectedFolder(next);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("wiki:selected-folder-changed", {
          detail: { folderPath: next ?? "/" },
        })
      );
    }
  };

  const collapsedFoldersSet = useMemo(
    () => new Set(collapsedFoldersList),
    [collapsedFoldersList]
  );

  const ensureFolderExpanded = (folderPath: string) => {
    const parts = normalizeFolderPath(folderPath).split("/").filter(Boolean);
    const ancestorsToExpand = new Set<string>();
    let accum = "";
    for (const part of parts) {
      accum += `/${part}`;
      ancestorsToExpand.add(accum);
    }
    setCollapsedFoldersList((prev) => {
      if (!prev.some((p) => ancestorsToExpand.has(p))) return prev;
      const next = prev.filter((p) => !ancestorsToExpand.has(p));
      saveCollapsedFolders(next);
      return next;
    });
  };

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
    const rawTrimmed = newFolderName.trim();
    if (!rawTrimmed) {
      setCreatingFolder(false);
      setNewFolderName("");
      return;
    }

    const combinedPath = effectiveSelectedFolder
      ? `${effectiveSelectedFolder}/${rawTrimmed.replace(/^\/+/, "")}`
      : rawTrimmed;
    const normalized = normalizeFolderPath(combinedPath);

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
    if (effectiveSelectedFolder) {
      ensureFolderExpanded(effectiveSelectedFolder);
    }
    handleSelectFolder(normalized);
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
          if (selectedFolderPath) {
            const remappedSelected = remapPageFolderPath(
              selectedFolderPath,
              currentDrag.path,
              newFolderPath
            );
            if (remappedSelected) {
              handleSelectFolder(remappedSelected);
            }
          }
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

  const normalizedSidebarQuery = useMemo(
    () => normalizeTagSearch(sidebarSearchQuery),
    [sidebarSearchQuery]
  );
  const hasSidebarFilter = normalizedSidebarQuery.length > 0;

  const filteredFolderTree = useMemo(
    () =>
      hasSidebarFilter
        ? filterFolderTree(folderTree, normalizedSidebarQuery)
        : folderTree,
    [folderTree, hasSidebarFilter, normalizedSidebarQuery]
  );

  const effectiveSelectedFolder = useMemo(
    () =>
      folderExistsInTree(folderTree, selectedFolderPath)
        ? selectedFolderPath
        : null,
    [folderTree, selectedFolderPath]
  );

  const activeCategoryIds = useMemo(
    () => new Set(categories.map((c) => c.id)),
    [categories]
  );

  const pagesByCategory = useMemo(() => {
    const grouped: Record<string, WikiPage[]> = {};
    for (const c of categories) {
      grouped[c.id] = [];
    }
    grouped[UNCATEGORIZED_ID] = [];

    for (const p of pages) {
      const effectiveId = activeCategoryIds.has(p.category)
        ? p.category
        : UNCATEGORIZED_ID;
      if (!grouped[effectiveId]) grouped[effectiveId] = [];
      grouped[effectiveId].push(p);
    }
    return grouped;
  }, [activeCategoryIds, categories, pages]);

  const tagsWithCount = useMemo(
    () => collectExistingTags(pages).map((item) => [item.tag, item.count] as const),
    [pages]
  );

  const pendingCount = useMemo(
    () => profiles.filter((p) => p.status === "pending").length,
    [profiles]
  );

  const staff = isStaff(currentUser);
  const hasAccess = canAccessWiki(currentUser);
  const canDeletePages = canDeleteEntity(currentUser);
  const allowManageCategories = canManageCategories(currentUser);
  const allowDeleteCategories = canDeleteCategory(currentUser);

  const openDeleteFolderModal = (folderPath: string, folderName: string) => {
    const pagesCount = pages.filter((p) =>
      isPathInsideFolder(p.folder_path, folderPath)
    ).length;
    setTreeDeleteError(null);
    setDeleteConfirmStep(1);
    setPendingTreeDelete({
      type: "folder",
      path: folderPath,
      name: folderName,
      pagesCount,
    });
  };

  const openDeletePageModal = (page: WikiPage) => {
    setTreeDeleteError(null);
    setDeleteConfirmStep(1);
    setPendingTreeDelete({ type: "page", page });
  };

  const closeTreeDeleteModal = () => {
    if (executingTreeDelete) return;
    setPendingTreeDelete(null);
    setDeleteConfirmStep(1);
    setTreeDeleteError(null);
  };

  const handleConfirmTreeDelete = async () => {
    if (!pendingTreeDelete) return;
    if (deleteConfirmStep === 1) {
      setDeleteConfirmStep(2);
      return;
    }

    setExecutingTreeDelete(true);
    setTreeDeleteError(null);
    try {
      if (pendingTreeDelete.type === "folder") {
        const targetPath = pendingTreeDelete.path;
        setCustomFolders((prev) => {
          const next = prev.filter((f) => !isPathInsideFolder(f, targetPath));
          saveCustomFolders(next);
          return next;
        });
        setCollapsedFoldersList((prev) => {
          const next = prev.filter((f) => !isPathInsideFolder(f, targetPath));
          saveCollapsedFolders(next);
          return next;
        });
        if (selectedFolderPath && isPathInsideFolder(selectedFolderPath, targetPath)) {
          handleSelectFolder(null);
        }
        await deleteFolder(targetPath);
      } else {
        const targetPage = pendingTreeDelete.page;
        await softDeletePage(targetPage.id);
        if (activeSlug === targetPage.slug) {
          router.push("/");
        }
      }
      setPendingTreeDelete(null);
      setDeleteConfirmStep(1);
    } catch (err) {
      setTreeDeleteError(
        err instanceof Error ? err.message : "Erro ao concluir exclusão."
      );
    } finally {
      setExecutingTreeDelete(false);
    }
  };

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
          href={
            effectiveSelectedFolder
              ? `/wiki/new?folder=${encodeURIComponent(effectiveSelectedFolder)}`
              : "/wiki/new"
          }
          className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-500"
        >
          <FilePlus2 className="h-4 w-4" />
          Nova Página
        </Link>
        <button
          type="button"
          onClick={() => {
            setExplorerTab("folders");
            if (effectiveSelectedFolder) {
              ensureFolderExpanded(effectiveSelectedFolder);
            }
            setCreatingFolder((v) => !v);
            setNewFolderName("");
          }}
          className="inline-flex shrink-0 items-center justify-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:border-amber-500/50 hover:bg-[var(--bg-hover)] hover:text-amber-400"
          style={{ borderColor: "var(--border-subtle)" }}
          title={
            effectiveSelectedFolder
              ? `Criar nova subpasta em ${effectiveSelectedFolder}`
              : "Criar nova pasta na raiz (/)"
          }
          aria-label="Criar nova pasta"
        >
          <FolderPlus className="h-4 w-4 text-amber-500" />
        </button>
        <button
          type="button"
          onClick={() => {
            setSidebarSearchOpen((prev) => {
              const next = !prev;
              if (next) {
                setExplorerTab("folders");
                setTimeout(() => sidebarSearchInputRef.current?.focus(), 30);
              } else {
                setSidebarSearchQuery("");
              }
              return next;
            });
          }}
          className={`inline-flex shrink-0 items-center justify-center rounded-lg border px-2.5 py-2 text-xs transition ${
            sidebarSearchOpen || hasSidebarFilter
              ? "border-amber-500/50 bg-amber-500/10 text-amber-400"
              : "text-[var(--text-muted)] hover:border-amber-500/40 hover:bg-[var(--bg-hover)] hover:text-amber-400"
          }`}
          style={
            sidebarSearchOpen || hasSidebarFilter
              ? undefined
              : { borderColor: "var(--border-subtle)" }
          }
          title={
            sidebarSearchOpen
              ? "Fechar busca do diretório"
              : "Pesquisar páginas e diretórios"
          }
          aria-label="Pesquisar páginas e diretórios"
        >
          <Search className="h-4 w-4" />
        </button>
      </div>

      {/* Barra de busca discreta expansível do diretório */}
      <div
        className={`overflow-hidden transition-all duration-200 ease-out ${
          sidebarSearchOpen
            ? "mx-3 mb-2 max-h-12 opacity-100"
            : "pointer-events-none mx-3 max-h-0 opacity-0"
        }`}
      >
        <div
          className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: hasSidebarFilter
              ? "rgba(245, 158, 11, 0.45)"
              : "var(--border-subtle)",
          }}
        >
          <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
          <input
            ref={sidebarSearchInputRef}
            type="text"
            value={sidebarSearchQuery}
            onChange={(e) => setSidebarSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setSidebarSearchQuery("");
                setSidebarSearchOpen(false);
              }
            }}
            placeholder="Buscar página ou diretório..."
            className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-[var(--text-muted)]"
          />
          {sidebarSearchQuery && (
            <button
              type="button"
              onClick={() => {
                setSidebarSearchQuery("");
                sidebarSearchInputRef.current?.focus();
              }}
              className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              title="Limpar busca"
              aria-label="Limpar busca"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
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
        onClick={(e) => {
          if (explorerTab === "folders" && e.target === e.currentTarget) {
            handleSelectFolder(null);
          }
        }}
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
            {effectiveSelectedFolder && (
              <div
                className="flex items-center justify-between gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-400"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <Folder className="h-3 w-3 shrink-0" />
                  <span className="truncate font-medium" title={effectiveSelectedFolder}>
                    {effectiveSelectedFolder}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectFolder(null)}
                  className="shrink-0 rounded p-0.5 text-amber-300/80 hover:bg-amber-500/20 hover:text-amber-200"
                  title="Desmarcar diretório (voltar para a raiz /)"
                  aria-label="Desmarcar diretório"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}

            {creatingFolder && !effectiveSelectedFolder && (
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

            {hasSidebarFilter &&
            filteredFolderTree.children.size === 0 &&
            filteredFolderTree.pages.length === 0 ? (
              <div className="px-2 py-4 text-center text-xs text-[var(--text-muted)]">
                Nenhuma página ou diretório encontrado.
              </div>
            ) : (
              <FolderTreeBranch
                node={filteredFolderTree}
                activeSlug={activeSlug}
                canDeletePages={canDeletePages}
                selectedFolderPath={effectiveSelectedFolder}
                onSelectFolder={handleSelectFolder}
                onRequestDeleteFolder={openDeleteFolderModal}
                onRequestDeletePage={openDeletePageModal}
                creatingFolder={creatingFolder}
                newFolderName={newFolderName}
                onChangeNewFolderName={setNewFolderName}
                onSubmitCreateFolder={handleCreateFolder}
                onCancelCreateFolder={() => {
                  setCreatingFolder(false);
                  setNewFolderName("");
                }}
                collapsedFolders={collapsedFoldersSet}
                forceExpand={hasSidebarFilter}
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
            )}
          </div>
        )}

        {explorerTab === "categories" && (
          <div className="space-y-3">
            {allowManageCategories && (
              <div className="px-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditingCat(null);
                    setCatFormOpen(true);
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-400 transition hover:bg-amber-500/20"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nova Categoria
                </button>
              </div>
            )}

            {[...categories, UNCATEGORIZED_CATEGORY].map((meta) => {
              const isUncategorized = meta.id === UNCATEGORIZED_ID;
              const list = pagesByCategory[meta.id] ?? [];
              if (isUncategorized && list.length === 0) return null;

              return (
                <div key={meta.id} className="group/cat">
                  <div className="mb-1 flex items-center justify-between gap-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span className="truncate">{meta.pluralLabel}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      {!isUncategorized && allowManageCategories && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCat(meta);
                              setCatFormOpen(true);
                            }}
                            className="rounded p-0.5 text-[var(--text-muted)] opacity-100 transition hover:text-amber-400 sm:opacity-0 sm:group-hover/cat:opacity-100"
                            title={`Editar ${meta.label}`}
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                          {allowDeleteCategories && (
                            <button
                              type="button"
                              onClick={() => setDeletingCat(meta)}
                              className="rounded p-0.5 text-[var(--text-muted)] opacity-100 transition hover:text-rose-400 sm:opacity-0 sm:group-hover/cat:opacity-100"
                              title={`Excluir ${meta.label}`}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </>
                      )}
                      <span>{list.length}</span>
                    </span>
                  </div>
                  {list.length === 0 ? (
                    <div className="px-2.5 py-0.5 text-[11px] italic text-[var(--text-muted)]">
                      Vazia
                    </div>
                  ) : (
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
                  )}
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
                  .filter((p) =>
                    p.tags.some(
                      (t) =>
                        normalizeIdentityText(t) ===
                        normalizeIdentityText(selectedTag)
                    )
                  )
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
          <Link
            href={`/profile/${currentUser.id}`}
            className="flex min-w-0 items-center gap-2 hover:opacity-85"
          >
            <AvatarWithFrame
              src={currentUser.avatar_url}
              name={currentUser.display_name}
              frame={currentUser.profile_data?.avatar_frame ?? "none"}
              frameUseAccent={currentUser.profile_data?.frame_use_accent}
              accentColor={currentUser.profile_data?.theme_colors?.accentHex}
              size="xs"
            />
            <div className="min-w-0">
              <div className="truncate font-semibold">{currentUser.display_name}</div>
              <div className="text-[10px] uppercase tracking-wider text-amber-500">
                {currentUser.role}
              </div>
            </div>
          </Link>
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
        className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b px-3 lg:px-5 print:hidden"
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

          <Link
            href="/games"
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              pathname.startsWith("/games")
                ? "bg-[var(--accent-soft)] text-amber-500"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            }`}
            title="Jogos diários do Codex"
          >
            <Gamepad2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Jogos</span>
          </Link>

          <Link
            href="/health"
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              pathname.startsWith("/health")
                ? "bg-[var(--accent-soft)] text-amber-500"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            }`}
            title="Saúde da Wiki"
          >
            <Activity className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Saúde</span>
          </Link>

          <Link
            href="/members"
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              pathname.startsWith("/members") || pathname.startsWith("/profile")
                ? "bg-[var(--accent-soft)] text-amber-500"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            }`}
            title="Membros e Perfis"
          >
            <Users className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Membros</span>
          </Link>

          {staff && (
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
              <Link
                href={`/profile/${currentUser.id}`}
                title="Abrir meu perfil"
                className="flex items-center gap-2 rounded-lg px-1.5 py-1 transition hover:bg-[var(--bg-hover)]"
              >
                <div className="text-right leading-tight">
                  <div className="max-w-[120px] truncate text-xs font-medium">
                    {currentUser.display_name}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-amber-500">
                    {currentUser.role}
                  </div>
                </div>
                <AvatarWithFrame
                  src={currentUser.avatar_url}
                  name={currentUser.display_name}
                  frame={currentUser.profile_data?.avatar_frame ?? "none"}
                  frameUseAccent={currentUser.profile_data?.frame_use_accent}
                  accentColor={currentUser.profile_data?.theme_colors?.accentHex}
                  size="xs"
                />
              </Link>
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
            className="hidden w-64 shrink-0 border-r lg:block print:hidden"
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
          <div className="fixed inset-0 z-40 flex lg:hidden print:hidden">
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

      <CategoryFormModal
        open={catFormOpen}
        editingCategory={editingCat}
        onClose={() => {
          setCatFormOpen(false);
          setEditingCat(null);
        }}
        onSave={async (input) => {
          if (editingCat) {
            await updateCategory(editingCat.id, input);
          } else {
            await createCategory(input);
          }
        }}
      />

      <CategoryDeleteModal
        category={deletingCat}
        affectedPagesCount={
          deletingCat ? (pagesByCategory[deletingCat.id] ?? []).length : 0
        }
        onClose={() => setDeletingCat(null)}
        onConfirm={async () => {
          if (!deletingCat) return;
          await deleteCategory(deletingCat.id);
        }}
      />

      {pendingTreeDelete && (
        <div
          className="fixed inset-0 z-[1260] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={closeTreeDeleteModal}
        >
          <div
            className="w-full max-w-md rounded-2xl border p-5 shadow-2xl sm:p-6"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Confirmação {deleteConfirmStep} de 2
                </div>
                <h3 className="font-display text-base font-bold sm:text-lg">
                  {pendingTreeDelete.type === "folder"
                    ? `Excluir diretório "${pendingTreeDelete.name}"?`
                    : `Excluir página "${pendingTreeDelete.page.title}"?`}
                </h3>

                {deleteConfirmStep === 1 ? (
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {pendingTreeDelete.type === "folder" ? (
                      pendingTreeDelete.pagesCount > 0 ? (
                        <>
                          As <strong>{pendingTreeDelete.pagesCount}</strong>{" "}
                          página(s) dentro de{" "}
                          <code className="text-amber-400">
                            {pendingTreeDelete.path}
                          </code>{" "}
                          <strong>não serão apagadas</strong> — todas serão
                          movidas automaticamente para a raiz (<code>/</code>).
                        </>
                      ) : (
                        <>
                          O diretório{" "}
                          <code className="text-amber-400">
                            {pendingTreeDelete.path}
                          </code>{" "}
                          está vazio e será removido da árvore.
                        </>
                      )
                    ) : (
                      <>
                        A página será movida para a lixeira e deixará de
                        aparecer na wiki (Mestres/Admins podem restaurar depois
                        no painel Admin).
                      </>
                    )}
                  </p>
                ) : (
                  <div className="mt-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs leading-relaxed text-rose-200">
                    {pendingTreeDelete.type === "folder" ? (
                      <>
                        <strong>Confirmação final:</strong> deseja realmente
                        excluir o diretório{" "}
                        <strong>{pendingTreeDelete.path}</strong> e enviar suas
                        páginas para a raiz (<code>/</code>)?
                      </>
                    ) : (
                      <>
                        <strong>Confirmação final:</strong> deseja realmente
                        excluir a página{" "}
                        <strong>{pendingTreeDelete.page.title}</strong>?
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {treeDeleteError && (
              <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {treeDeleteError}
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
              {deleteConfirmStep === 2 && (
                <button
                  type="button"
                  disabled={executingTreeDelete}
                  onClick={() => setDeleteConfirmStep(1)}
                  className="rounded-lg border px-3 py-2 text-xs font-medium hover:bg-[var(--bg-hover)]"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  Voltar
                </button>
              )}
              <button
                type="button"
                disabled={executingTreeDelete}
                onClick={closeTreeDeleteModal}
                className="rounded-lg border px-3.5 py-2 text-xs font-medium hover:bg-[var(--bg-hover)]"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={executingTreeDelete}
                onClick={() => void handleConfirmTreeDelete()}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
                  deleteConfirmStep === 1
                    ? "bg-amber-600 hover:bg-amber-500"
                    : "bg-rose-600 hover:bg-rose-500"
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {executingTreeDelete
                  ? "Excluindo..."
                  : deleteConfirmStep === 1
                  ? "Continuar (1/2)"
                  : pendingTreeDelete.type === "folder"
                  ? "Sim, excluir pasta (2/2)"
                  : "Sim, excluir página (2/2)"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
