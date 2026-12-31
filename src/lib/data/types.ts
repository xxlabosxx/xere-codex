export type UserRole = "admin" | "gm" | "player";
export type UserStatus = "pending" | "active" | "revoked";

export type BuiltinPageCategory =
  | "location"
  | "character"
  | "item"
  | "faction"
  | "event"
  | "note"
  | "other"
  | "uncategorized";

export type PageCategory = string;

export interface CategoryFieldSchema {
  key: string;
  label: string;
  placeholder: string;
}

export interface WikiCategory {
  id: string;
  label: string;
  pluralLabel: string;
  titlePlaceholder: string;
  color: string;
  badgeClass: string;
  fields: CategoryFieldSchema[];
  order: number;
}

export interface CategoryInput {
  label: string;
  pluralLabel?: string;
  titlePlaceholder?: string;
  color: string;
  fields?: CategoryFieldSchema[];
}

export type PinType =
  | "capital"
  | "city"
  | "village"
  | "dungeon"
  | "landmark"
  | "port"
  | "camp"
  | "other";

export interface CustomInfoboxField {
  label: string;
  value: string;
}

export interface InfoboxGalleryImage {
  label: string;
  url: string;
}

export interface InfoboxData {
  // location
  region?: string;
  location_type?: string;
  climate?: string;
  danger_level?: string;
  ruler?: string;
  population?: string;
  factions?: string;
  notable_places?: string;
  // character
  race?: string;
  class_or_role?: string;
  affiliation?: string;
  current_location?: string;
  height?: string;
  weight?: string;
  age?: string;
  first_appearance?: string;
  player_name?: string;
  // item
  item_type?: string;
  rarity?: string;
  owner?: string;
  origin?: string;
  estimated_value?: string;
  item_weight?: string;
  attunement?: string;
  properties?: string;
  // faction
  leader?: string;
  headquarters?: string;
  alignment_or_goal?: string;
  allies?: string;
  rivals?: string;
  // event
  in_world_date?: string;
  real_date?: string;
  campaign_or_oneshot?: string;
  gm_name?: string;
  location?: string;
  participants?: string;
  // other & shared
  subtype?: string;
  status?: string;
  custom_fields?: CustomInfoboxField[];
  gallery_images?: InfoboxGalleryImage[];
  [key: string]: string | CustomInfoboxField[] | InfoboxGalleryImage[] | undefined;
}

export interface WikiSettings {
  id: number;
  world_name: string;
  description: string;
  logo_url: string | null;
  invite_token: string;
  theme: "dark" | "light";
  updated_at: string;
}

export type AvatarFrameId =
  | "none"
  | "arcane_runes"
  | "dragon_fire"
  | "celestial_gold"
  | "void_abyss"
  | "emerald_druid"
  | "blood_moon"
  | "frost_crystal"
  | "steampunk_gears"
  | "neon_prismatic"
  | "royal_velvet"
  | "lich_phylactery";

export interface ProfileThemeColors {
  accentHex?: string;
  pageBgHex?: string;
  cardBgHex?: string;
  borderHex?: string;
  quoteBgHex?: string;
}

export interface UserProfileData {
  banner_url?: string | null;
  banner_position_y?: number;
  banner_dim?: number;
  banner_blur?: number;
  avatar_frame?: AvatarFrameId;
  frame_use_accent?: boolean;
  theme_colors?: ProfileThemeColors;
  quote_text?: string;
  quote_author?: string;
  bio_md?: string;
  character_page_ids?: string[];
  favorite_page_ids?: string[];
  featured_achievement_ids?: string[];
}

export interface UserProfile {
  id: string;
  email: string | null;
  display_name: string;
  avatar_url: string | null;
  role: UserRole;
  status: UserStatus;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  profile_data?: UserProfileData;
}

export interface ProfileUpdateInput {
  display_name?: string;
  avatar_url?: string | null;
  profile_data?: UserProfileData;
}

export interface ProfileWallPost {
  id: string;
  profile_id: string;
  author_id: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface RevisionSummaryMeta {
  id: string;
  page_id: string;
  version_number: number;
  title: string;
  change_note: string | null;
  author_id: string | null;
  created_at: string;
}

export interface WikiPage {
  id: string;
  slug: string;
  title: string;
  folder_path: string;
  category: PageCategory;
  content_md: string;
  summary: string;
  cover_image_url: string | null;
  infobox_data: InfoboxData;
  tags: string[];
  is_spoiler: boolean;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  deleted_by: string | null;
}

export interface PageRevision {
  id: string;
  page_id: string;
  version_number: number;
  title: string;
  content_md: string;
  infobox_data: InfoboxData;
  tags: string[];
  change_note: string | null;
  author_id: string | null;
  created_at: string;
}

export interface PageLink {
  id: string;
  source_page_id: string;
  target_page_id: string | null;
  target_title: string;
}

export interface PageSpoilerAccess {
  page_id: string;
  user_id: string;
  granted_by: string | null;
  created_at: string;
}

export interface WikiMap {
  id: string;
  name: string;
  description: string;
  image_url: string;
  width: number;
  height: number;
  is_primary: boolean;
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface MapPin {
  id: string;
  map_id: string;
  page_id: string | null;
  label: string;
  pin_type: PinType;
  x: number;
  y: number;
  short_description: string;
  color: string;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  deleted_by: string | null;
}

export type AuditEntityType = "page" | "map" | "pin" | "user" | "settings";

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: AuditEntityType;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface PageInput {
  title: string;
  slug?: string;
  folder_path: string;
  category: PageCategory;
  content_md: string;
  summary: string;
  cover_image_url: string | null;
  infobox_data: InfoboxData;
  tags: string[];
  is_spoiler: boolean;
  change_note?: string;
}

export interface PinInput {
  map_id: string;
  page_id: string | null;
  label: string;
  pin_type: PinType;
  x: number;
  y: number;
  short_description: string;
  color: string;
}
