import { createDemoSeed, type LocalStoreState } from "@/lib/data/demo-seed";
import type {
  AuditEntityType,
  AuditLog,
  CategoryInput,
  MapPin,
  PageInput,
  PageLink,
  PageRevision,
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
  buildCategoryFromInput,
  DEFAULT_CATEGORIES,
  makeUniqueCategoryId,
  UNCATEGORIZED_ID,
} from "@/lib/data/infobox-templates";
import {
  buildPageCitationLookup,
  extractAllPageWikilinks,
  normalizeFolderPath,
  resolvePageCitation,
  slugify,
} from "@/lib/markdown/wikilinks";
import {
  computeMovedFolderPath,
  isPathInsideFolder,
  remapPageFolderPath,
} from "@/lib/folders/folder-tree";
import type { ParsedObsidianFile } from "@/lib/markdown/obsidian-importer";
import {
  canApproveUsers,
  canAssignRoles,
  canCreateSpoiler,
  canDeleteCategory,
  canDeleteEntity,
  canEditPage,
  canImportObsidian,
  canManageCategories,
  canManageSettings,
  canReadPage,
  canReadPin,
  canUploadMap,
  isActiveUser,
} from "@/lib/permissions";

const STORAGE_KEY = "rpg_wiki_demo_store_v2";

function newId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function loadDemoStore(): LocalStoreState {
  if (typeof window === "undefined") {
    return createDemoSeed();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createDemoSeed();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as LocalStoreState;
    if (!Array.isArray(parsed.categories)) {
      parsed.categories = DEFAULT_CATEGORIES.map((c) => ({ ...c, fields: [...c.fields] }));
    }
    return parsed;
  } catch {
    return createDemoSeed();
  }
}

export function saveDemoStore(state: LocalStoreState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota issues in demo mode
  }
}

export function resetDemoStore(): LocalStoreState {
  const seed = createDemoSeed();
  saveDemoStore(seed);
  return seed;
}

function getCurrentUser(state: LocalStoreState): UserProfile | null {
  if (!state.currentUserId) return null;
  return state.profiles.find((p) => p.id === state.currentUserId) ?? null;
}

function appendAudit(
  state: LocalStoreState,
  actorId: string | null,
  action: string,
  entityType: AuditEntityType,
  entityId: string | null,
  metadata: Record<string, unknown> = {}
): AuditLog[] {
  const entry: AuditLog = {
    id: newId("log"),
    actor_id: actorId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    metadata,
    created_at: new Date().toISOString(),
  };
  return [entry, ...state.auditLogs];
}

function rebuildPageLinks(
  pages: WikiPage[],
  existingLinks: PageLink[],
  sourcePage: WikiPage
): PageLink[] {
  const extracted = extractAllPageWikilinks(sourcePage);
  const lookup = buildPageCitationLookup(
    pages.filter((p) => p.deleted_at === null)
  );

  const remaining = existingLinks.filter(
    (l) => l.source_page_id !== sourcePage.id
  );

  const createdForSource: PageLink[] = extracted.map((wl) => {
    const target = resolvePageCitation(wl.targetTitle, lookup);
    return {
      id: newId("lnk"),
      source_page_id: sourcePage.id,
      target_page_id: target?.id ?? null,
      target_title: wl.targetTitle,
    };
  });

  // Also resolve any existing dangling links that now point to this page
  const updatedExisting = remaining.map((l) => {
    if (
      l.target_page_id === null &&
      (l.target_title.toLowerCase() === sourcePage.title.toLowerCase() ||
        slugify(l.target_title) === sourcePage.slug)
    ) {
      return { ...l, target_page_id: sourcePage.id };
    }
    return l;
  });

  return [...updatedExisting, ...createdForSource];
}

