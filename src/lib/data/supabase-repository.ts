import { createClient } from "@/lib/supabase/client";
import type {
  AuditEntityType,
  AuditLog,
  CategoryFieldSchema,
  CategoryInput,
  InfoboxData,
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
  UserProfileData,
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
  normalizeCategoryFields,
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

async function syncLinksForPage(
  page: WikiPage,
  allPages: WikiPage[]
): Promise<void> {
  const supabase = createClient();
  const extracted = extractAllPageWikilinks(page);

  await supabase.from("page_links").delete().eq("source_page_id", page.id);

  if (extracted.length > 0) {
    const lookup = buildPageCitationLookup(allPages);

    const rows = extracted.map((wl) => {
      const target = resolvePageCitation(wl.targetTitle, lookup);
      return {
        source_page_id: page.id,
        target_page_id: target?.id ?? null,
        target_title: wl.targetTitle,
      };
    });

    await supabase.from("page_links").insert(rows);
  }

  // Resolve dangling links targeting this page
  await supabase
    .from("page_links")
    .update({ target_page_id: page.id })
    .is("target_page_id", null)
    .ilike("target_title", page.title);
}

async function logAudit(
  actorId: string,
  action: string,
  entityType: AuditEntityType,
  entityId: string | null,
  metadata: Record<string, unknown> = {}
) {
  const supabase = createClient();
  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    metadata,
  });
}

async function resolveUniqueSlug(baseTitle: string, excludeId?: string): Promise<string> {
  const supabase = createClient();
  const base = slugify(baseTitle);
  const { data } = await supabase
    .from("pages")
    .select("id, slug")
    .ilike("slug", `${base}%`);

  const existing = (data ?? []) as { id: string; slug: string }[];
  let candidate = base;
  let n = 2;
  while (existing.some((r) => r.slug === candidate && r.id !== excludeId)) {
    candidate = `${base}-${n}`;
    n += 1;
  }
  return candidate;
}

const SYSTEM_CATEGORIES_SLUG = "__wiki_categories_config__";
const SYSTEM_PROFILES_STORE_SLUG = "__wiki_profiles_store__";
const SYSTEM_CONFIG_SLUGS = new Set([
  SYSTEM_CATEGORIES_SLUG,
  SYSTEM_PROFILES_STORE_SLUG,
]);
const LEGACY_SQL_CATEGORIES = new Set([
  "location",
  "character",
  "item",
  "faction",
  "event",
  "note",
  "other",
]);

interface DbCategoryRow {
  id: string;
  label: string;
  plural_label: string;
  title_placeholder: string;
  color: string;
  fields: CategoryFieldSchema[] | null;
  sort_order: number;
}

function mapDbRowToCategory(row: DbCategoryRow): WikiCategory {
  return {
    id: row.id,
    label: row.label,
    pluralLabel: row.plural_label || row.label,
    titlePlaceholder: row.title_placeholder || "Título da página",
    color: row.color || "#d97706",
    badgeClass: "border",
    fields: normalizeCategoryFields(Array.isArray(row.fields) ? row.fields : []),
    order: typeof row.sort_order === "number" ? row.sort_order : 0,
  };
}

function encodePageCategoryForDb(
  category: string,
  infoboxData: InfoboxData
): { sqlCategory: string; dbInfobox: Record<string, unknown> } {
  const effective = category.trim() || UNCATEGORIZED_ID;
  const sqlCategory = LEGACY_SQL_CATEGORIES.has(effective) ? effective : "other";
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(infoboxData ?? {})) {
    if (!k.startsWith("__")) {
      cleaned[k] = v;
    }
  }
  cleaned.__category_id = effective;
  return { sqlCategory, dbInfobox: cleaned };
}

function normalizePageFromDb(raw: WikiPage): WikiPage {
  const rawInfo = (raw.infobox_data ?? {}) as Record<string, unknown>;
  const overrideCat =
    typeof rawInfo.__category_id === "string" && rawInfo.__category_id.trim()
      ? rawInfo.__category_id.trim()
      : null;

  const cleanedInfo: InfoboxData = {};
  for (const [k, v] of Object.entries(rawInfo)) {
    if (!k.startsWith("__")) {
      cleanedInfo[k] = v as string | InfoboxData["custom_fields"];
    }
  }

  return {
    ...raw,
    category: overrideCat ?? raw.category,
    infobox_data: cleanedInfo,
  };
}

