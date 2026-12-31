"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  demoActions,
  getVisibleSnapshot,
  loadDemoStore,
  resetDemoStore,
  saveDemoStore,
} from "@/lib/data/local-demo-repository";
import type { LocalStoreState } from "@/lib/data/demo-seed";
import { supabaseRepository } from "@/lib/data/supabase-repository";
import type {
  AuditLog,
  CategoryInput,
  MapPin,
  PageInput,
  PageLink,
  PageRevision,
  PageSpoilerAccess,
  PinInput,
  ProfileUpdateInput,
  ProfileWallPost,
  RevisionSummaryMeta,
  UserProfile,
  UserRole,
  UserStatus,
  WikiCategory,
  WikiMap,
  WikiPage,
  WikiSettings,
} from "@/lib/data/types";
import {
  DEFAULT_CATEGORIES,
  mergeBuiltinCategoryFields,
  resolveCategoryMeta,
  UNCATEGORIZED_ID,
} from "@/lib/data/infobox-templates";
import type { ParsedObsidianFile } from "@/lib/markdown/obsidian-importer";
import { optimizeImageForStorage } from "@/lib/media/image-optimizer";
import {
  computeMovedFolderPath,
  isPathInsideFolder,
  remapPageFolderPath,
} from "@/lib/folders/folder-tree";

export interface WikiContextValue {
  mode: "supabase" | "demo";
  loading: boolean;
  theme: "dark" | "light";
  setTheme: (theme: "dark" | "light") => void;
  settings: WikiSettings;
  categories: WikiCategory[];
  getCategory: (categoryId: string | null | undefined) => WikiCategory;
  currentUser: UserProfile | null;
  profiles: UserProfile[];
  pages: WikiPage[];
  deletedPages: WikiPage[];
  links: PageLink[];
  spoilerAccess: PageSpoilerAccess[];
  maps: WikiMap[];
  pins: MapPin[];
  deletedPins: MapPin[];
  auditLogs: AuditLog[];
  auditLogsTotalCount: number;
  loadMoreAuditLogs: () => Promise<void>;
  refresh: () => Promise<void>;
  // Auth / Demo Persona
  switchDemoUser: (userId: string | null) => void;
  resetDemo: () => void;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signInWithOAuth: (provider: "discord" | "google") => Promise<void>;
  signUpInitialAdmin: (email: string, password: string, displayName: string) => Promise<void>;
  signUpWithInvite: (
    token: string,
    email: string,
    password: string,
    displayName: string
  ) => Promise<void>;
  validateInviteToken: (
    token: string
  ) => Promise<{ valid: boolean; world_name: string | null; description: string | null }>;
  hasAnyProfiles: () => Promise<boolean>;
  signOut: () => Promise<void>;
  // Wiki Pages
  loadRevisions: (pageId: string) => Promise<PageRevision[]>;
  createPage: (input: PageInput) => Promise<WikiPage>;
  updatePage: (pageId: string, input: PageInput) => Promise<WikiPage>;
  softDeletePage: (pageId: string) => Promise<void>;
  restorePage: (pageId: string) => Promise<void>;
  movePageToFolder: (pageId: string, targetFolderPath: string) => Promise<void>;
  moveFolder: (sourceFolderPath: string, targetParentPath: string) => Promise<void>;
  deleteFolder: (folderPath: string) => Promise<void>;
  revertPageToRevision: (pageId: string, revision: PageRevision) => Promise<WikiPage>;
  setSpoilerAccess: (pageId: string, userIds: string[]) => Promise<void>;
  // Maps & Pins
  uploadImageAsset: (
    file: File,
    folder: "maps" | "covers" | "articles" | "avatars" | "banners"
  ) => Promise<{ url: string; width: number; height: number; sizeBytes: number }>;
  uploadPrimaryMap: (payload: {
    name: string;
    description: string;
    imageUrl: string;
    width: number;
    height: number;
  }) => Promise<void>;
  createPin: (input: PinInput) => Promise<MapPin>;
  updatePin: (pinId: string, input: Partial<PinInput>) => Promise<void>;
  softDeletePin: (pinId: string) => Promise<void>;
  restorePin: (pinId: string) => Promise<void>;
  // Obsidian Import
  importObsidianBatch: (
    items: ParsedObsidianFile[],
    conflictPolicy: "skip" | "update"
  ) => Promise<{ created: number; updated: number; skipped: number }>;
  // Admin & Moderation
  approveUser: (userId: string, role?: UserRole) => Promise<void>;
  changeUserRole: (userId: string, role: UserRole) => Promise<void>;
  setUserStatus: (userId: string, status: UserStatus) => Promise<void>;
  deleteUser: (
    userId: string,
    metadata?: { display_name?: string; email?: string }
  ) => Promise<void>;
  updateSettings: (
    partial: Partial<Pick<WikiSettings, "world_name" | "description" | "logo_url" | "theme">>
  ) => Promise<void>;
  regenerateInviteToken: () => Promise<string>;
  // Categories CRUD
  createCategory: (input: CategoryInput) => Promise<WikiCategory>;
  updateCategory: (categoryId: string, input: CategoryInput) => Promise<WikiCategory>;
  deleteCategory: (categoryId: string) => Promise<void>;
  // Member Profiles & Wall
  updateMyProfile: (input: ProfileUpdateInput) => Promise<void>;
  loadUserRevisionSummaries: (userId: string) => Promise<RevisionSummaryMeta[]>;
  loadProfileWallPosts: (profileId: string) => Promise<ProfileWallPost[]>;
  addProfileWallPost: (profileId: string, content: string) => Promise<ProfileWallPost>;
  editProfileWallPost: (postId: string, content: string) => Promise<ProfileWallPost>;
  removeProfileWallPost: (postId: string, profileId: string) => Promise<void>;
}

