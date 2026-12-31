import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENT_CATALOG,
  ACHIEVEMENT_GROUP_LABELS,
  ACHIEVEMENT_TIER_META,
  evaluateUserAchievements,
} from "@/lib/profile/achievements";
import type { UserProfile, WikiPage } from "@/lib/data/types";

function makePage(overrides: Partial<WikiPage> & { id: string; title: string; category: string }): WikiPage {
  const now = "2026-12-01T12:00:00.000Z";
  return {
    slug: overrides.title.toLowerCase().replace(/\s+/g, "-"),
    folder_path: "/",
    content_md: "",
    summary: "",
    cover_image_url: null,
    infobox_data: {},
    tags: [],
    is_spoiler: false,
    created_by: "u-1",
    updated_by: "u-1",
    created_at: now,
    updated_at: now,
    deleted_at: null,
    deleted_by: null,
    ...overrides,
  };
}

describe("achievements engine", () => {
  it("contains at least 60 unique valid achievements", () => {
    expect(ACHIEVEMENT_CATALOG.length).toBeGreaterThanOrEqual(60);
    const ids = new Set(ACHIEVEMENT_CATALOG.map((a) => a.id));
    expect(ids.size).toBe(ACHIEVEMENT_CATALOG.length);

    for (const ach of ACHIEVEMENT_CATALOG) {
      expect(ach.title.trim().length).toBeGreaterThan(0);
      expect(ach.description.trim().length).toBeGreaterThan(0);
      expect(ach.target).toBeGreaterThan(0);
      expect(ACHIEVEMENT_TIER_META[ach.tier]).toBeDefined();
      expect(ACHIEVEMENT_GROUP_LABELS[ach.group]).toBeDefined();
    }
  });

  it("unlocks specific achievements accurately across categories, items, characters, rich blocks, profile, and wall", () => {
    const profile: UserProfile = {
      id: "u-1",
      email: "a@b.com",
      display_name: "Cronista",
      avatar_url: "https://example.com/avatar.png",
      role: "gm",
      status: "active",
      approved_by: null,
      approved_at: null,
      created_at: "2026-01-01T00:00:00.000Z",
      profile_data: {
        avatar_frame: "arcane_runes",
        banner_url: "https://example.com/banner.png",
        theme_colors: { accentHex: "#38bdf8" },
        quote_text: "Glória ao Codex!",
        bio_md: "Minha bio com [[Espada Solar]].",
        character_page_ids: ["char-1"],
      },
    };

    const pages: WikiPage[] = [
      makePage({
        id: "char-1",
        title: "Kael",
        category: "character",
        folder_path: "/One-shots/Dirigível",
        infobox_data: { class_or_role: "Ladino, Mago", status: "Morto" },
      }),
      makePage({
        id: "item-1",
        title: "Espada Solar",
        category: "item",
        content_md: "```wiki-radar\nForça: 18\n```",
        infobox_data: {
          rarity: "Lendário",
          attunement: "Sim",
          properties: "+3 ataque",
        },
      }),
      makePage({ id: "loc-1", title: "Valdris", category: "location" }),
      makePage({ id: "fac-1", title: "Guilda", category: "faction" }),
      makePage({ id: "evt-1", title: "Queda", category: "event" }),
    ];

    const links = Array.from({ length: 8 }, (_, idx) => ({
      id: `l-${idx}`,
      source_page_id: idx === 0 ? "loc-1" : idx === 1 ? "fac-1" : idx === 2 ? "evt-1" : `ext-${idx}`,
      target_page_id: "item-1",
      target_title: "Espada Solar",
    }));

    const report = evaluateUserAchievements({
      profile,
      pages,
      links,
      pins: [
        {
          id: "pin-1",
          map_id: "m1",
          page_id: "loc-1",
          label: "Dungeon",
          pin_type: "dungeon",
          x: 10,
          y: 20,
          short_description: "",
          color: "#ef4444",
          created_by: "u-1",
          updated_by: "u-1",
          created_at: "2026-12-01T00:00:00.000Z",
          updated_at: "2026-12-01T00:00:00.000Z",
          deleted_at: null,
          deleted_by: null,
        },
      ],
      categories: [],
      userRevisions: [],
      receivedWallPosts: Array.from({ length: 5 }, (_, idx) => ({
        id: `w-${idx}`,
        profile_id: "u-1",
        author_id: "u-2",
        content: "Boa!",
        created_at: "2026-12-01T00:00:00.000Z",
        updated_at: "2026-12-01T00:00:00.000Z",
      })),
      sentWallPostsCount: 1,
    });

    const unlockedIds = new Set(report.unlocked.map((a) => a.id));
    expect(unlockedIds.has("char_link_1")).toBe(true);
    expect(unlockedIds.has("char_multiclass")).toBe(true);
    expect(unlockedIds.has("char_fallen")).toBe(true);
    expect(unlockedIds.has("oneshot_1")).toBe(true);
    expect(unlockedIds.has("item_legendary")).toBe(true);
    expect(unlockedIds.has("item_attuned")).toBe(true);
    expect(unlockedIds.has("polymath_5")).toBe(true);
    expect(unlockedIds.has("rich_rpg")).toBe(true);
    expect(unlockedIds.has("backlinks_8")).toBe(true);
    expect(unlockedIds.has("pin_dungeon")).toBe(true);
    expect(unlockedIds.has("profile_full")).toBe(true);
    expect(unlockedIds.has("wall_sent_1")).toBe(true);
    expect(unlockedIds.has("wall_recv_5")).toBe(true);
    expect(unlockedIds.has("staff_throne")).toBe(true);
  });
});