async function saveCategoriesFallbackRow(
  actorId: string,
  categories: WikiCategory[]
): Promise<void> {
  const supabase = createClient();
  const payloadJson = JSON.stringify(categories);
  const { data: existing } = await supabase
    .from("pages")
    .select("id")
    .eq("slug", SYSTEM_CATEGORIES_SLUG)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase
      .from("pages")
      .update({
        content_md: payloadJson,
        updated_by: actorId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("pages").insert({
      id: crypto.randomUUID(),
      slug: SYSTEM_CATEGORIES_SLUG,
      title: "__system_categories__",
      folder_path: "/",
      category: "other",
      content_md: payloadJson,
      summary: "",
      infobox_data: {},
      tags: [],
      is_spoiler: false,
      created_by: actorId,
      updated_by: actorId,
    });
    if (error) throw new Error(error.message);
  }
}

interface ProfilesFallbackStore {
  profilesData: Record<string, UserProfileData>;
  wallPosts: ProfileWallPost[];
}

function parseProfilesFallbackStore(storePage?: WikiPage): ProfilesFallbackStore {
  if (!storePage?.content_md) return { profilesData: {}, wallPosts: [] };
  try {
    const parsed = JSON.parse(storePage.content_md) as Partial<ProfilesFallbackStore>;
    return {
      profilesData:
        parsed.profilesData && typeof parsed.profilesData === "object"
          ? parsed.profilesData
          : {},
      wallPosts: Array.isArray(parsed.wallPosts) ? parsed.wallPosts : [],
    };
  } catch {
    return { profilesData: {}, wallPosts: [] };
  }
}

async function readProfilesFallbackStoreFromDb(): Promise<ProfilesFallbackStore> {
  const supabase = createClient();
  const { data } = await supabase
    .from("pages")
    .select("content_md")
    .eq("slug", SYSTEM_PROFILES_STORE_SLUG)
    .maybeSingle();
  if (!data?.content_md) return { profilesData: {}, wallPosts: [] };
  try {
    const parsed = JSON.parse(String(data.content_md)) as Partial<ProfilesFallbackStore>;
    return {
      profilesData:
        parsed.profilesData && typeof parsed.profilesData === "object"
          ? parsed.profilesData
          : {},
      wallPosts: Array.isArray(parsed.wallPosts) ? parsed.wallPosts : [],
    };
  } catch {
    return { profilesData: {}, wallPosts: [] };
  }
}

async function writeProfilesFallbackStoreToDb(
  actorId: string,
  store: ProfilesFallbackStore
): Promise<void> {
  const supabase = createClient();
  const payloadJson = JSON.stringify(store);
  const { data: existing } = await supabase
    .from("pages")
    .select("id")
    .eq("slug", SYSTEM_PROFILES_STORE_SLUG)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase
      .from("pages")
      .update({
        content_md: payloadJson,
        updated_by: actorId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("pages").insert({
      id: crypto.randomUUID(),
      slug: SYSTEM_PROFILES_STORE_SLUG,
      title: "__system_profiles__",
      folder_path: "/",
      category: "other",
      content_md: payloadJson,
      summary: "",
      infobox_data: {},
      tags: [],
      is_spoiler: false,
      created_by: actorId,
      updated_by: actorId,
    });
    if (error) throw new Error(error.message);
  }
}

function isMissingColumnOrTableError(message: string | undefined): boolean {
  const m = (message ?? "").toLowerCase();
  return (
    m.includes("does not exist") ||
    m.includes("could not find") ||
    m.includes("schema cache")
  );
}

function parseFallbackCategories(configPage?: WikiPage): WikiCategory[] | null {
  if (!configPage?.content_md) return null;
  try {
    const parsed = JSON.parse(configPage.content_md);
    if (!Array.isArray(parsed)) return null;
    return parsed
      .filter((c): c is WikiCategory => Boolean(c && typeof c.id === "string" && typeof c.label === "string"))
      .map((c, idx) => ({
        id: c.id,
        label: c.label,
        pluralLabel: c.pluralLabel || c.label,
        titlePlaceholder: c.titlePlaceholder || "Título da página",
        color: c.color || "#d97706",
        badgeClass: "border",
        fields: normalizeCategoryFields(c.fields),
        order: typeof c.order === "number" ? c.order : idx,
      }));
  } catch {
    return null;
  }
}

export const supabaseRepository = {
  async fetchWorkspace() {
    const supabase = createClient();
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();

    if (!authUser) {
      return {
        currentUser: null,
        settings: null,
        categories: DEFAULT_CATEGORIES,
        profiles: [] as UserProfile[],
        pages: [] as WikiPage[],
        deletedPages: [] as WikiPage[],
        links: [] as PageLink[],
        spoilerAccess: [] as PageSpoilerAccess[],
        maps: [] as WikiMap[],
        pins: [] as MapPin[],
        deletedPins: [] as MapPin[],
        auditLogs: [] as AuditLog[],
        auditLogsTotalCount: 0,
      };
    }

    const { data: currentProfile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", authUser.id)
      .single();

    const profile = (currentProfile as UserProfile | null) ?? null;

    if (!profile || profile.status !== "active") {
      return {
        currentUser: profile,
        settings: null,
        categories: DEFAULT_CATEGORIES,
        profiles: profile ? [profile] : [],
        pages: [] as WikiPage[],
        deletedPages: [] as WikiPage[],
        links: [] as PageLink[],
        spoilerAccess: [] as PageSpoilerAccess[],
        maps: [] as WikiMap[],
        pins: [] as MapPin[],
        deletedPins: [] as MapPin[],
        auditLogs: [] as AuditLog[],
        auditLogsTotalCount: 0,
      };
    }

    const isStaffUser = profile.role === "admin" || profile.role === "gm";

    const [
      settingsRes,
      categoriesRes,
      profilesRes,
      pagesRes,
      linksRes,
      spoilerRes,
      mapsRes,
      pinsRes,
      logsRes,
    ] = await Promise.all([
      supabase.from("wiki_settings").select("*").eq("id", 1).single(),
      supabase.from("wiki_categories").select("*").order("sort_order", { ascending: true }),
      supabase.from("profiles").select("*").order("created_at", { ascending: true }),
      supabase.from("pages").select("*").order("updated_at", { ascending: false }),
      supabase.from("page_links").select("*"),
      supabase.from("page_spoiler_access").select("*"),
      supabase.from("maps").select("*").order("created_at", { ascending: false }),
      supabase.from("map_pins").select("*").order("created_at", { ascending: true }),
      isStaffUser
        ? supabase
            .from("audit_logs")
            .select("*", { count: "exact" })
            .order("created_at", { ascending: false })
            .limit(150)
        : Promise.resolve({ data: [] as AuditLog[], count: 0 }),
    ]);

    const rawPages = (pagesRes.data ?? []) as WikiPage[];
    const systemConfigPage = rawPages.find((p) => p.slug === SYSTEM_CATEGORIES_SLUG);
    const profilesStorePage = rawPages.find((p) => p.slug === SYSTEM_PROFILES_STORE_SLUG);
    const profilesFallback = parseProfilesFallbackStore(profilesStorePage);
    const allPages = rawPages
      .filter((p) => !SYSTEM_CONFIG_SLUGS.has(p.slug))
      .map(normalizePageFromDb);
    const allPins = (pinsRes.data ?? []) as MapPin[];

    const mergedProfiles = ((profilesRes.data ?? []) as UserProfile[]).map((p) => {
      const dbData =
        p.profile_data && typeof p.profile_data === "object" ? p.profile_data : undefined;
      const fbData = profilesFallback.profilesData[p.id];
      const mergedData: UserProfileData =
        dbData && Object.keys(dbData).length > 0 ? dbData : fbData ?? {};
      return { ...p, profile_data: mergedData };
    });
    const mergedCurrentProfile =
      mergedProfiles.find((p) => p.id === profile.id) ?? {
        ...profile,
        profile_data:
          profile.profile_data && Object.keys(profile.profile_data).length > 0
            ? profile.profile_data
            : profilesFallback.profilesData[profile.id] ?? {},
      };

    let categories: WikiCategory[];
    if (!categoriesRes.error && Array.isArray(categoriesRes.data)) {
      categories = (categoriesRes.data as DbCategoryRow[]).map(mapDbRowToCategory);
    } else {
      categories =
        parseFallbackCategories(systemConfigPage) ??
        DEFAULT_CATEGORIES.map((c) => ({ ...c, fields: [...c.fields] }));
    }

    // Resolve signed URLs for private wiki-assets bucket paths if stored as storage path
    const maps = await Promise.all(
      ((mapsRes.data ?? []) as WikiMap[]).map(async (m) => {
        if (m.image_url && !m.image_url.startsWith("http") && !m.image_url.startsWith("data:")) {
          const { data } = await supabase.storage
            .from("wiki-assets")
            .createSignedUrl(m.image_url, 60 * 60 * 4);
          return { ...m, image_url: data?.signedUrl ?? m.image_url };
        }
        return m;
      })
    );

    return {
      currentUser: mergedCurrentProfile,
      settings: (settingsRes.data as WikiSettings | null) ?? null,
      categories,
      profiles: mergedProfiles,
      pages: allPages.filter((p) => p.deleted_at === null),
      deletedPages: isStaffUser ? allPages.filter((p) => p.deleted_at !== null) : [],
      links: (linksRes.data ?? []) as PageLink[],
      spoilerAccess: (spoilerRes.data ?? []) as PageSpoilerAccess[],
      maps,
      pins: allPins.filter((p) => p.deleted_at === null),
      deletedPins: isStaffUser ? allPins.filter((p) => p.deleted_at !== null) : [],
      auditLogs: (logsRes.data ?? []) as AuditLog[],
      auditLogsTotalCount:
        typeof logsRes.count === "number"
          ? logsRes.count
          : (logsRes.data ?? []).length,
    };
  },

  async fetchMoreAuditLogs(
    offset: number,
    limit = 150
  ): Promise<{ logs: AuditLog[]; totalCount: number }> {
    const supabase = createClient();
    const { data, count, error } = await supabase
      .from("audit_logs")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) throw new Error(error.message);
    return {
      logs: (data ?? []) as AuditLog[],
      totalCount: typeof count === "number" ? count : offset + (data?.length ?? 0),
    };
  },

  async fetchRevisions(pageId: string): Promise<PageRevision[]> {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("page_revisions")
      .select("*")
      .eq("page_id", pageId)
      .order("version_number", { ascending: false });

    if (error) throw new Error(error.message);
    return (data ?? []) as PageRevision[];
  },

  async createPage(
    actorId: string,
    input: PageInput,
    existingPages: WikiPage[]
  ): Promise<WikiPage> {
    const supabase = createClient();
    const pageId = crypto.randomUUID();
    const slug = await resolveUniqueSlug(input.slug || input.title);
    const normalizedTags = Array.from(
      new Set(input.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))
    );

    const { sqlCategory, dbInfobox } = encodePageCategoryForDb(
      input.category,
      input.infobox_data
    );

    const { error: insertError } = await supabase
      .from("pages")
      .insert({
        id: pageId,
        slug,
        title: input.title.trim(),
        folder_path: normalizeFolderPath(input.folder_path),
        category: sqlCategory,
        content_md: input.content_md,
        summary: input.summary.trim(),
        cover_image_url: input.cover_image_url,
        infobox_data: dbInfobox,
        tags: normalizedTags,
        is_spoiler: input.is_spoiler,
        created_by: actorId,
        updated_by: actorId,
      });

    if (insertError) throw new Error(insertError.message || "Falha ao criar página.");

    const { data, error: selectError } = await supabase
      .from("pages")
      .select("*")
      .eq("id", pageId)
      .single();

    if (selectError || !data) {
      throw new Error(selectError?.message ?? "Falha ao carregar página criada.");
    }
    const page = normalizePageFromDb(data as WikiPage);

    await supabase.from("page_revisions").insert({
      page_id: page.id,
      version_number: 1,
      title: page.title,
      content_md: page.content_md,
      infobox_data: page.infobox_data,
      tags: page.tags,
      change_note: input.change_note?.trim() || "Criação da página",
      author_id: actorId,
    });

    await syncLinksForPage(page, [page, ...existingPages]);
    await logAudit(actorId, "page.created", "page", page.id, {
      title: page.title,
      is_spoiler: page.is_spoiler,
    });

    return page;
  },

  async updatePage(
    actorId: string,
    pageId: string,
    input: PageInput,
    existingPages: WikiPage[],
    auditAction: "page.updated" | "page.reverted" = "page.updated"
  ): Promise<WikiPage> {
    const supabase = createClient();
    const normalizedTags = Array.from(
      new Set(input.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))
    );

    const { sqlCategory, dbInfobox } = encodePageCategoryForDb(
      input.category,
      input.infobox_data
    );

    const { data, error } = await supabase
      .from("pages")
      .update({
        title: input.title.trim(),
        folder_path: normalizeFolderPath(input.folder_path),
        category: sqlCategory,
        content_md: input.content_md,
        summary: input.summary.trim(),
        cover_image_url: input.cover_image_url,
        infobox_data: dbInfobox,
        tags: normalizedTags,
        is_spoiler: input.is_spoiler,
        updated_by: actorId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", pageId)
      .select("*")
      .single();

    if (error || !data) throw new Error(error?.message ?? "Falha ao salvar página.");
    const page = normalizePageFromDb(data as WikiPage);

    const { data: latestRev } = await supabase
      .from("page_revisions")
      .select("version_number")
      .eq("page_id", pageId)
      .order("version_number", { ascending: false })
      .limit(1);

    const nextVersion =
      ((latestRev?.[0] as { version_number: number } | undefined)?.version_number ?? 0) + 1;

    await supabase.from("page_revisions").insert({
      page_id: pageId,
      version_number: nextVersion,
      title: page.title,
      content_md: page.content_md,
      infobox_data: page.infobox_data,
      tags: page.tags,
      change_note: input.change_note?.trim() || "Edição de conteúdo",
      author_id: actorId,
    });

    await syncLinksForPage(page, existingPages);
    await logAudit(actorId, auditAction, "page", pageId, {
      title: page.title,
      version: nextVersion,
    });

    return page;
  },

  async softDeletePage(actorId: string, pageId: string, title: string) {
    const supabase = createClient();
    const { error } = await supabase
      .from("pages")
      .update({ deleted_at: new Date().toISOString(), deleted_by: actorId })
      .eq("id", pageId);
    if (error) throw new Error(error.message);
    await logAudit(actorId, "page.deleted", "page", pageId, { title });
  },

  async restorePage(actorId: string, pageId: string, title: string) {
    const supabase = createClient();
    const { error } = await supabase
      .from("pages")
      .update({ deleted_at: null, deleted_by: null })
      .eq("id", pageId);
    if (error) throw new Error(error.message);
    await logAudit(actorId, "page.restored", "page", pageId, { title });
  },

  async movePageToFolder(
    actorId: string,
    pageId: string,
    targetFolderPath: string,
    title?: string
  ) {
    const supabase = createClient();
    const normalized = normalizeFolderPath(targetFolderPath);
    const { error } = await supabase
      .from("pages")
      .update({
        folder_path: normalized,
        updated_by: actorId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", pageId);
    if (error) throw new Error(error.message);
    await logAudit(actorId, "page.updated", "page", pageId, {
      title,
      folder_path: normalized,
    });
  },

  async moveFolder(
    actorId: string,
    sourceFolderPath: string,
    targetParentPath: string,
    allPages: WikiPage[]
  ): Promise<number> {
    const newFolderPath = computeMovedFolderPath(
      sourceFolderPath,
      targetParentPath
    );
    if (!newFolderPath) return 0;

    const updates = allPages
      .map((p) => {
        const nextPath = remapPageFolderPath(
          p.folder_path,
          sourceFolderPath,
          newFolderPath
        );
        return nextPath ? { page: p, nextPath } : null;
      })
      .filter((x): x is { page: WikiPage; nextPath: string } => x !== null);

    if (updates.length === 0) return 0;

    const supabase = createClient();
    const now = new Date().toISOString();

    await Promise.all(
      updates.map(async ({ page, nextPath }) => {
        const { error } = await supabase
          .from("pages")
          .update({
            folder_path: nextPath,
            updated_by: actorId,
            updated_at: now,
          })
          .eq("id", page.id);
        if (error) throw new Error(error.message);
      })
    );

    await logAudit(actorId, "page.updated", "page", null, {
      moved_folder: sourceFolderPath,
      to: newFolderPath,
      count: updates.length,
    });

    return updates.length;
  },

  async deleteFolder(
    actorId: string,
    folderPath: string,
    allPages: WikiPage[]
  ): Promise<number> {
    const normalized = normalizeFolderPath(folderPath);
    if (normalized === "/") return 0;

    const affected = allPages.filter((p) =>
      isPathInsideFolder(p.folder_path, normalized)
    );
    if (affected.length === 0) return 0;

    const supabase = createClient();
    const now = new Date().toISOString();

    await Promise.all(
      affected.map(async (page) => {
        const { error } = await supabase
          .from("pages")
          .update({
            folder_path: "/",
            updated_by: actorId,
            updated_at: now,
          })
          .eq("id", page.id);
        if (error) throw new Error(error.message);
      })
    );

    await logAudit(actorId, "page.updated", "page", null, {
      deleted_folder: normalized,
      moved_to_root: affected.length,
    });

    return affected.length;
  },

  async setSpoilerAccess(actorId: string, pageId: string, userIds: string[]) {
    const supabase = createClient();
    await supabase.from("page_spoiler_access").delete().eq("page_id", pageId);
    if (userIds.length > 0) {
      const { error } = await supabase.from("page_spoiler_access").insert(
        userIds.map((uid) => ({
          page_id: pageId,
          user_id: uid,
          granted_by: actorId,
        }))
      );
      if (error) throw new Error(error.message);
    }
    await logAudit(actorId, "page.spoiler_access_changed", "page", pageId, {
      authorized_count: userIds.length,
    });
  },

  async uploadAsset(
    blob: Blob,
    folder: "maps" | "covers" | "articles" | "avatars" | "banners",
    mimeType = "image/webp"
  ): Promise<string> {
    const supabase = createClient();
    const ext = mimeType === "image/gif" ? "gif" : "webp";
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage
      .from("wiki-assets")
      .upload(path, blob, { contentType: mimeType, upsert: false });
    if (error) throw new Error(error.message);
    return path;
  },

  async upsertPrimaryMap(
    actorId: string,
    existingMapId: string | null,
    payload: {
      name: string;
      description: string;
      storagePathOrUrl: string;
      width: number;
      height: number;
    }
  ) {
    const supabase = createClient();
    if (existingMapId) {
      const { error } = await supabase
        .from("maps")
        .update({
          name: payload.name,
          description: payload.description,
          image_url: payload.storagePathOrUrl,
          width: payload.width,
          height: payload.height,
          uploaded_by: actorId,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingMapId);
      if (error) throw new Error(error.message);
      await logAudit(actorId, "map.updated", "map", existingMapId, {
        name: payload.name,
      });
    } else {
      const { data, error } = await supabase
        .from("maps")
        .insert({
          name: payload.name,
          description: payload.description,
          image_url: payload.storagePathOrUrl,
          width: payload.width,
          height: payload.height,
          is_primary: true,
          uploaded_by: actorId,
        })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      await logAudit(actorId, "map.uploaded", "map", data.id, {
        name: payload.name,
      });
    }
  },

  async createPin(actorId: string, input: PinInput): Promise<MapPin> {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("map_pins")
      .insert({
        ...input,
        created_by: actorId,
        updated_by: actorId,
      })
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message ?? "Falha ao criar pin.");
    await logAudit(actorId, "pin.created", "pin", data.id, { label: input.label });
    return data as MapPin;
  },

  async updatePin(actorId: string, pinId: string, input: Partial<PinInput>) {
    const supabase = createClient();
    const { error } = await supabase
      .from("map_pins")
      .update({
        ...input,
        updated_by: actorId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", pinId);
    if (error) throw new Error(error.message);
    await logAudit(actorId, "pin.updated", "pin", pinId, {
      label: input.label,
    });
  },

  async softDeletePin(actorId: string, pinId: string, label: string) {
    const supabase = createClient();
    const { error } = await supabase
      .from("map_pins")
      .update({ deleted_at: new Date().toISOString(), deleted_by: actorId })
      .eq("id", pinId);
    if (error) throw new Error(error.message);
    await logAudit(actorId, "pin.deleted", "pin", pinId, { label });
  },

  async restorePin(actorId: string, pinId: string, label: string) {
    const supabase = createClient();
    const { error } = await supabase
      .from("map_pins")
      .update({ deleted_at: null, deleted_by: null })
      .eq("id", pinId);
    if (error) throw new Error(error.message);
    await logAudit(actorId, "pin.restored", "pin", pinId, { label });
  },

  async importObsidianBatch(
    actorId: string,
    items: ParsedObsidianFile[],
    existingPages: WikiPage[],
    conflictPolicy: "skip" | "update"
  ) {
    let created = 0;
    let updated = 0;
    let skipped = 0;
    const pool = [...existingPages];

    for (const item of items) {
      const slug = item.input.slug || slugify(item.input.title);
      const match = pool.find(
        (p) => p.slug === slug || p.title.toLowerCase() === item.input.title.toLowerCase()
      );
      if (match) {
        if (conflictPolicy === "skip") {
          skipped += 1;
          continue;
        }
        const saved = await this.updatePage(actorId, match.id, item.input, pool);
        const idx = pool.findIndex((p) => p.id === match.id);
        if (idx >= 0) pool[idx] = saved;
        updated += 1;
      } else {
        const saved = await this.createPage(actorId, item.input, pool);
        pool.push(saved);
        created += 1;
      }
    }

    // Second pass links across newly created pages
    for (const p of pool) {
      await syncLinksForPage(p, pool);
    }

    await logAudit(actorId, "obsidian.imported", "page", null, {
      created,
      updated,
      skipped,
    });

    return { created, updated, skipped };
  },

  async approveUser(actorId: string, userId: string, role?: UserRole) {
    const supabase = createClient();
    const payload: Record<string, unknown> = {
      status: "active",
      approved_by: actorId,
      approved_at: new Date().toISOString(),
    };
    if (role) payload.role = role;

    const { error } = await supabase.from("profiles").update(payload).eq("id", userId);
    if (error) throw new Error(error.message);
    await logAudit(actorId, "user.approved", "user", userId, { role: role ?? "player" });
  },

  async changeUserRole(actorId: string, userId: string, role: UserRole) {
    const supabase = createClient();
    const { error } = await supabase.from("profiles").update({ role }).eq("id", userId);
    if (error) throw new Error(error.message);
    await logAudit(actorId, "user.role_changed", "user", userId, { new_role: role });
  },

  async setUserStatus(actorId: string, userId: string, status: UserStatus) {
    const supabase = createClient();
    const { error } = await supabase.from("profiles").update({ status }).eq("id", userId);
    if (error) throw new Error(error.message);
    await logAudit(
      actorId,
      status === "revoked" ? "user.revoked" : "user.reactivated",
      "user",
      userId,
      {}
    );
  },

  async deleteUser(
    actorId: string,
    userId: string,
    metadata?: { display_name?: string; email?: string }
  ) {
    if (actorId === userId) {
      throw new Error("Você não pode excluir a própria conta.");
    }
    const supabase = createClient();
    const { error } = await supabase.rpc("admin_delete_user", {
      target_user_id: userId,
    });
    if (error) {
      const msg = error.message || "";
      if (
        msg.toLowerCase().includes("admin_delete_user") &&
        (msg.toLowerCase().includes("could not find") ||
          msg.toLowerCase().includes("does not exist"))
      ) {
        throw new Error(
          "A função admin_delete_user ainda não foi criada no Supabase. Execute supabase/migrations/004_admin_delete_user.sql no SQL Editor do Supabase."
        );
      }
      throw new Error(msg || "Falha ao excluir usuário.");
    }
    await logAudit(actorId, "user.deleted", "user", userId, {
      display_name: metadata?.display_name ?? null,
      email: metadata?.email ?? null,
    });
  },

  async updateSettings(
    actorId: string,
    partial: Partial<Pick<WikiSettings, "world_name" | "description" | "logo_url" | "theme">>
  ) {
    const supabase = createClient();
    const { error } = await supabase
      .from("wiki_settings")
      .update({ ...partial, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) throw new Error(error.message);
    await logAudit(actorId, "settings.updated", "settings", null, partial);
  },

  async regenerateInviteToken(actorId: string): Promise<string> {
    const supabase = createClient();
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const token = Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    const { error } = await supabase
      .from("wiki_settings")
      .update({ invite_token: token, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) throw new Error(error.message);
    await logAudit(actorId, "settings.invite_rotated", "settings", null, {});
    return token;
  },

  async validateInviteToken(
    token: string
  ): Promise<{ valid: boolean; world_name: string | null; description: string | null }> {
    const supabase = createClient();
    const { data, error } = await supabase.rpc("validate_invite_token", {
      token_input: token,
    });
    if (error || !data || !Array.isArray(data) || data.length === 0) {
      return { valid: false, world_name: null, description: null };
    }
    return data[0] as {
      valid: boolean;
      world_name: string | null;
      description: string | null;
    };
  },

  async hasAnyProfiles(): Promise<boolean> {
    const supabase = createClient();
    const { data } = await supabase.rpc("has_any_profiles");
    return Boolean(data);
  },

  async createCategory(
    actorId: string,
    input: CategoryInput,
    currentCategories: WikiCategory[]
  ): Promise<WikiCategory> {
    const supabase = createClient();
    const id = makeUniqueCategoryId(
      input.label,
      currentCategories.map((c) => c.id)
    );
    const maxOrder = currentCategories.reduce((m, c) => Math.max(m, c.order), -1);
    const category = buildCategoryFromInput(id, input, maxOrder + 1);

    const { error } = await supabase.from("wiki_categories").insert({
      id: category.id,
      label: category.label,
      plural_label: category.pluralLabel,
      title_placeholder: category.titlePlaceholder,
      color: category.color,
      fields: category.fields,
      sort_order: category.order,
      created_by: actorId,
    });

    if (error) {
      await saveCategoriesFallbackRow(actorId, [...currentCategories, category]);
    }

    await logAudit(actorId, "category.created", "settings", null, {
      category_id: category.id,
      label: category.label,
    });
    return category;
  },

  async updateCategory(
    actorId: string,
    categoryId: string,
    input: CategoryInput,
    currentCategories: WikiCategory[]
  ): Promise<WikiCategory> {
    if (categoryId === UNCATEGORIZED_ID) {
      throw new Error("A categoria 'Sem categoria' não pode ser alterada.");
    }
    const existing = currentCategories.find((c) => c.id === categoryId);
    const updated = buildCategoryFromInput(
      categoryId,
      input,
      existing?.order ?? currentCategories.length
    );

    const supabase = createClient();
    const { error } = await supabase
      .from("wiki_categories")
      .upsert({
        id: updated.id,
        label: updated.label,
        plural_label: updated.pluralLabel,
        title_placeholder: updated.titlePlaceholder,
        color: updated.color,
        fields: updated.fields,
        sort_order: updated.order,
        updated_at: new Date().toISOString(),
      });

    if (error) {
      const next = currentCategories.some((c) => c.id === categoryId)
        ? currentCategories.map((c) => (c.id === categoryId ? updated : c))
        : [...currentCategories, updated];
      await saveCategoriesFallbackRow(actorId, next);
    }

    await logAudit(actorId, "category.updated", "settings", null, {
      category_id: updated.id,
      label: updated.label,
    });
    return updated;
  },

  async deleteCategory(
    actorId: string,
    actorRole: UserRole,
    categoryId: string,
    currentCategories: WikiCategory[],
    allPages: WikiPage[]
  ): Promise<void> {
    if (actorRole !== "admin" && actorRole !== "gm") {
      throw new Error("Apenas Mestres e Administradores podem excluir categorias.");
    }
    if (categoryId === UNCATEGORIZED_ID) {
      throw new Error("A categoria 'Sem categoria' não pode ser excluída.");
    }

    const supabase = createClient();
    const target = currentCategories.find((c) => c.id === categoryId);

    const { error: deleteErr } = await supabase
      .from("wiki_categories")
      .delete()
      .eq("id", categoryId);

    if (deleteErr) {
      const next = currentCategories.filter((c) => c.id !== categoryId);
      await saveCategoriesFallbackRow(actorId, next);
    }

    // Reatribui as páginas existentes desta categoria para "Sem categoria" (uncategorized) sem excluí-las
    const affectedPages = allPages.filter((p) => p.category === categoryId);
    const now = new Date().toISOString();

    await Promise.all(
      affectedPages.map(async (page) => {
        const { sqlCategory, dbInfobox } = encodePageCategoryForDb(
          UNCATEGORIZED_ID,
          page.infobox_data
        );
        await supabase
          .from("pages")
          .update({
            category: sqlCategory,
            infobox_data: dbInfobox,
            updated_at: now,
          })
          .eq("id", page.id);
      })
    );

    await logAudit(actorId, "category.deleted", "settings", null, {
      category_id: categoryId,
      label: target?.label ?? categoryId,
      reassigned_to_uncategorized: affectedPages.length,
    });
  },

  async updateUserProfile(
    actorId: string,
    targetUserId: string,
    input: ProfileUpdateInput
  ): Promise<UserProfileData | undefined> {
    const supabase = createClient();
    const baseUpdate: Record<string, unknown> = {};
    if (typeof input.display_name === "string" && input.display_name.trim()) {
      baseUpdate.display_name = input.display_name.trim();
    }
    if (input.avatar_url !== undefined) {
      baseUpdate.avatar_url = input.avatar_url ? input.avatar_url.trim() : null;
    }

    const fullUpdate: Record<string, unknown> = { ...baseUpdate };
    if (input.profile_data !== undefined) {
      fullUpdate.profile_data = input.profile_data;
    }

    const { error } = await supabase
      .from("profiles")
      .update(fullUpdate)
      .eq("id", targetUserId);

    if (error) {
      if (
        input.profile_data !== undefined &&
        isMissingColumnOrTableError(error.message)
      ) {
        if (Object.keys(baseUpdate).length > 0) {
          const { error: baseErr } = await supabase
            .from("profiles")
            .update(baseUpdate)
            .eq("id", targetUserId);
          if (baseErr) throw new Error(baseErr.message);
        }
        const store = await readProfilesFallbackStoreFromDb();
        store.profilesData[targetUserId] = input.profile_data;
        await writeProfilesFallbackStoreToDb(actorId, store);
      } else {
        throw new Error(error.message || "Falha ao atualizar perfil.");
      }
    }

    await logAudit(actorId, "user.profile_updated", "user", targetUserId, {
      display_name: baseUpdate.display_name ?? undefined,
    });
    return input.profile_data;
  },

  async fetchUserRevisionSummaries(
    userId: string
  ): Promise<RevisionSummaryMeta[]> {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("page_revisions")
      .select("id, page_id, version_number, title, change_note, author_id, created_at")
      .eq("author_id", userId)
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) return [];
    return (data ?? []) as RevisionSummaryMeta[];
  },

  async fetchProfileWallPosts(profileId: string): Promise<ProfileWallPost[]> {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("profile_wall_posts")
      .select("*")
      .eq("profile_id", profileId)
      .order("created_at", { ascending: false });

    if (error) {
      if (isMissingColumnOrTableError(error.message)) {
        const store = await readProfilesFallbackStoreFromDb();
        return store.wallPosts
          .filter((post) => post.profile_id === profileId)
          .sort((a, b) => b.created_at.localeCompare(a.created_at));
      }
      throw new Error(error.message);
    }
    return (data ?? []) as ProfileWallPost[];
  },

  async createProfileWallPost(
    actorId: string,
    profileId: string,
    content: string
  ): Promise<ProfileWallPost> {
    const trimmed = content.trim();
    if (!trimmed) throw new Error("Escreva uma mensagem antes de enviar.");
    if (trimmed.length > 1000) {
      throw new Error("A mensagem pode ter no máximo 1000 caracteres.");
    }

    const supabase = createClient();
    const { data, error } = await supabase
      .from("profile_wall_posts")
      .insert({
        profile_id: profileId,
        author_id: actorId,
        content: trimmed,
      })
      .select("*")
      .single();

    if (error) {
      if (isMissingColumnOrTableError(error.message)) {
        const now = new Date().toISOString();
        const post: ProfileWallPost = {
          id: crypto.randomUUID(),
          profile_id: profileId,
          author_id: actorId,
          content: trimmed,
          created_at: now,
          updated_at: now,
        };
        const store = await readProfilesFallbackStoreFromDb();
        store.wallPosts = [post, ...store.wallPosts];
        await writeProfilesFallbackStoreToDb(actorId, store);
        await logAudit(actorId, "profile.wall_posted", "user", profileId, {});
        return post;
      }
      throw new Error(error.message || "Falha ao publicar no mural.");
    }

    await logAudit(actorId, "profile.wall_posted", "user", profileId, {});
    return data as ProfileWallPost;
  },

  async updateProfileWallPost(
    actorId: string,
    postId: string,
    content: string
  ): Promise<ProfileWallPost> {
    const trimmed = content.trim();
    if (!trimmed) throw new Error("A mensagem não pode ficar vazia.");
    if (trimmed.length > 1000) {
      throw new Error("A mensagem pode ter no máximo 1000 caracteres.");
    }

    const supabase = createClient();
    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from("profile_wall_posts")
      .update({ content: trimmed, updated_at: now })
      .eq("id", postId)
      .select("*")
      .single();

    if (error) {
      if (isMissingColumnOrTableError(error.message)) {
        const store = await readProfilesFallbackStoreFromDb();
        const idx = store.wallPosts.findIndex((p) => p.id === postId);
        if (idx < 0) throw new Error("Recado não encontrado.");
        const updated: ProfileWallPost = {
          ...store.wallPosts[idx],
          content: trimmed,
          updated_at: now,
        };
        store.wallPosts[idx] = updated;
        await writeProfilesFallbackStoreToDb(actorId, store);
        return updated;
      }
      throw new Error(error.message || "Falha ao editar recado.");
    }
    return data as ProfileWallPost;
  },

  async deleteProfileWallPost(
    actorId: string,
    postId: string,
    profileId: string
  ): Promise<void> {
    const supabase = createClient();
    const { error } = await supabase
      .from("profile_wall_posts")
      .delete()
      .eq("id", postId);

    if (error) {
      if (isMissingColumnOrTableError(error.message)) {
        const store = await readProfilesFallbackStoreFromDb();
        store.wallPosts = store.wallPosts.filter((p) => p.id !== postId);
        await writeProfilesFallbackStoreToDb(actorId, store);
        await logAudit(actorId, "profile.wall_deleted", "user", profileId, {});
        return;
      }
      throw new Error(error.message || "Falha ao excluir recado.");
    }
    await logAudit(actorId, "profile.wall_deleted", "user", profileId, {});
  },
};
