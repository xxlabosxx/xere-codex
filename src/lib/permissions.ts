import type { MapPin, UserProfile, WikiPage } from "@/lib/data/types";

export function isActiveUser(user: UserProfile | null): boolean {
  return Boolean(user && user.status === "active");
}

export function canAccessWiki(user: UserProfile | null): boolean {
  return isActiveUser(user);
}

export function isStaff(user: UserProfile | null): boolean {
  return Boolean(
    user && user.status === "active" && (user.role === "admin" || user.role === "gm")
  );
}

export function canReadPage(
  user: UserProfile | null,
  page: Pick<WikiPage, "id" | "is_spoiler" | "deleted_at">,
  spoilerUserIds: string[] = []
): boolean {
  if (!user || user.status !== "active") return false;
  const staff = user.role === "admin" || user.role === "gm";
  if (page.deleted_at !== null && !staff) return false;
  if (!page.is_spoiler) return true;
  if (staff) return true;
  return spoilerUserIds.includes(user.id);
}

export function canCreateSpoiler(user: UserProfile | null): boolean {
  return isStaff(user);
}

export function canEditPage(
  user: UserProfile | null,
  page: Pick<WikiPage, "id" | "is_spoiler" | "deleted_at">,
  spoilerUserIds: string[] = []
): boolean {
  return canReadPage(user, page, spoilerUserIds) && page.deleted_at === null;
}

export function canDeleteEntity(user: UserProfile | null): boolean {
  return isStaff(user);
}

export function canManageCategories(user: UserProfile | null): boolean {
  return isActiveUser(user);
}

export function canDeleteCategory(user: UserProfile | null): boolean {
  return isStaff(user);
}

export function canUploadMap(user: UserProfile | null): boolean {
  return isStaff(user);
}

export function canImportObsidian(user: UserProfile | null): boolean {
  return Boolean(user && user.status === "active" && user.role === "admin");
}

export function canApproveUsers(user: UserProfile | null): boolean {
  return isStaff(user);
}

export function canAssignRoles(user: UserProfile | null): boolean {
  return Boolean(user && user.status === "active" && user.role === "admin");
}

export function canManageSettings(user: UserProfile | null): boolean {
  return Boolean(user && user.status === "active" && user.role === "admin");
}

export function canViewAuditLogs(user: UserProfile | null): boolean {
  return isStaff(user);
}

export function canReadPin(
  user: UserProfile | null,
  pin: Pick<MapPin, "page_id" | "deleted_at">,
  pagesById: Map<string, WikiPage>,
  spoilerAccessByPageId: Map<string, string[]>
): boolean {
  if (!user || user.status !== "active") return false;
  const staff = isStaff(user);
  if (pin.deleted_at !== null && !staff) return false;
  if (!pin.page_id) return true;
  const linkedPage = pagesById.get(pin.page_id);
  if (!linkedPage) return true;
  return canReadPage(user, linkedPage, spoilerAccessByPageId.get(linkedPage.id) ?? []);
}