function makeUniqueSlug(pages: WikiPage[], baseTitle: string, excludeId?: string): string {
  const base = slugify(baseTitle);
  let candidate = base;
  let counter = 2;
  while (
    pages.some(
      (p) => p.slug === candidate && p.id !== excludeId
    )
  ) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

export function getVisibleSnapshot(state: LocalStoreState) {
  const user = getCurrentUser(state);
  const spoilerMap = new Map<string, string[]>();
  for (const sa of state.spoilerAccess) {
    const list = spoilerMap.get(sa.page_id) ?? [];
    list.push(sa.user_id);
    spoilerMap.set(sa.page_id, list);
  }

  const pagesById = new Map(state.pages.map((p) => [p.id, p]));
  const readablePages = state.pages.filter(
    (p) =>
      p.deleted_at === null &&
      canReadPage(user, p, spoilerMap.get(p.id) ?? [])
  );
  const readableIds = new Set(readablePages.map((p) => p.id));

  const deletedPages =
    user && (user.role === "admin" || user.role === "gm") && user.status === "active"
      ? state.pages.filter((p) => p.deleted_at !== null)
      : [];

  const readableLinks = state.links.filter(
    (l) =>
      readableIds.has(l.source_page_id) &&
      (l.target_page_id === null || readableIds.has(l.target_page_id))
  );

  const visiblePins = state.pins.filter(
    (pin) =>
      pin.deleted_at === null &&
      canReadPin(user, pin, pagesById, spoilerMap)
  );

  const deletedPins =
    user && (user.role === "admin" || user.role === "gm") && user.status === "active"
      ? state.pins.filter((pin) => pin.deleted_at !== null)
      : [];

  return {
    currentUser: user,
    readablePages,
    deletedPages,
    readableLinks,
    visiblePins,
    deletedPins,
    spoilerMap,
  };
}

export const demoActions = {
  createPage(state: LocalStoreState, input: PageInput): { state: LocalStoreState; page: WikiPage } {
    const user = getCurrentUser(state);
    if (!isActiveUser(user)) {
      throw new Error("Apenas usuários aprovados podem criar páginas.");
    }
    if (input.is_spoiler && !canCreateSpoiler(user)) {
      throw new Error("Apenas Mestres e Admins podem criar páginas Spoiler.");
    }

    const now = new Date().toISOString();
    const id = newId("page");
    const slug = makeUniqueSlug(state.pages, input.slug || input.title);
    const page: WikiPage = {
      id,
      slug,
      title: input.title.trim(),
      folder_path: normalizeFolderPath(input.folder_path),
      category: input.category,
      content_md: input.content_md,
      summary: input.summary.trim(),
      cover_image_url: input.cover_image_url,
      infobox_data: input.infobox_data,
      tags: Array.from(new Set(input.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))),
      is_spoiler: input.is_spoiler,
      created_by: user!.id,
      updated_by: user!.id,
      created_at: now,
      updated_at: now,
      deleted_at: null,
      deleted_by: null,
    };

    const revision: PageRevision = {
      id: newId("rev"),
      page_id: id,
      version_number: 1,
      title: page.title,
      content_md: page.content_md,
      infobox_data: page.infobox_data,
      tags: page.tags,
      change_note: input.change_note?.trim() || "Criação da página",
      author_id: user!.id,
      created_at: now,
    };

    const nextPages = [page, ...state.pages];
    const nextLinks = rebuildPageLinks(nextPages, state.links, page);

    const nextState: LocalStoreState = {
      ...state,
      pages: nextPages,
      revisions: [revision, ...state.revisions],
      links: nextLinks,
      auditLogs: appendAudit(state, user!.id, "page.created", "page", id, {
        title: page.title,
        is_spoiler: page.is_spoiler,
      }),
    };
    saveDemoStore(nextState);
    return { state: nextState, page };
  },

  updatePage(
    state: LocalStoreState,
    pageId: string,
    input: PageInput
  ): { state: LocalStoreState; page: WikiPage } {
    const user = getCurrentUser(state);
    const existing = state.pages.find((p) => p.id === pageId);
    if (!existing) throw new Error("Página não encontrada.");
    const allowedUsers = state.spoilerAccess
      .filter((s) => s.page_id === pageId)
      .map((s) => s.user_id);

    if (!canEditPage(user, existing, allowedUsers)) {
      throw new Error("Você não tem permissão para editar esta página.");
    }
    if (input.is_spoiler !== existing.is_spoiler && !canCreateSpoiler(user)) {
      throw new Error("Apenas Mestres e Admins podem alterar o status de Spoiler.");
    }

    const now = new Date().toISOString();
    const updated: WikiPage = {
      ...existing,
      title: input.title.trim(),
      slug: input.slug ? makeUniqueSlug(state.pages, input.slug, pageId) : existing.slug,
      folder_path: normalizeFolderPath(input.folder_path),
      category: input.category,
      content_md: input.content_md,
      summary: input.summary.trim(),
      cover_image_url: input.cover_image_url,
      infobox_data: input.infobox_data,
      tags: Array.from(new Set(input.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))),
      is_spoiler: input.is_spoiler,
      updated_by: user!.id,
      updated_at: now,
    };

    const prevVersions = state.revisions
      .filter((r) => r.page_id === pageId)
      .map((r) => r.version_number);
    const nextVersion = (prevVersions.length > 0 ? Math.max(...prevVersions) : 0) + 1;

    const revision: PageRevision = {
      id: newId("rev"),
      page_id: pageId,
      version_number: nextVersion,
      title: updated.title,
      content_md: updated.content_md,
      infobox_data: updated.infobox_data,
      tags: updated.tags,
      change_note: input.change_note?.trim() || "Edição de conteúdo",
      author_id: user!.id,
      created_at: now,
    };

    const nextPages = state.pages.map((p) => (p.id === pageId ? updated : p));
    const nextLinks = rebuildPageLinks(nextPages, state.links, updated);

    const nextState: LocalStoreState = {
      ...state,
      pages: nextPages,
      revisions: [revision, ...state.revisions],
      links: nextLinks,
      auditLogs: appendAudit(state, user!.id, "page.updated", "page", pageId, {
        title: updated.title,
        version: nextVersion,
      }),
    };
    saveDemoStore(nextState);
    return { state: nextState, page: updated };
  },

  softDeletePage(state: LocalStoreState, pageId: string): LocalStoreState {
    const user = getCurrentUser(state);
    if (!canDeleteEntity(user)) {
      throw new Error("Apenas Mestres e Admins podem excluir páginas.");
    }
    const existing = state.pages.find((p) => p.id === pageId);
    if (!existing) throw new Error("Página não encontrada.");

    const now = new Date().toISOString();
    const nextPages = state.pages.map((p) =>
      p.id === pageId ? { ...p, deleted_at: now, deleted_by: user!.id } : p
    );

    const nextState: LocalStoreState = {
      ...state,
      pages: nextPages,
      auditLogs: appendAudit(state, user!.id, "page.deleted", "page", pageId, {
        title: existing.title,
      }),
    };
    saveDemoStore(nextState);
    return nextState;
  },

  restorePage(state: LocalStoreState, pageId: string): LocalStoreState {
    const user = getCurrentUser(state);
    if (!canDeleteEntity(user)) {
      throw new Error("Apenas Mestres e Admins podem restaurar páginas.");
    }
    const existing = state.pages.find((p) => p.id === pageId);
    if (!existing) throw new Error("Página não encontrada.");

    const nextPages = state.pages.map((p) =>
      p.id === pageId ? { ...p, deleted_at: null, deleted_by: null } : p
    );
    const nextState: LocalStoreState = {
      ...state,
      pages: nextPages,
      auditLogs: appendAudit(state, user!.id, "page.restored", "page", pageId, {
        title: existing.title,
      }),
    };
    saveDemoStore(nextState);
    return nextState;
  },

  movePageToFolder(
    state: LocalStoreState,
    pageId: string,
    targetFolderPath: string
  ): LocalStoreState {
    const user = getCurrentUser(state);
    const existing = state.pages.find((p) => p.id === pageId);
    if (!existing) throw new Error("Página não encontrada.");
    const allowedUsers = state.spoilerAccess
      .filter((s) => s.page_id === pageId)
      .map((s) => s.user_id);
    if (!canEditPage(user, existing, allowedUsers)) {
      throw new Error("Você não tem permissão para mover esta página.");
    }

    const normalized = normalizeFolderPath(targetFolderPath);
    if (normalizeFolderPath(existing.folder_path) === normalized) return state;

    const now = new Date().toISOString();
    const nextPages = state.pages.map((p) =>
      p.id === pageId
        ? { ...p, folder_path: normalized, updated_by: user!.id, updated_at: now }
        : p
    );
    const nextState: LocalStoreState = {
      ...state,
      pages: nextPages,
      auditLogs: appendAudit(state, user!.id, "page.updated", "page", pageId, {
        title: existing.title,
        folder_path: normalized,
      }),
    };
    saveDemoStore(nextState);
    return nextState;
  },

  moveFolder(
    state: LocalStoreState,
    sourceFolderPath: string,
    targetParentPath: string
  ): LocalStoreState {
    const user = getCurrentUser(state);
    if (!user || user.status !== "active") {
      throw new Error("Você não tem permissão para mover pastas.");
    }

    const newFolderPath = computeMovedFolderPath(
      sourceFolderPath,
      targetParentPath
    );
    if (!newFolderPath) return state;

    const now = new Date().toISOString();
    let movedCount = 0;

    const nextPages = state.pages.map((p) => {
      if (p.deleted_at !== null) return p;
      const nextPath = remapPageFolderPath(
        p.folder_path,
        sourceFolderPath,
        newFolderPath
      );
      if (!nextPath) return p;

      const allowedUsers = state.spoilerAccess
        .filter((s) => s.page_id === p.id)
        .map((s) => s.user_id);
      if (!canEditPage(user, p, allowedUsers)) return p;

      movedCount += 1;
      return {
        ...p,
        folder_path: nextPath,
        updated_by: user.id,
        updated_at: now,
      };
    });

    if (movedCount === 0) return state;

    const nextState: LocalStoreState = {
      ...state,
      pages: nextPages,
      auditLogs: appendAudit(state, user.id, "page.updated", "page", null, {
        moved_folder: sourceFolderPath,
        to: newFolderPath,
        count: movedCount,
      }),
    };
    saveDemoStore(nextState);
    return nextState;
  },

  deleteFolder(state: LocalStoreState, folderPath: string): LocalStoreState {
    const user = getCurrentUser(state);
    if (!user || user.status !== "active") {
      throw new Error("Você não tem permissão para excluir pastas.");
    }

    const normalized = normalizeFolderPath(folderPath);
    if (normalized === "/") return state;

    const now = new Date().toISOString();
    let movedCount = 0;

    const nextPages = state.pages.map((p) => {
      if (p.deleted_at !== null) return p;
      if (!isPathInsideFolder(p.folder_path, normalized)) return p;

      const allowedUsers = state.spoilerAccess
        .filter((s) => s.page_id === p.id)
        .map((s) => s.user_id);
      if (!canEditPage(user, p, allowedUsers)) return p;

      movedCount += 1;
      return {
        ...p,
        folder_path: "/",
        updated_by: user.id,
        updated_at: now,
      };
    });

    if (movedCount === 0) return state;

    const nextState: LocalStoreState = {
      ...state,
      pages: nextPages,
      auditLogs: appendAudit(state, user.id, "page.updated", "page", null, {
        deleted_folder: normalized,
        moved_to_root: movedCount,
      }),
    };
    saveDemoStore(nextState);
    return nextState;
  },

  revertPageToRevision(
    state: LocalStoreState,
    pageId: string,
    revision: PageRevision
  ): { state: LocalStoreState; page: WikiPage } {
    const existing = state.pages.find((p) => p.id === pageId);
    if (!existing) throw new Error("Página não encontrada.");

    const result = this.updatePage(state, pageId, {
      title: revision.title,
      folder_path: existing.folder_path,
      category: existing.category,
      content_md: revision.content_md,
      summary: existing.summary,
      cover_image_url: existing.cover_image_url,
      infobox_data: revision.infobox_data,
      tags: revision.tags,
      is_spoiler: existing.is_spoiler,
      change_note: `Revertido para v${revision.version_number}`,
    });

    const user = getCurrentUser(result.state);
    const withAudit: LocalStoreState = {
      ...result.state,
      auditLogs: appendAudit(
        result.state,
        user?.id ?? null,
        "page.reverted",
        "page",
        pageId,
        { title: result.page.title, to_version: revision.version_number }
      ),
    };
    saveDemoStore(withAudit);
    return { state: withAudit, page: result.page };
  },

  setSpoilerAccess(
    state: LocalStoreState,
    pageId: string,
    userIds: string[]
  ): LocalStoreState {
    const user = getCurrentUser(state);
    if (!canCreateSpoiler(user)) {
      throw new Error("Apenas Mestres e Admins gerenciam acesso de Spoiler.");
    }
    const now = new Date().toISOString();
    const others = state.spoilerAccess.filter((s) => s.page_id !== pageId);
    const added = userIds.map((uid) => ({
      page_id: pageId,
      user_id: uid,
      granted_by: user!.id,
      created_at: now,
    }));
    const nextState: LocalStoreState = {
      ...state,
      spoilerAccess: [...others, ...added],
      auditLogs: appendAudit(
        state,
        user!.id,
        "page.spoiler_access_changed",
        "page",
        pageId,
        { authorized_count: userIds.length }
      ),
    };
    saveDemoStore(nextState);
    return nextState;
  },

  uploadMap(
    state: LocalStoreState,
    payload: {
      name: string;
      description: string;
      imageUrl: string;
      width: number;
      height: number;
    }
  ): { state: LocalStoreState; map: WikiMap } {
    const user = getCurrentUser(state);
    if (!canUploadMap(user)) {
      throw new Error("Apenas Mestres e Admins podem subir ou trocar o mapa.");
    }
    const now = new Date().toISOString();
    const existingPrimary = state.maps.find((m) => m.is_primary);

    if (existingPrimary) {
      const updatedMap: WikiMap = {
        ...existingPrimary,
        name: payload.name.trim() || existingPrimary.name,
        description: payload.description.trim(),
        image_url: payload.imageUrl,
        width: payload.width,
        height: payload.height,
        uploaded_by: user!.id,
        updated_at: now,
      };
      const nextState: LocalStoreState = {
        ...state,
        maps: state.maps.map((m) => (m.id === updatedMap.id ? updatedMap : m)),
        auditLogs: appendAudit(state, user!.id, "map.updated", "map", updatedMap.id, {
          name: updatedMap.name,
        }),
      };
      saveDemoStore(nextState);
      return { state: nextState, map: updatedMap };
    }

    const newMap: WikiMap = {
      id: newId("map"),
      name: payload.name.trim() || "Mapa do Mundo",
      description: payload.description.trim(),
      image_url: payload.imageUrl,
      width: payload.width,
      height: payload.height,
      is_primary: true,
      uploaded_by: user!.id,
      created_at: now,
      updated_at: now,
    };
    const nextState: LocalStoreState = {
      ...state,
      maps: [newMap, ...state.maps],
      auditLogs: appendAudit(state, user!.id, "map.uploaded", "map", newMap.id, {
        name: newMap.name,
      }),
    };
    saveDemoStore(nextState);
    return { state: nextState, map: newMap };
  },

  createPin(
    state: LocalStoreState,
    input: PinInput
  ): { state: LocalStoreState; pin: MapPin } {
    const user = getCurrentUser(state);
    if (!isActiveUser(user)) {
      throw new Error("Apenas usuários aprovados podem criar pins no mapa.");
    }
    const now = new Date().toISOString();
    const pin: MapPin = {
      id: newId("pin"),
      map_id: input.map_id,
      page_id: input.page_id,
      label: input.label.trim(),
      pin_type: input.pin_type,
      x: input.x,
      y: input.y,
      short_description: input.short_description.trim(),
      color: input.color,
      created_by: user!.id,
      updated_by: user!.id,
      created_at: now,
      updated_at: now,
      deleted_at: null,
      deleted_by: null,
    };
    const nextState: LocalStoreState = {
      ...state,
      pins: [...state.pins, pin],
      auditLogs: appendAudit(state, user!.id, "pin.created", "pin", pin.id, {
        label: pin.label,
      }),
    };
    saveDemoStore(nextState);
    return { state: nextState, pin };
  },

  updatePin(
    state: LocalStoreState,
    pinId: string,
    input: Partial<PinInput>
  ): { state: LocalStoreState; pin: MapPin } {
    const user = getCurrentUser(state);
    if (!isActiveUser(user)) {
      throw new Error("Sem permissão para editar pin.");
    }
    const existing = state.pins.find((p) => p.id === pinId);
    if (!existing) throw new Error("Pin não encontrado.");

    const updated: MapPin = {
      ...existing,
      ...input,
      label: input.label !== undefined ? input.label.trim() : existing.label,
      short_description:
        input.short_description !== undefined
          ? input.short_description.trim()
          : existing.short_description,
      updated_by: user!.id,
      updated_at: new Date().toISOString(),
    };
    const nextState: LocalStoreState = {
      ...state,
      pins: state.pins.map((p) => (p.id === pinId ? updated : p)),
      auditLogs: appendAudit(state, user!.id, "pin.updated", "pin", pinId, {
        label: updated.label,
      }),
    };
    saveDemoStore(nextState);
    return { state: nextState, pin: updated };
  },

  softDeletePin(state: LocalStoreState, pinId: string): LocalStoreState {
    const user = getCurrentUser(state);
    if (!canDeleteEntity(user)) {
      throw new Error("Apenas Mestres e Admins podem excluir pins.");
    }
    const existing = state.pins.find((p) => p.id === pinId);
    if (!existing) throw new Error("Pin não encontrado.");

    const nextState: LocalStoreState = {
      ...state,
      pins: state.pins.map((p) =>
        p.id === pinId
          ? { ...p, deleted_at: new Date().toISOString(), deleted_by: user!.id }
          : p
      ),
      auditLogs: appendAudit(state, user!.id, "pin.deleted", "pin", pinId, {
        label: existing.label,
      }),
    };
    saveDemoStore(nextState);
    return nextState;
  },

  restorePin(state: LocalStoreState, pinId: string): LocalStoreState {
    const user = getCurrentUser(state);
    if (!canDeleteEntity(user)) {
      throw new Error("Apenas Mestres e Admins podem restaurar pins.");
    }
    const existing = state.pins.find((p) => p.id === pinId);
    const nextState: LocalStoreState = {
      ...state,
      pins: state.pins.map((p) =>
        p.id === pinId ? { ...p, deleted_at: null, deleted_by: null } : p
      ),
      auditLogs: appendAudit(state, user!.id, "pin.restored", "pin", pinId, {
        label: existing?.label,
      }),
    };
    saveDemoStore(nextState);
    return nextState;
  },

  importObsidianBatch(
    state: LocalStoreState,
    items: ParsedObsidianFile[],
    conflictPolicy: "skip" | "update"
  ): { state: LocalStoreState; summary: { created: number; updated: number; skipped: number } } {
    const user = getCurrentUser(state);
    if (!canImportObsidian(user)) {
      throw new Error("Apenas Mestres e Admins podem importar Vault do Obsidian.");
    }

    let current = state;
    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const item of items) {
      const slug = item.input.slug || slugify(item.input.title);
      const existing = current.pages.find(
        (p) => p.slug === slug || p.title.toLowerCase() === item.input.title.toLowerCase()
      );
      if (existing) {
        if (conflictPolicy === "skip") {
          skipped += 1;
          continue;
        }
        current = this.updatePage(current, existing.id, item.input).state;
        updated += 1;
      } else {
        current = this.createPage(current, item.input).state;
        created += 1;
      }
    }

    // Second pass to cross-link newly imported pages
    let relinked = current.links;
    for (const p of current.pages) {
      if (p.deleted_at === null) {
        relinked = rebuildPageLinks(current.pages, relinked, p);
      }
    }

    const finalState: LocalStoreState = {
      ...current,
      links: relinked,
      auditLogs: appendAudit(current, user!.id, "obsidian.imported", "page", null, {
        created,
        updated,
        skipped,
      }),
    };
    saveDemoStore(finalState);
    return { state: finalState, summary: { created, updated, skipped } };
  },

  approveUser(state: LocalStoreState, userId: string, role?: UserRole): LocalStoreState {
    const actor = getCurrentUser(state);
    if (!canApproveUsers(actor)) {
      throw new Error("Apenas Mestres e Admins podem aprovar membros.");
    }
    const targetRole: UserRole =
      role && canAssignRoles(actor) ? role : "player";
    const now = new Date().toISOString();

    const nextProfiles = state.profiles.map((p) =>
      p.id === userId
        ? {
            ...p,
            status: "active" as UserStatus,
            role: targetRole,
            approved_by: actor!.id,
            approved_at: now,
          }
        : p
    );
    const target = nextProfiles.find((p) => p.id === userId);
    const nextState: LocalStoreState = {
      ...state,
      profiles: nextProfiles,
      auditLogs: appendAudit(state, actor!.id, "user.approved", "user", userId, {
        display_name: target?.display_name,
        role: targetRole,
      }),
    };
    saveDemoStore(nextState);
    return nextState;
  },

  changeUserRole(state: LocalStoreState, userId: string, role: UserRole): LocalStoreState {
    const actor = getCurrentUser(state);
    if (!canAssignRoles(actor)) {
      throw new Error("Apenas Administradores podem alterar cargos.");
    }
    const target = state.profiles.find((p) => p.id === userId);
    const nextProfiles = state.profiles.map((p) =>
      p.id === userId ? { ...p, role } : p
    );
    const nextState: LocalStoreState = {
      ...state,
      profiles: nextProfiles,
      auditLogs: appendAudit(state, actor!.id, "user.role_changed", "user", userId, {
        display_name: target?.display_name,
        old_role: target?.role,
        new_role: role,
      }),
    };
    saveDemoStore(nextState);
    return nextState;
  },

  setUserStatus(state: LocalStoreState, userId: string, status: UserStatus): LocalStoreState {
    const actor = getCurrentUser(state);
    if (!canAssignRoles(actor)) {
      throw new Error("Apenas Administradores podem revogar ou reativar membros.");
    }
    const target = state.profiles.find((p) => p.id === userId);
    const nextProfiles = state.profiles.map((p) =>
      p.id === userId ? { ...p, status } : p
    );
    const nextState: LocalStoreState = {
      ...state,
      profiles: nextProfiles,
      auditLogs: appendAudit(
        state,
        actor!.id,
        status === "revoked" ? "user.revoked" : "user.reactivated",
        "user",
        userId,
        { display_name: target?.display_name }
      ),
    };
    saveDemoStore(nextState);
    return nextState;
  },

  deleteUser(state: LocalStoreState, userId: string): LocalStoreState {
    const actor = getCurrentUser(state);
    if (!canAssignRoles(actor)) {
      throw new Error("Apenas Administradores podem excluir usuários.");
    }
    if (actor!.id === userId) {
      throw new Error("Você não pode excluir a própria conta.");
    }
    const target = state.profiles.find((p) => p.id === userId);
    if (!target) {
      throw new Error("Usuário não encontrado.");
    }
    const nextState: LocalStoreState = {
      ...state,
      profiles: state.profiles.filter((p) => p.id !== userId),
      spoilerAccess: state.spoilerAccess.filter((s) => s.user_id !== userId),
      auditLogs: appendAudit(
        state,
        actor!.id,
        "user.deleted",
        "user",
        userId,
        { display_name: target.display_name, email: target.email }
      ),
    };
    saveDemoStore(nextState);
    return nextState;
  },

  updateSettings(
    state: LocalStoreState,
    partial: Partial<Pick<WikiSettings, "world_name" | "description" | "logo_url" | "theme">>
  ): LocalStoreState {
    const actor = getCurrentUser(state);
    if (!canManageSettings(actor)) {
      throw new Error("Apenas Administradores podem alterar configurações da wiki.");
    }
    const nextState: LocalStoreState = {
      ...state,
      settings: {
        ...state.settings,
        ...partial,
        updated_at: new Date().toISOString(),
      },
      auditLogs: appendAudit(state, actor!.id, "settings.updated", "settings", null, partial),
    };
    saveDemoStore(nextState);
    return nextState;
  },

  regenerateInviteToken(state: LocalStoreState): { state: LocalStoreState; token: string } {
    const actor = getCurrentUser(state);
    if (!canManageSettings(actor)) {
      throw new Error("Apenas Administradores podem regenerar o link de convite.");
    }
    const token = newId("convite").replace("convite-", "");
    const nextState: LocalStoreState = {
      ...state,
      settings: {
        ...state.settings,
        invite_token: token,
        updated_at: new Date().toISOString(),
      },
      auditLogs: appendAudit(state, actor!.id, "settings.invite_rotated", "settings", null, {}),
    };
    saveDemoStore(nextState);
    return { state: nextState, token };
  },

  registerViaInvite(
    state: LocalStoreState,
    token: string,
    email: string,
    displayName: string
  ): LocalStoreState {
    if (token !== state.settings.invite_token) {
      throw new Error("Link de convite inválido ou expirado.");
    }
    const id = newId("demo-user");
    const newUser: UserProfile = {
      id,
      email: email.trim(),
      display_name: displayName.trim(),
      avatar_url: null,
      role: "player",
      status: "pending",
      approved_by: null,
      approved_at: null,
      created_at: new Date().toISOString(),
    };
    const nextState: LocalStoreState = {
      ...state,
      profiles: [...state.profiles, newUser],
      currentUserId: id,
    };
    saveDemoStore(nextState);
    return nextState;
  },

  createCategory(
    state: LocalStoreState,
    input: CategoryInput
  ): { state: LocalStoreState; category: WikiCategory } {
    const actor = getCurrentUser(state);
    if (!canManageCategories(actor)) {
      throw new Error("Apenas membros ativos podem criar categorias.");
    }
    const current = Array.isArray(state.categories)
      ? state.categories
      : DEFAULT_CATEGORIES;
    const id = makeUniqueCategoryId(
      input.label,
      current.map((c) => c.id)
    );
    const maxOrder = current.reduce((m, c) => Math.max(m, c.order), -1);
    const category = buildCategoryFromInput(id, input, maxOrder + 1);
    const nextCategories = [...current, category];
    const nextState: LocalStoreState = {
      ...state,
      categories: nextCategories,
      auditLogs: appendAudit(state, actor!.id, "category.created", "settings", null, {
        label: category.label,
        category_id: category.id,
      }),
    };
    saveDemoStore(nextState);
    return { state: nextState, category };
  },

  updateCategory(
    state: LocalStoreState,
    categoryId: string,
    input: CategoryInput
  ): { state: LocalStoreState; category: WikiCategory } {
    const actor = getCurrentUser(state);
    if (!canManageCategories(actor)) {
      throw new Error("Apenas membros ativos podem editar categorias.");
    }
    if (categoryId === UNCATEGORIZED_ID) {
      throw new Error("A categoria 'Sem categoria' não pode ser alterada.");
    }
    const current = Array.isArray(state.categories)
      ? state.categories
      : DEFAULT_CATEGORIES;
    const existing = current.find((c) => c.id === categoryId);
    if (!existing) {
      throw new Error("Categoria não encontrada.");
    }
    const updated = buildCategoryFromInput(categoryId, input, existing.order);
    const nextCategories = current.map((c) => (c.id === categoryId ? updated : c));
    const nextState: LocalStoreState = {
      ...state,
      categories: nextCategories,
      auditLogs: appendAudit(state, actor!.id, "category.updated", "settings", null, {
        label: updated.label,
        category_id: updated.id,
      }),
    };
    saveDemoStore(nextState);
    return { state: nextState, category: updated };
  },

  deleteCategory(state: LocalStoreState, categoryId: string): LocalStoreState {
    const actor = getCurrentUser(state);
    if (!canDeleteCategory(actor)) {
      throw new Error("Apenas Mestres e Administradores podem excluir categorias.");
    }
    if (categoryId === UNCATEGORIZED_ID) {
      throw new Error("A categoria 'Sem categoria' não pode ser excluída.");
    }
    const current = Array.isArray(state.categories)
      ? state.categories
      : DEFAULT_CATEGORIES;
    const target = current.find((c) => c.id === categoryId);
    if (!target) {
      throw new Error("Categoria não encontrada.");
    }

    const now = new Date().toISOString();
    let reassignedCount = 0;
    const nextPages = state.pages.map((p) => {
      if (p.category !== categoryId) return p;
      reassignedCount += 1;
      return {
        ...p,
        category: UNCATEGORIZED_ID,
        updated_at: now,
      };
    });

    const nextCategories = current.filter((c) => c.id !== categoryId);
    const nextState: LocalStoreState = {
      ...state,
      categories: nextCategories,
      pages: nextPages,
      auditLogs: appendAudit(state, actor!.id, "category.deleted", "settings", null, {
        label: target.label,
        category_id: categoryId,
        reassigned_to_uncategorized: reassignedCount,
      }),
    };
    saveDemoStore(nextState);
    return nextState;
  },

  updateUserProfile(
    state: LocalStoreState,
    targetUserId: string,
    input: ProfileUpdateInput
  ): LocalStoreState {
    const actor = getCurrentUser(state);
    if (!actor || !isActiveUser(actor)) {
      throw new Error("Apenas membros ativos podem editar perfis.");
    }
    if (actor.id !== targetUserId && !canAssignRoles(actor)) {
      throw new Error("Sem permissão para editar o perfil de outro membro.");
    }
    const nextProfiles = state.profiles.map((p) => {
      if (p.id !== targetUserId) return p;
      return {
        ...p,
        display_name: input.display_name?.trim() || p.display_name,
        avatar_url: input.avatar_url !== undefined ? input.avatar_url : p.avatar_url,
        profile_data:
          input.profile_data !== undefined ? input.profile_data : p.profile_data,
      };
    });
    const nextState: LocalStoreState = {
      ...state,
      profiles: nextProfiles,
      auditLogs: appendAudit(state, actor.id, "user.profile_updated", "user", targetUserId, {}),
    };
    saveDemoStore(nextState);
    return nextState;
  },

  getUserRevisionSummaries(
    state: LocalStoreState,
    userId: string
  ): RevisionSummaryMeta[] {
    return state.revisions
      .filter((r) => r.author_id === userId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((r) => ({
        id: r.id,
        page_id: r.page_id,
        version_number: r.version_number,
        title: r.title,
        change_note: r.change_note,
        author_id: r.author_id,
        created_at: r.created_at,
      }));
  },

  getProfileWallPosts(
    state: LocalStoreState,
    profileId: string
  ): ProfileWallPost[] {
    return (state.wallPosts ?? [])
      .filter((p) => p.profile_id === profileId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  createProfileWallPost(
    state: LocalStoreState,
    profileId: string,
    content: string
  ): { state: LocalStoreState; post: ProfileWallPost } {
    const actor = getCurrentUser(state);
    if (!actor || !isActiveUser(actor)) {
      throw new Error("Apenas membros ativos podem escrever no mural.");
    }
    const trimmed = content.trim();
    if (!trimmed) throw new Error("Escreva uma mensagem antes de enviar.");
    const now = new Date().toISOString();
    const post: ProfileWallPost = {
      id: newId("wall"),
      profile_id: profileId,
      author_id: actor.id,
      content: trimmed.slice(0, 1000),
      created_at: now,
      updated_at: now,
    };
    const nextState: LocalStoreState = {
      ...state,
      wallPosts: [post, ...(state.wallPosts ?? [])],
      auditLogs: appendAudit(state, actor.id, "profile.wall_posted", "user", profileId, {}),
    };
    saveDemoStore(nextState);
    return { state: nextState, post };
  },

  updateProfileWallPost(
    state: LocalStoreState,
    postId: string,
    content: string
  ): { state: LocalStoreState; post: ProfileWallPost } {
    const actor = getCurrentUser(state);
    if (!actor || !isActiveUser(actor)) {
      throw new Error("Sem permissão para editar este recado.");
    }
    const trimmed = content.trim();
    if (!trimmed) throw new Error("A mensagem não pode ficar vazia.");
    const list = state.wallPosts ?? [];
    const target = list.find((p) => p.id === postId);
    if (!target) throw new Error("Recado não encontrado.");
    if (target.author_id !== actor.id) {
      throw new Error("Apenas o autor pode editar este recado.");
    }
    const updated: ProfileWallPost = {
      ...target,
      content: trimmed.slice(0, 1000),
      updated_at: new Date().toISOString(),
    };
    const nextState: LocalStoreState = {
      ...state,
      wallPosts: list.map((p) => (p.id === postId ? updated : p)),
    };
    saveDemoStore(nextState);
    return { state: nextState, post: updated };
  },

  deleteProfileWallPost(
    state: LocalStoreState,
    postId: string,
    profileId: string
  ): LocalStoreState {
    const actor = getCurrentUser(state);
    if (!actor || !isActiveUser(actor)) {
      throw new Error("Sem permissão para excluir recados.");
    }
    const list = state.wallPosts ?? [];
    const target = list.find((p) => p.id === postId);
    if (!target) return state;
    const isStaff = actor.role === "admin" || actor.role === "gm";
    if (target.author_id !== actor.id && target.profile_id !== actor.id && !isStaff) {
      throw new Error("Sem permissão para excluir este recado.");
    }
    const nextState: LocalStoreState = {
      ...state,
      wallPosts: list.filter((p) => p.id !== postId),
      auditLogs: appendAudit(state, actor.id, "profile.wall_deleted", "user", profileId, {}),
    };
    saveDemoStore(nextState);
    return nextState;
  },
};