const DEFAULT_SETTINGS: WikiSettings = {
  id: 1,
  world_name: "Crônicas da Mesa",
  description: "Wiki colaborativa e mapa interativo para mesas de RPG.",
  logo_url: null,
  invite_token: "",
  theme: "dark",
  updated_at: new Date().toISOString(),
};

const WORKSPACE_CACHE_KEY = "wiki_workspace_cache_v1";

interface WorkspaceStateSnapshot {
  settings: WikiSettings;
  categories: WikiCategory[];
  currentUser: UserProfile | null;
  profiles: UserProfile[];
  pages: WikiPage[];
  deletedPages: WikiPage[];
  links: PageLink[];
  spoilerAccess: PageSpoilerAccess[];
  maps: WikiMap[];
  pins: MapPin[];
  deletedPins: MapPin[];
  auditLogs: AuditLog[];
  auditLogsTotalCount: number;
}

function loadWorkspaceCache(): WorkspaceStateSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(WORKSPACE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WorkspaceStateSnapshot>;
    if (!parsed || !Array.isArray(parsed.pages)) return null;
    return {
      settings: parsed.settings ?? DEFAULT_SETTINGS,
      categories: Array.isArray(parsed.categories)
        ? parsed.categories
        : DEFAULT_CATEGORIES,
      currentUser: parsed.currentUser ?? null,
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
      pages: parsed.pages,
      deletedPages: Array.isArray(parsed.deletedPages) ? parsed.deletedPages : [],
      links: Array.isArray(parsed.links) ? parsed.links : [],
      spoilerAccess: Array.isArray(parsed.spoilerAccess) ? parsed.spoilerAccess : [],
      maps: Array.isArray(parsed.maps) ? parsed.maps : [],
      pins: Array.isArray(parsed.pins) ? parsed.pins : [],
      deletedPins: Array.isArray(parsed.deletedPins) ? parsed.deletedPins : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      auditLogsTotalCount:
        typeof parsed.auditLogsTotalCount === "number"
          ? parsed.auditLogsTotalCount
          : Array.isArray(parsed.auditLogs)
            ? parsed.auditLogs.length
            : 0,
    };
  } catch {
    return null;
  }
}

function saveWorkspaceCache(snapshot: WorkspaceStateSnapshot) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WORKSPACE_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}

function clearWorkspaceCache() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(WORKSPACE_CACHE_KEY);
  } catch {
    // Ignore storage errors
  }
}

const WikiContext = createContext<WikiContextValue | null>(null);

