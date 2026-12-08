import { createClient } from "@/lib/supabase/client";
import type {
  AuditEntityType,
  AuditLog,
  MapPin,
  PageInput,
  PageLink,
  PageRevision,
  PageSpoilerAccess,
  PinInput,
  UserProfile,
  UserRole,
  UserStatus,
  WikiMap,
  WikiPage,
  WikiSettings,
} from "@/lib/data/types";
import {
  extractAllPageWikilinks,
  normalizeFolderPath,
  slugify,
} from "@/lib/markdown/wikilinks";
import {
  computeMovedFolderPath,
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
    const byTitle = new Map(allPages.map((p) => [p.title.toLowerCase(), p]));
    const bySlug = new Map(allPages.map((p) => [p.slug, p]));

    const rows = extracted.map((wl) => {
      const target =
        byTitle.get(wl.targetTitle.toLowerCase()) ??
        bySlug.get(wl.targetSlug) ??
        null;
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
        profiles: [] as UserProfile[],
        pages: [] as WikiPage[],
        deletedPages: [] as WikiPage[],
        links: [] as PageLink[],
        spoilerAccess: [] as PageSpoilerAccess[],
        maps: [] as WikiMap[],
        pins: [] as MapPin[],
        deletedPins: [] as MapPin[],
        auditLogs: [] as AuditLog[],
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
        profiles: profile ? [profile] : [],
        pages: [] as WikiPage[],
        deletedPages: [] as WikiPage[],
        links: [] as PageLink[],
        spoilerAccess: [] as PageSpoilerAccess[],
        maps: [] as WikiMap[],
        pins: [] as MapPin[],
        deletedPins: [] as MapPin[],
        auditLogs: [] as AuditLog[],
      };
    }

    const isStaffUser = profile.role === "admin" || profile.role === "gm";

    const [
      settingsRes,
      profilesRes,
      pagesRes,
      linksRes,
      spoilerRes,
      mapsRes,
      pinsRes,
      logsRes,
    ] = await Promise.all([
      supabase.from("wiki_settings").select("*").eq("id", 1).single(),
      supabase.from("profiles").select("*").order("created_at", { ascending: true }),
      supabase.from("pages").select("*").order("updated_at", { ascending: false }),
      supabase.from("page_links").select("*"),
      supabase.from("page_spoiler_access").select("*"),
      supabase.from("maps").select("*").order("created_at", { ascending: false }),
      supabase.from("map_pins").select("*").order("created_at", { ascending: true }),
      isStaffUser
        ? supabase
            .from("audit_logs")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(150)
        : Promise.resolve({ data: [] as AuditLog[] }),
    ]);

    const allPages = (pagesRes.data ?? []) as WikiPage[];
    const allPins = (pinsRes.data ?? []) as MapPin[];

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
      currentUser: profile,
      settings: (settingsRes.data as WikiSettings | null) ?? null,
      profiles: (profilesRes.data ?? []) as UserProfile[],
      pages: allPages.filter((p) => p.deleted_at === null),
      deletedPages: isStaffUser ? allPages.filter((p) => p.deleted_at !== null) : [],
      links: (linksRes.data ?? []) as PageLink[],
      spoilerAccess: (spoilerRes.data ?? []) as PageSpoilerAccess[],
      maps,
      pins: allPins.filter((p) => p.deleted_at === null),
      deletedPins: isStaffUser ? allPins.filter((p) => p.deleted_at !== null) : [],
      auditLogs: (logsRes.data ?? []) as AuditLog[],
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

    const { error: insertError } = await supabase
      .from("pages")
      .insert({
        id: pageId,
        slug,
        title: input.title.trim(),
        folder_path: normalizeFolderPath(input.folder_path),
        category: input.category,
        content_md: input.content_md,
        summary: input.summary.trim(),
        cover_image_url: input.cover_image_url,
        infobox_data: input.infobox_data,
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
    const page = data as WikiPage;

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

    const { data, error } = await supabase
      .from("pages")
      .update({
        title: input.title.trim(),
        folder_path: normalizeFolderPath(input.folder_path),
        category: input.category,
        content_md: input.content_md,
        summary: input.summary.trim(),
        cover_image_url: input.cover_image_url,
        infobox_data: input.infobox_data,
        tags: normalizedTags,
        is_spoiler: input.is_spoiler,
        updated_by: actorId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", pageId)
      .select("*")
      .single();

    if (error || !data) throw new Error(error?.message ?? "Falha ao salvar página.");
    const page = data as WikiPage;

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

  async uploadAsset(blob: Blob, folder: "maps" | "covers"): Promise<string> {
    const supabase = createClient();
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`;
    const { error } = await supabase.storage
      .from("wiki-assets")
      .upload(path, blob, { contentType: "image/webp", upsert: false });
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
};