export function WikiProvider({ children }: { children: React.ReactNode }) {
  const supabaseEnabled = isSupabaseConfigured();
  const mode: "supabase" | "demo" = supabaseEnabled ? "supabase" : "demo";

  const [loading, setLoading] = useState(true);
  const [theme, setThemeState] = useState<"dark" | "light">("dark");

  // Demo state
  const [demoState, setDemoState] = useState<LocalStoreState>(() => loadDemoStore());

  // Supabase state
  const [sbData, setSbData] = useState<WorkspaceStateSnapshot>({
    settings: DEFAULT_SETTINGS,
    categories: DEFAULT_CATEGORIES,
    currentUser: null,
    profiles: [],
    pages: [],
    deletedPages: [],
    links: [],
    spoilerAccess: [],
    maps: [],
    pins: [],
    deletedPins: [],
    auditLogs: [],
    auditLogsTotalCount: 0,
  });

  const refresh = useCallback(async (background = false) => {
    if (!supabaseEnabled) {
      const loaded = loadDemoStore();
      setDemoState(loaded);
      setLoading(false);
      return;
    }

    if (!background) {
      setLoading(true);
    }
    try {
      const ws = await supabaseRepository.fetchWorkspace();
      const nextSnapshot: WorkspaceStateSnapshot = {
        settings: ws.settings ?? DEFAULT_SETTINGS,
        categories: ws.categories ?? DEFAULT_CATEGORIES,
        currentUser: ws.currentUser,
        profiles: ws.profiles,
        pages: ws.pages,
        deletedPages: ws.deletedPages,
        links: ws.links,
        spoilerAccess: ws.spoilerAccess,
        maps: ws.maps,
        pins: ws.pins,
        deletedPins: ws.deletedPins,
        auditLogs: ws.auditLogs,
        auditLogsTotalCount: ws.auditLogsTotalCount,
      };
      setSbData(nextSnapshot);
      if (ws.currentUser) {
        saveWorkspaceCache(nextSnapshot);
      } else {
        clearWorkspaceCache();
      }
      if (ws.settings?.theme) {
        setThemeState(ws.settings.theme);
      }
    } finally {
      setLoading(false);
    }
  }, [supabaseEnabled]);

  useEffect(() => {
    if (supabaseEnabled) {
      const cached = loadWorkspaceCache();
      if (cached && cached.currentUser) {
        setSbData(cached);
        if (cached.settings?.theme) {
          setThemeState(cached.settings.theme);
        }
        setLoading(false);
        void refresh(true);
        return;
      }
    }
    void refresh();
  }, [refresh, supabaseEnabled]);

  useEffect(() => {
    if (!supabaseEnabled) {
      const savedTheme = window.localStorage.getItem("wiki_theme");
      if (savedTheme === "light" || savedTheme === "dark") {
        setThemeState(savedTheme);
      } else {
        setThemeState(demoState.settings.theme);
      }
    }
  }, [supabaseEnabled, demoState.settings.theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [theme]);

  const setTheme = useCallback((next: "dark" | "light") => {
    setThemeState(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("wiki_theme", next);
    }
  }, []);

  const demoSnapshot = useMemo(() => getVisibleSnapshot(demoState), [demoState]);

  const settings = supabaseEnabled ? sbData.settings : demoState.settings;

  // Sincroniza dinamicamente o favicon/ícone da aba do navegador com settings.logo_url
  useEffect(() => {
    if (typeof document === "undefined") return;
    const iconUrl = settings.logo_url?.trim() || "";
    const managedAttr = "data-codex-favicon";
    const existingManaged = document.head.querySelectorAll(
      `link[${managedAttr}="true"]`
    );

    if (!iconUrl) {
      existingManaged.forEach((el) => el.remove());
      return;
    }

    // Remove ícones padrão gerenciados anteriormente para forçar atualização no navegador
    existingManaged.forEach((el) => el.remove());

    for (const rel of ["icon", "shortcut icon", "apple-touch-icon"]) {
      const link = document.createElement("link");
      link.rel = rel;
      link.href = iconUrl;
      link.setAttribute(managedAttr, "true");
      document.head.appendChild(link);
    }
  }, [settings.logo_url]);
  const categories = useMemo(() => {
    const raw = supabaseEnabled
      ? sbData.categories
      : demoState.categories ?? DEFAULT_CATEGORIES;
    return mergeBuiltinCategoryFields([...raw]).sort((a, b) => a.order - b.order);
  }, [demoState.categories, sbData.categories, supabaseEnabled]);

  const getCategory = useCallback(
    (categoryId: string | null | undefined) =>
      resolveCategoryMeta(categoryId, categories),
    [categories]
  );

  const currentUser = supabaseEnabled ? sbData.currentUser : demoSnapshot.currentUser;
  const profiles = supabaseEnabled ? sbData.profiles : demoState.profiles;
  const pages = supabaseEnabled ? sbData.pages : demoSnapshot.readablePages;
  const deletedPages = supabaseEnabled ? sbData.deletedPages : demoSnapshot.deletedPages;
  const links = supabaseEnabled ? sbData.links : demoSnapshot.readableLinks;
  const spoilerAccess = supabaseEnabled ? sbData.spoilerAccess : demoState.spoilerAccess;
  const maps = supabaseEnabled ? sbData.maps : demoState.maps;
  const pins = supabaseEnabled ? sbData.pins : demoSnapshot.visiblePins;
  const deletedPins = supabaseEnabled ? sbData.deletedPins : demoSnapshot.deletedPins;
  const auditLogs = supabaseEnabled ? sbData.auditLogs : demoState.auditLogs;
  const auditLogsTotalCount = supabaseEnabled
    ? Math.max(sbData.auditLogsTotalCount, sbData.auditLogs.length)
    : demoState.auditLogs.length;

  const loadMoreAuditLogs = useCallback(async () => {
    if (!supabaseEnabled) return;
    const { logs, totalCount } = await supabaseRepository.fetchMoreAuditLogs(
      sbData.auditLogs.length,
      150
    );
    setSbData((prev) => {
      const seen = new Set(prev.auditLogs.map((l) => l.id));
      const merged = [...prev.auditLogs];
      for (const item of logs) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          merged.push(item);
        }
      }
      return {
        ...prev,
        auditLogs: merged,
        auditLogsTotalCount: Math.max(totalCount, merged.length),
      };
    });
  }, [sbData.auditLogs.length, supabaseEnabled]);

  const switchDemoUser = useCallback(
    (userId: string | null) => {
      if (supabaseEnabled) return;
      const next: LocalStoreState = { ...demoState, currentUserId: userId };
      saveDemoStore(next);
      setDemoState(next);
    },
    [demoState, supabaseEnabled]
  );

  const resetDemo = useCallback(() => {
    if (supabaseEnabled) return;
    setDemoState(resetDemoStore());
  }, [supabaseEnabled]);

  const signInWithPassword = useCallback(
    async (email: string, password: string) => {
      if (!supabaseEnabled) {
        const match = demoState.profiles.find(
          (p) => p.email?.toLowerCase() === email.trim().toLowerCase()
        );
        if (!match) {
          throw new Error("Usuário não encontrado no modo demo.");
        }
        switchDemoUser(match.id);
        return;
      }
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      await refresh();
    },
    [demoState.profiles, refresh, supabaseEnabled, switchDemoUser]
  );

  const signInWithOAuth = useCallback(
    async (provider: "discord" | "google") => {
      if (!supabaseEnabled) {
        throw new Error("Login OAuth disponível ao conectar com o Supabase.");
      }
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) throw new Error(error.message);
    },
    [supabaseEnabled]
  );

  const signUpInitialAdmin = useCallback(
    async (email: string, password: string, displayName: string) => {
      if (!supabaseEnabled) {
        switchDemoUser("demo-admin");
        return;
      }
      const supabase = createClient();
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName } },
      });
      if (error) throw new Error(error.message);
      await refresh();
    },
    [refresh, supabaseEnabled, switchDemoUser]
  );

  const signUpWithInvite = useCallback(
    async (token: string, email: string, password: string, displayName: string) => {
      if (!supabaseEnabled) {
        const next = demoActions.registerViaInvite(demoState, token, email, displayName);
        setDemoState(next);
        return;
      }
      const validation = await supabaseRepository.validateInviteToken(token);
      if (!validation.valid) {
        throw new Error("Link de convite inválido ou expirado.");
      }
      const supabase = createClient();
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName } },
      });
      if (error) throw new Error(error.message);
      await refresh();
    },
    [demoState, refresh, supabaseEnabled]
  );

  const validateInviteToken = useCallback(
    async (token: string) => {
      if (!supabaseEnabled) {
        const valid = token === demoState.settings.invite_token;
        return {
          valid,
          world_name: valid ? demoState.settings.world_name : null,
          description: valid ? demoState.settings.description : null,
        };
      }
      return supabaseRepository.validateInviteToken(token);
    },
    [demoState.settings, supabaseEnabled]
  );

  const hasAnyProfiles = useCallback(async () => {
    if (!supabaseEnabled) return demoState.profiles.length > 0;
    return supabaseRepository.hasAnyProfiles();
  }, [demoState.profiles.length, supabaseEnabled]);

  const signOut = useCallback(async () => {
    if (!supabaseEnabled) {
      switchDemoUser(null);
      return;
    }
    const supabase = createClient();
    await supabase.auth.signOut();
    clearWorkspaceCache();
    await refresh();
  }, [refresh, supabaseEnabled, switchDemoUser]);

  const loadRevisions = useCallback(
    async (pageId: string) => {
      if (!supabaseEnabled) {
        return demoState.revisions
          .filter((r) => r.page_id === pageId)
          .sort((a, b) => b.version_number - a.version_number);
      }
      return supabaseRepository.fetchRevisions(pageId);
    },
    [demoState.revisions, supabaseEnabled]
  );

  const createPage = useCallback(
    async (input: PageInput) => {
      if (!supabaseEnabled) {
        const res = demoActions.createPage(demoState, input);
        setDemoState(res.state);
        return res.page;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      const created = await supabaseRepository.createPage(currentUser.id, input, pages);
      await refresh();
      return created;
    },
    [currentUser, demoState, pages, refresh, supabaseEnabled]
  );

  const updatePage = useCallback(
    async (pageId: string, input: PageInput) => {
      if (!supabaseEnabled) {
        const res = demoActions.updatePage(demoState, pageId, input);
        setDemoState(res.state);
        return res.page;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      const updated = await supabaseRepository.updatePage(currentUser.id, pageId, input, pages);
      await refresh();
      return updated;
    },
    [currentUser, demoState, pages, refresh, supabaseEnabled]
  );

  const softDeletePage = useCallback(
    async (pageId: string) => {
      if (!supabaseEnabled) {
        setDemoState(demoActions.softDeletePage(demoState, pageId));
        return;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      const target = pages.find((p) => p.id === pageId);
      setSbData((prev) => {
        const removed = prev.pages.find((p) => p.id === pageId);
        const nextSnapshot = {
          ...prev,
          pages: prev.pages.filter((p) => p.id !== pageId),
          deletedPages: removed
            ? [{ ...removed, deleted_at: new Date().toISOString() }, ...prev.deletedPages]
            : prev.deletedPages,
        };
        saveWorkspaceCache(nextSnapshot);
        return nextSnapshot;
      });
      await supabaseRepository.softDeletePage(currentUser.id, pageId, target?.title ?? "");
      await refresh(true);
    },
    [currentUser, demoState, pages, refresh, supabaseEnabled]
  );

  const restorePage = useCallback(
    async (pageId: string) => {
      if (!supabaseEnabled) {
        setDemoState(demoActions.restorePage(demoState, pageId));
        return;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      const target = deletedPages.find((p) => p.id === pageId);
      await supabaseRepository.restorePage(currentUser.id, pageId, target?.title ?? "");
      await refresh();
    },
    [currentUser, deletedPages, demoState, refresh, supabaseEnabled]
  );

  const movePageToFolder = useCallback(
    async (pageId: string, targetFolderPath: string) => {
      if (!supabaseEnabled) {
        setDemoState(demoActions.movePageToFolder(demoState, pageId, targetFolderPath));
        return;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      const target = pages.find((p) => p.id === pageId);
      const now = new Date().toISOString();
      setSbData((prev) => {
        const nextPages = prev.pages.map((p) =>
          p.id === pageId
            ? { ...p, folder_path: targetFolderPath, updated_by: currentUser.id, updated_at: now }
            : p
        );
        const nextSnapshot = { ...prev, pages: nextPages };
        saveWorkspaceCache(nextSnapshot);
        return nextSnapshot;
      });
      await supabaseRepository.movePageToFolder(
        currentUser.id,
        pageId,
        targetFolderPath,
        target?.title
      );
      await refresh(true);
    },
    [currentUser, demoState, pages, refresh, supabaseEnabled]
  );

  const moveFolder = useCallback(
    async (sourceFolderPath: string, targetParentPath: string) => {
      if (!supabaseEnabled) {
        setDemoState(demoActions.moveFolder(demoState, sourceFolderPath, targetParentPath));
        return;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      const nextFolder = computeMovedFolderPath(sourceFolderPath, targetParentPath);
      if (nextFolder) {
        const now = new Date().toISOString();
        setSbData((prev) => {
          const nextPages = prev.pages.map((p) => {
            const remapped = remapPageFolderPath(
              p.folder_path,
              sourceFolderPath,
              nextFolder
            );
            return remapped
              ? { ...p, folder_path: remapped, updated_by: currentUser.id, updated_at: now }
              : p;
          });
          const nextSnapshot = { ...prev, pages: nextPages };
          saveWorkspaceCache(nextSnapshot);
          return nextSnapshot;
        });
      }
      await supabaseRepository.moveFolder(
        currentUser.id,
        sourceFolderPath,
        targetParentPath,
        pages
      );
      await refresh(true);
    },
    [currentUser, demoState, pages, refresh, supabaseEnabled]
  );

  const deleteFolder = useCallback(
    async (folderPath: string) => {
      if (!supabaseEnabled) {
        setDemoState(demoActions.deleteFolder(demoState, folderPath));
        return;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      const now = new Date().toISOString();
      setSbData((prev) => {
        const nextPages = prev.pages.map((p) =>
          isPathInsideFolder(p.folder_path, folderPath)
            ? { ...p, folder_path: "/", updated_by: currentUser.id, updated_at: now }
            : p
        );
        const nextSnapshot = { ...prev, pages: nextPages };
        saveWorkspaceCache(nextSnapshot);
        return nextSnapshot;
      });
      await supabaseRepository.deleteFolder(currentUser.id, folderPath, pages);
      await refresh(true);
    },
    [currentUser, demoState, pages, refresh, supabaseEnabled]
  );

  const revertPageToRevision = useCallback(
    async (pageId: string, revision: PageRevision) => {
      if (!supabaseEnabled) {
        const res = demoActions.revertPageToRevision(demoState, pageId, revision);
        setDemoState(res.state);
        return res.page;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      const current = pages.find((p) => p.id === pageId);
      if (!current) throw new Error("Página não encontrada.");
      const updated = await supabaseRepository.updatePage(
        currentUser.id,
        pageId,
        {
          title: revision.title,
          folder_path: current.folder_path,
          category: current.category,
          content_md: revision.content_md,
          summary: current.summary,
          cover_image_url: current.cover_image_url,
          infobox_data: revision.infobox_data,
          tags: revision.tags,
          is_spoiler: current.is_spoiler,
          change_note: `Revertido para v${revision.version_number}`,
        },
        pages,
        "page.reverted"
      );
      await refresh();
      return updated;
    },
    [currentUser, demoState, pages, refresh, supabaseEnabled]
  );

  const setSpoilerAccess = useCallback(
    async (pageId: string, userIds: string[]) => {
      if (!supabaseEnabled) {
        setDemoState(demoActions.setSpoilerAccess(demoState, pageId, userIds));
        return;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      await supabaseRepository.setSpoilerAccess(currentUser.id, pageId, userIds);
      await refresh();
    },
    [currentUser, demoState, refresh, supabaseEnabled]
  );

  const uploadImageAsset = useCallback(
    async (
      file: File,
      folder: "maps" | "covers" | "articles" | "avatars" | "banners"
    ) => {
      const maxWidth =
        folder === "maps"
          ? 3000
          : folder === "banners"
            ? 1600
            : folder === "covers"
              ? 1200
              : folder === "articles"
                ? 1000
                : 512;
      const quality =
        folder === "maps" || folder === "avatars"
          ? 0.85
          : folder === "articles"
            ? 0.78
            : 0.82;

      const optimized = await optimizeImageForStorage(file, {
        maxWidth,
        quality,
      });

      if (!supabaseEnabled) {
        return {
          url: optimized.dataUrl,
          width: optimized.width,
          height: optimized.height,
          sizeBytes: optimized.blob.size,
        };
      }

      const path = await supabaseRepository.uploadAsset(
        optimized.blob,
        folder,
        optimized.mimeType
      );
      if (folder !== "maps") {
        const supabase = createClient();
        const { data } = await supabase.storage
          .from("wiki-assets")
          .createSignedUrl(path, 60 * 60 * 24 * 365);
        return {
          url: data?.signedUrl ?? path,
          width: optimized.width,
          height: optimized.height,
          sizeBytes: optimized.blob.size,
        };
      }
      return {
        url: path,
        width: optimized.width,
        height: optimized.height,
        sizeBytes: optimized.blob.size,
      };
    },
    [supabaseEnabled]
  );

  const uploadPrimaryMap = useCallback(
    async (payload: {
      name: string;
      description: string;
      imageUrl: string;
      width: number;
      height: number;
    }) => {
      if (!supabaseEnabled) {
        const res = demoActions.uploadMap(demoState, payload);
        setDemoState(res.state);
        return;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      const existing = maps.find((m) => m.is_primary) ?? maps[0] ?? null;
      await supabaseRepository.upsertPrimaryMap(currentUser.id, existing?.id ?? null, {
        name: payload.name,
        description: payload.description,
        storagePathOrUrl: payload.imageUrl,
        width: payload.width,
        height: payload.height,
      });
      await refresh();
    },
    [currentUser, demoState, maps, refresh, supabaseEnabled]
  );

  const createPin = useCallback(
    async (input: PinInput) => {
      if (!supabaseEnabled) {
        const res = demoActions.createPin(demoState, input);
        setDemoState(res.state);
        return res.pin;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      const pin = await supabaseRepository.createPin(currentUser.id, input);
      await refresh();
      return pin;
    },
    [currentUser, demoState, refresh, supabaseEnabled]
  );

  const updatePin = useCallback(
    async (pinId: string, input: Partial<PinInput>) => {
      if (!supabaseEnabled) {
        const res = demoActions.updatePin(demoState, pinId, input);
        setDemoState(res.state);
        return;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      await supabaseRepository.updatePin(currentUser.id, pinId, input);
      await refresh();
    },
    [currentUser, demoState, refresh, supabaseEnabled]
  );

  const softDeletePin = useCallback(
    async (pinId: string) => {
      if (!supabaseEnabled) {
        setDemoState(demoActions.softDeletePin(demoState, pinId));
        return;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      const target = pins.find((p) => p.id === pinId);
      await supabaseRepository.softDeletePin(currentUser.id, pinId, target?.label ?? "");
      await refresh();
    },
    [currentUser, demoState, pins, refresh, supabaseEnabled]
  );

  const restorePin = useCallback(
    async (pinId: string) => {
      if (!supabaseEnabled) {
        setDemoState(demoActions.restorePin(demoState, pinId));
        return;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      const target = deletedPins.find((p) => p.id === pinId);
      await supabaseRepository.restorePin(currentUser.id, pinId, target?.label ?? "");
      await refresh();
    },
    [currentUser, deletedPins, demoState, refresh, supabaseEnabled]
  );

  const importObsidianBatch = useCallback(
    async (items: ParsedObsidianFile[], conflictPolicy: "skip" | "update") => {
      if (!supabaseEnabled) {
        const res = demoActions.importObsidianBatch(demoState, items, conflictPolicy);
        setDemoState(res.state);
        return res.summary;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      const summary = await supabaseRepository.importObsidianBatch(
        currentUser.id,
        items,
        pages,
        conflictPolicy
      );
      await refresh();
      return summary;
    },
    [currentUser, demoState, pages, refresh, supabaseEnabled]
  );

  const approveUser = useCallback(
    async (userId: string, role?: UserRole) => {
      if (!supabaseEnabled) {
        setDemoState(demoActions.approveUser(demoState, userId, role));
        return;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      await supabaseRepository.approveUser(currentUser.id, userId, role);
      await refresh();
    },
    [currentUser, demoState, refresh, supabaseEnabled]
  );

  const changeUserRole = useCallback(
    async (userId: string, role: UserRole) => {
      if (!supabaseEnabled) {
        setDemoState(demoActions.changeUserRole(demoState, userId, role));
        return;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      await supabaseRepository.changeUserRole(currentUser.id, userId, role);
      await refresh();
    },
    [currentUser, demoState, refresh, supabaseEnabled]
  );

  const setUserStatus = useCallback(
    async (userId: string, status: UserStatus) => {
      if (!supabaseEnabled) {
        setDemoState(demoActions.setUserStatus(demoState, userId, status));
        return;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      await supabaseRepository.setUserStatus(currentUser.id, userId, status);
      await refresh();
    },
    [currentUser, demoState, refresh, supabaseEnabled]
  );

  const deleteUser = useCallback(
    async (
      userId: string,
      metadata?: { display_name?: string; email?: string }
    ) => {
      if (!supabaseEnabled) {
        setDemoState(demoActions.deleteUser(demoState, userId));
        return;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      await supabaseRepository.deleteUser(currentUser.id, userId, metadata);
      await refresh();
    },
    [currentUser, demoState, refresh, supabaseEnabled]
  );

  const updateSettings = useCallback(
    async (
      partial: Partial<Pick<WikiSettings, "world_name" | "description" | "logo_url" | "theme">>
    ) => {
      if (!supabaseEnabled) {
        setDemoState(demoActions.updateSettings(demoState, partial));
        return;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      await supabaseRepository.updateSettings(currentUser.id, partial);
      await refresh();
    },
    [currentUser, demoState, refresh, supabaseEnabled]
  );

  const regenerateInviteToken = useCallback(async () => {
    if (!supabaseEnabled) {
      const res = demoActions.regenerateInviteToken(demoState);
      setDemoState(res.state);
      return res.token;
    }
    if (!currentUser) throw new Error("Usuário não autenticado.");
    const token = await supabaseRepository.regenerateInviteToken(currentUser.id);
    await refresh(true);
    return token;
  }, [currentUser, demoState, refresh, supabaseEnabled]);

  const createCategory = useCallback(
    async (input: CategoryInput) => {
      if (!supabaseEnabled) {
        const res = demoActions.createCategory(demoState, input);
        setDemoState(res.state);
        return res.category;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      const created = await supabaseRepository.createCategory(
        currentUser.id,
        input,
        categories
      );
      setSbData((prev) => {
        const nextSnapshot = {
          ...prev,
          categories: [...prev.categories, created],
        };
        saveWorkspaceCache(nextSnapshot);
        return nextSnapshot;
      });
      await refresh(true);
      return created;
    },
    [categories, currentUser, demoState, refresh, supabaseEnabled]
  );

  const updateCategory = useCallback(
    async (categoryId: string, input: CategoryInput) => {
      if (!supabaseEnabled) {
        const res = demoActions.updateCategory(demoState, categoryId, input);
        setDemoState(res.state);
        return res.category;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      const updated = await supabaseRepository.updateCategory(
        currentUser.id,
        categoryId,
        input,
        categories
      );
      setSbData((prev) => {
        const nextSnapshot = {
          ...prev,
          categories: prev.categories.map((c) =>
            c.id === categoryId ? updated : c
          ),
        };
        saveWorkspaceCache(nextSnapshot);
        return nextSnapshot;
      });
      await refresh(true);
      return updated;
    },
    [categories, currentUser, demoState, refresh, supabaseEnabled]
  );

  const deleteCategory = useCallback(
    async (categoryId: string) => {
      if (!supabaseEnabled) {
        const next = demoActions.deleteCategory(demoState, categoryId);
        setDemoState(next);
        return;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      if (currentUser.role !== "admin" && currentUser.role !== "gm") {
        throw new Error("Apenas Mestres e Administradores podem excluir categorias.");
      }

      const allKnownPages = [...sbData.pages, ...sbData.deletedPages];
      setSbData((prev) => {
        const nextSnapshot: WorkspaceStateSnapshot = {
          ...prev,
          categories: prev.categories.filter((c) => c.id !== categoryId),
          pages: prev.pages.map((p) =>
            p.category === categoryId ? { ...p, category: UNCATEGORIZED_ID } : p
          ),
          deletedPages: prev.deletedPages.map((p) =>
            p.category === categoryId ? { ...p, category: UNCATEGORIZED_ID } : p
          ),
        };
        saveWorkspaceCache(nextSnapshot);
        return nextSnapshot;
      });

      await supabaseRepository.deleteCategory(
        currentUser.id,
        currentUser.role,
        categoryId,
        categories,
        allKnownPages
      );
      await refresh(true);
    },
    [
      categories,
      currentUser,
      demoState,
      refresh,
      sbData.deletedPages,
      sbData.pages,
      supabaseEnabled,
    ]
  );

  const updateMyProfile = useCallback(
    async (input: ProfileUpdateInput) => {
      if (!currentUser) throw new Error("Usuário não autenticado.");
      if (!supabaseEnabled) {
        const next = demoActions.updateUserProfile(demoState, currentUser.id, input);
        setDemoState(next);
        return;
      }
      await supabaseRepository.updateUserProfile(currentUser.id, currentUser.id, input);
      setSbData((prev) => {
        const applyPatch = (u: UserProfile): UserProfile =>
          u.id !== currentUser.id
            ? u
            : {
                ...u,
                display_name: input.display_name?.trim() || u.display_name,
                avatar_url:
                  input.avatar_url !== undefined ? input.avatar_url : u.avatar_url,
                profile_data:
                  input.profile_data !== undefined
                    ? input.profile_data
                    : u.profile_data,
              };
        const nextSnapshot: WorkspaceStateSnapshot = {
          ...prev,
          currentUser: prev.currentUser ? applyPatch(prev.currentUser) : null,
          profiles: prev.profiles.map(applyPatch),
        };
        saveWorkspaceCache(nextSnapshot);
        return nextSnapshot;
      });
      await refresh(true);
    },
    [currentUser, demoState, refresh, supabaseEnabled]
  );

  const loadUserRevisionSummaries = useCallback(
    async (userId: string) => {
      if (!supabaseEnabled) {
        return demoActions.getUserRevisionSummaries(demoState, userId);
      }
      return supabaseRepository.fetchUserRevisionSummaries(userId);
    },
    [demoState, supabaseEnabled]
  );

  const loadProfileWallPosts = useCallback(
    async (profileId: string) => {
      if (!supabaseEnabled) {
        return demoActions.getProfileWallPosts(demoState, profileId);
      }
      return supabaseRepository.fetchProfileWallPosts(profileId);
    },
    [demoState, supabaseEnabled]
  );

  const addProfileWallPost = useCallback(
    async (profileId: string, content: string) => {
      if (!supabaseEnabled) {
        const res = demoActions.createProfileWallPost(demoState, profileId, content);
        setDemoState(res.state);
        return res.post;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      return supabaseRepository.createProfileWallPost(currentUser.id, profileId, content);
    },
    [currentUser, demoState, supabaseEnabled]
  );

  const editProfileWallPost = useCallback(
    async (postId: string, content: string) => {
      if (!supabaseEnabled) {
        const res = demoActions.updateProfileWallPost(demoState, postId, content);
        setDemoState(res.state);
        return res.post;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      return supabaseRepository.updateProfileWallPost(currentUser.id, postId, content);
    },
    [currentUser, demoState, supabaseEnabled]
  );

  const removeProfileWallPost = useCallback(
    async (postId: string, profileId: string) => {
      if (!supabaseEnabled) {
        const next = demoActions.deleteProfileWallPost(demoState, postId, profileId);
        setDemoState(next);
        return;
      }
      if (!currentUser) throw new Error("Usuário não autenticado.");
      await supabaseRepository.deleteProfileWallPost(currentUser.id, postId, profileId);
    },
    [currentUser, demoState, supabaseEnabled]
  );

  const value: WikiContextValue = {
    mode,
    loading,
    theme,
    setTheme,
    settings,
    categories,
    getCategory,
    currentUser,
    profiles,
    pages,
    deletedPages,
    links,
    spoilerAccess,
    maps,
    pins,
    deletedPins,
    auditLogs,
    auditLogsTotalCount,
    loadMoreAuditLogs,
    refresh,
    switchDemoUser,
    resetDemo,
    signInWithPassword,
    signInWithOAuth,
    signUpInitialAdmin,
    signUpWithInvite,
    validateInviteToken,
    hasAnyProfiles,
    signOut,
    loadRevisions,
    createPage,
    updatePage,
    softDeletePage,
    restorePage,
    movePageToFolder,
    moveFolder,
    deleteFolder,
    revertPageToRevision,
    setSpoilerAccess,
    uploadImageAsset,
    uploadPrimaryMap,
    createPin,
    updatePin,
    softDeletePin,
    restorePin,
    importObsidianBatch,
    approveUser,
    changeUserRole,
    setUserStatus,
    deleteUser,
    updateSettings,
    regenerateInviteToken,
    createCategory,
    updateCategory,
    deleteCategory,
    updateMyProfile,
    loadUserRevisionSummaries,
    loadProfileWallPosts,
    addProfileWallPost,
    editProfileWallPost,
    removeProfileWallPost,
  };

  return <WikiContext.Provider value={value}>{children}</WikiContext.Provider>;
}

export function useWiki(): WikiContextValue {
  const ctx = useContext(WikiContext);
  if (!ctx) {
    throw new Error("useWiki deve ser usado dentro de WikiProvider.");
  }
  return ctx;
}
