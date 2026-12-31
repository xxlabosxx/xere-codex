import type {
  MapPin,
  PageLink,
  ProfileWallPost,
  RevisionSummaryMeta,
  UserProfile,
  WikiCategory,
  WikiPage,
} from "@/lib/data/types";

export type AchievementTier =
  | "common"
  | "uncommon"
  | "rare"
  | "epic"
  | "legendary"
  | "mythic";

export type AchievementGroup =
  | "creation"
  | "editing"
  | "characters"
  | "items"
  | "world"
  | "mastery"
  | "social";

export interface AchievementTierMeta {
  label: string;
  points: number;
  hex: string;
}

export const ACHIEVEMENT_TIER_META: Record<AchievementTier, AchievementTierMeta> = {
  common: { label: "Comum", points: 10, hex: "#94a3b8" },
  uncommon: { label: "Incomum", points: 20, hex: "#10b981" },
  rare: { label: "Rara", points: 35, hex: "#38bdf8" },
  epic: { label: "Épica", points: 60, hex: "#a855f7" },
  legendary: { label: "Lendária", points: 100, hex: "#f59e0b" },
  mythic: { label: "Mítica", points: 160, hex: "#f43f5e" },
};

export const ACHIEVEMENT_GROUP_LABELS: Record<AchievementGroup, string> = {
  creation: "Criação",
  editing: "Edições & Cooperação",
  characters: "Personagens & One-Shots",
  items: "Itens & Relíquias",
  world: "Reinos & Cartografia",
  mastery: "Grafo & Maestria",
  social: "Social & Identidade",
};

export interface AchievementEvaluationContext {
  profile: UserProfile;
  /** Apenas páginas legíveis pelo observador (zero spoiler leak) */
  pages: WikiPage[];
  links: PageLink[];
  pins: MapPin[];
  categories: WikiCategory[];
  /** Revisões feitas por este usuário (filtrado às páginas legíveis) */
  userRevisions: RevisionSummaryMeta[];
  /** Recados recebidos neste perfil */
  receivedWallPosts: ProfileWallPost[];
  /** Recados enviados por este usuário em outros perfis (opcional) */
  sentWallPostsCount?: number;
}

interface ComputedMetrics {
  createdPages: WikiPage[];
  createdCount: number;
  revisionCount: number;
  editedOtherPagesCount: number;
  maxRevisionsSinglePage: number;
  changeNoteCount: number;
  linkedChars: WikiPage[];
  linkedCharsCount: number;
  createdCharPagesCount: number;
  hasMulticlassChar: boolean;
  aliveLinkedCharsCount: number;
  fallenLinkedCharsCount: number;
  hasOneShotInvolvement: boolean;
  createdItemPages: WikiPage[];
  createdItemPagesCount: number;
  hasLegendaryItem: boolean;
  hasAttunedItemWithProps: boolean;
  merchantItemsCount: number;
  createdLocationCount: number;
  userPins: MapPin[];
  userPinsCount: number;
  hasDungeonPin: boolean;
  hasCapitalPin: boolean;
  createdFactionCount: number;
  createdEventCount: number;
  hasPantheonPage: boolean;
  distinctCreatedCategoriesCount: number;
  outgoingLinksFromCreated: number;
  maxBacklinksOnCreatedPage: number;
  hasIllustratedLongTome: boolean;
  hasEpicLengthPage: boolean;
  hasRadarOrStatblock: boolean;
  hasTimelineTreeOrSubmap: boolean;
  visualPagesCount: number;
  distinctTagsUsedCount: number;
  hasFullCustomProfile: boolean;
  sentWallPostsCount: number;
  receivedWallPostsCount: number;
  isStaffRole: boolean;
  hasFavoriteShowcaseFull: boolean;
  hasThreeColorsCustom: boolean;
  hasQuoteAndBio: boolean;
  hasCrossedTwoWikilinks: boolean;
  hasSecretOrSpoilerOrTagged: boolean;
}

interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  group: AchievementGroup;
  tier: AchievementTier;
  icon: string;
  target: number;
  measure: (m: ComputedMetrics) => number;
}

export interface EvaluatedAchievement {
  id: string;
  title: string;
  description: string;
  group: AchievementGroup;
  tier: AchievementTier;
  icon: string;
  current: number;
  target: number;
  unlocked: boolean;
  progressPct: number;
  points: number;
}

export interface UserAchievementsReport {
  all: EvaluatedAchievement[];
  unlocked: EvaluatedAchievement[];
  locked: EvaluatedAchievement[];
  totalCount: number;
  unlockedCount: number;
  totalPoints: number;
  earnedPoints: number;
  completionPct: number;
  countsByTier: Record<AchievementTier, { unlocked: number; total: number }>;
}

function norm(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function computeMetrics(ctx: AchievementEvaluationContext): ComputedMetrics {
  const { profile, pages, links, pins, categories, userRevisions, receivedWallPosts } = ctx;
  const pageById = new Map(pages.map((p) => [p.id, p]));
  const catById = new Map(categories.map((c) => [c.id, c]));

  const createdPages = pages.filter((p) => p.created_by === profile.id);
  const createdIds = new Set(createdPages.map((p) => p.id));

  // Revisões filtradas para páginas legíveis (quando page_id está visível)
  const visibleRevs = userRevisions.filter((r) => pageById.has(r.page_id));
  const editedOtherIds = new Set<string>();
  const revsPerPage = new Map<string, number>();
  let changeNoteCount = 0;

  for (const rev of visibleRevs) {
    revsPerPage.set(rev.page_id, (revsPerPage.get(rev.page_id) ?? 0) + 1);
    const pg = pageById.get(rev.page_id);
    if (pg && pg.created_by && pg.created_by !== profile.id) {
      editedOtherIds.add(rev.page_id);
    }
    if (rev.change_note && rev.change_note.trim().length > 0 && rev.change_note.trim() !== "Criação da página") {
      changeNoteCount += 1;
    }
  }

  let maxRevisionsSinglePage = 0;
  for (const c of revsPerPage.values()) {
    if (c > maxRevisionsSinglePage) maxRevisionsSinglePage = c;
  }

  // Fallback quando não carregou revisões: usa páginas editadas (updated_by)
  for (const p of pages) {
    if (p.updated_by === profile.id && p.created_by && p.created_by !== profile.id) {
      editedOtherIds.add(p.id);
    }
  }

  const pdata = profile.profile_data ?? {};
  const linkedCharIds = Array.from(new Set(pdata.character_page_ids ?? []));
  const linkedChars = linkedCharIds
    .map((id) => pageById.get(id))
    .filter((p): p is WikiPage => Boolean(p));

  const createdCharPages = createdPages.filter((p) => p.category === "character");
  const hasMulticlassChar = linkedChars.some((p) =>
    String(p.infobox_data?.class_or_role ?? "").includes(",")
  );
  const aliveLinkedCharsCount = linkedChars.filter((p) => {
    const st = norm(String(p.infobox_data?.status ?? ""));
    return st.startsWith("viv") || st.includes("ativ") || st.includes("em miss");
  }).length;
  const fallenLinkedCharsCount = linkedChars.filter((p) => {
    const st = norm(String(p.infobox_data?.status ?? ""));
    return (
      st.startsWith("mort") ||
      st.includes("caid") ||
      st.includes("falec") ||
      st.includes("desaparec") ||
      st.includes("petrific")
    );
  }).length;

  const isOneShotText = (txt: string) => {
    const n = norm(txt);
    return n.includes("one-shot") || n.includes("oneshot") || n.includes("one shot");
  };
  const hasOneShotInvolvement =
    linkedChars.some(
      (p) =>
        isOneShotText(p.folder_path) ||
        isOneShotText(String(p.infobox_data?.first_appearance ?? "")) ||
        p.tags.some(isOneShotText)
    ) ||
    createdPages.some(
      (p) =>
        isOneShotText(p.folder_path) ||
        isOneShotText(String(p.infobox_data?.campaign_or_oneshot ?? "")) ||
        p.tags.some(isOneShotText)
    );

  const createdItemPages = createdPages.filter((p) => p.category === "item");
  const hasLegendaryItem = createdItemPages.some((p) => {
    const rar = norm(String(p.infobox_data?.rarity ?? ""));
    return (
      rar.includes("lend") ||
      rar.includes("artef") ||
      rar.includes("mitic") ||
      rar.includes("unic") ||
      rar.includes("divin")
    );
  });
  const hasAttunedItemWithProps = createdItemPages.some(
    (p) =>
      String(p.infobox_data?.attunement ?? "").trim().length > 0 &&
      String(p.infobox_data?.properties ?? "").trim().length > 0
  );
  const merchantItemsCount = createdItemPages.filter(
    (p) =>
      String(p.infobox_data?.estimated_value ?? "").trim().length > 0 &&
      String(p.infobox_data?.item_weight ?? "").trim().length > 0
  ).length;

  const createdLocationCount = createdPages.filter((p) => p.category === "location").length;
  const userPins = pins.filter((pin) => pin.created_by === profile.id);
  const hasDungeonPin = userPins.some((pin) => pin.pin_type === "dungeon");
  const hasCapitalPin = userPins.some((pin) => pin.pin_type === "capital");

  const createdFactionCount = createdPages.filter((p) => p.category === "faction").length;
  const createdEventCount = createdPages.filter((p) => p.category === "event").length;

  const hasPantheonPage = createdPages.some((p) => {
    const catLabel = norm(catById.get(p.category)?.label ?? p.category);
    return (
      catLabel.includes("pante") ||
      catLabel.includes("deus") ||
      catLabel.includes("divind") ||
      p.tags.some((t) => {
        const nt = norm(t);
        return nt.includes("pante") || nt.includes("divind") || nt === "deus" || nt === "deuses";
      })
    );
  });

  const distinctCreatedCategories = new Set(createdPages.map((p) => p.category));

  let outgoingLinksFromCreated = 0;
  const backlinksByTarget = new Map<string, number>();
  for (const l of links) {
    if (createdIds.has(l.source_page_id)) {
      outgoingLinksFromCreated += 1;
    }
    if (l.target_page_id && createdIds.has(l.target_page_id) && l.source_page_id !== l.target_page_id) {
      backlinksByTarget.set(
        l.target_page_id,
        (backlinksByTarget.get(l.target_page_id) ?? 0) + 1
      );
    }
  }
  let maxBacklinksOnCreatedPage = 0;
  for (const c of backlinksByTarget.values()) {
    if (c > maxBacklinksOnCreatedPage) maxBacklinksOnCreatedPage = c;
  }

  const hasIllustratedLongTome = createdPages.some(
    (p) => (p.content_md?.length ?? 0) >= 3000 && Boolean(p.cover_image_url)
  );
  const hasEpicLengthPage = createdPages.some((p) => (p.content_md?.length ?? 0) >= 8000);
  const hasRadarOrStatblock = createdPages.some(
    (p) =>
      p.content_md.includes("```wiki-radar") ||
      p.content_md.includes("```wiki-statblock")
  );
  const hasTimelineTreeOrSubmap = createdPages.some(
    (p) =>
      p.content_md.includes("```wiki-timeline") ||
      p.content_md.includes("```wiki-tree") ||
      p.content_md.includes("```wiki-submap")
  );
  const visualPagesCount = createdPages.filter(
    (p) => Boolean(p.cover_image_url) || p.content_md.includes("```wiki-gallery")
  ).length;

  const distinctTags = new Set<string>();
  for (const p of createdPages) {
    for (const t of p.tags ?? []) {
      const nt = norm(t);
      if (nt) distinctTags.add(nt);
    }
  }

  const customColorsCount = Object.values(pdata.theme_colors ?? {}).filter(
    (hex) => typeof hex === "string" && hex.trim().length >= 4
  ).length;

  const hasFullCustomProfile = Boolean(
    profile.avatar_url &&
      pdata.avatar_frame &&
      pdata.avatar_frame !== "none" &&
      pdata.banner_url &&
      customColorsCount >= 1 &&
      pdata.quote_text?.trim() &&
      pdata.bio_md?.trim()
  );

  const hasQuoteAndBio = Boolean(pdata.quote_text?.trim() && pdata.bio_md?.trim());
  const bioHasWikilink = /\[\[[^[\]]+\]\]/.test(pdata.bio_md ?? "");
  const quoteHasWikilink = /\[\[[^[\]]+\]\]/.test(pdata.quote_text ?? "");

  return {
    createdPages,
    createdCount: createdPages.length,
    revisionCount: Math.max(visibleRevs.length, createdPages.length),
    editedOtherPagesCount: editedOtherIds.size,
    maxRevisionsSinglePage,
    changeNoteCount,
    linkedChars,
    linkedCharsCount: linkedChars.length,
    createdCharPagesCount: createdCharPages.length,
    hasMulticlassChar,
    aliveLinkedCharsCount,
    fallenLinkedCharsCount,
    hasOneShotInvolvement,
    createdItemPages,
    createdItemPagesCount: createdItemPages.length,
    hasLegendaryItem,
    hasAttunedItemWithProps,
    merchantItemsCount,
    createdLocationCount,
    userPins,
    userPinsCount: userPins.length,
    hasDungeonPin,
    hasCapitalPin,
    createdFactionCount,
    createdEventCount,
    hasPantheonPage,
    distinctCreatedCategoriesCount: distinctCreatedCategories.size,
    outgoingLinksFromCreated,
    maxBacklinksOnCreatedPage,
    hasIllustratedLongTome,
    hasEpicLengthPage,
    hasRadarOrStatblock,
    hasTimelineTreeOrSubmap,
    visualPagesCount,
    distinctTagsUsedCount: distinctTags.size,
    hasFullCustomProfile,
    sentWallPostsCount: ctx.sentWallPostsCount ?? 0,
    receivedWallPostsCount: receivedWallPosts.length,
    isStaffRole: profile.role === "admin" || profile.role === "gm",
    hasFavoriteShowcaseFull: (pdata.favorite_page_ids ?? []).filter((id) => pageById.has(id)).length >= 3,
    hasThreeColorsCustom: customColorsCount >= 3,
    hasQuoteAndBio,
    hasCrossedTwoWikilinks: bioHasWikilink || quoteHasWikilink,
    hasSecretOrSpoilerOrTagged: createdPages.some((p) => (p.tags?.length ?? 0) >= 5),
  };
}

export const ACHIEVEMENT_CATALOG: AchievementDefinition[] = [
  // 1. Criação Geral (6)
  {
    id: "create_1",
    title: "Primeira Pena",
    description: "Crie sua primeira página no Codex.",
    group: "creation",
    tier: "common",
    icon: "Feather",
    target: 1,
    measure: (m) => m.createdCount,
  },
  {
    id: "create_3",
    title: "Aprendiz de Escriba",
    description: "Crie 3 páginas para a memória do mundo.",
    group: "creation",
    tier: "common",
    icon: "BookOpen",
    target: 3,
    measure: (m) => m.createdCount,
  },
  {
    id: "create_10",
    title: "Cronista da Guilda",
    description: "Alcance 10 páginas criadas no Codex.",
    group: "creation",
    tier: "uncommon",
    icon: "ScrollText",
    target: 10,
    measure: (m) => m.createdCount,
  },
  {
    id: "create_25",
    title: "Arquivista Real",
    description: "Alcance 25 páginas criadas no Codex.",
    group: "creation",
    tier: "rare",
    icon: "Library",
    target: 25,
    measure: (m) => m.createdCount,
  },
  {
    id: "create_50",
    title: "Guardião do Acervo",
    description: "Alcance 50 páginas criadas no Codex.",
    group: "creation",
    tier: "epic",
    icon: "BookMarked",
    target: 50,
    measure: (m) => m.createdCount,
  },
  {
    id: "create_100",
    title: "Sábio Imortal de X'ere",
    description: "Lenda absoluta: crie 100 páginas no Codex.",
    group: "creation",
    tier: "mythic",
    icon: "Crown",
    target: 100,
    measure: (m) => m.createdCount,
  },

  // 2. Edições & Colaboração (8)
  {
    id: "rev_1",
    title: "Tinta Fresca",
    description: "Registre sua primeira revisão no histórico.",
    group: "editing",
    tier: "common",
    icon: "PenLine",
    target: 1,
    measure: (m) => m.revisionCount,
  },
  {
    id: "rev_15",
    title: "Revisor Dedicado",
    description: "Acumule 15 revisões de páginas.",
    group: "editing",
    tier: "uncommon",
    icon: "Edit3",
    target: 15,
    measure: (m) => m.revisionCount,
  },
  {
    id: "rev_50",
    title: "Mão Incansável",
    description: "Acumule 50 revisões no histórico.",
    group: "editing",
    tier: "rare",
    icon: "History",
    target: 50,
    measure: (m) => m.revisionCount,
  },
  {
    id: "rev_150",
    title: "Lenda do Tinteiro",
    description: "Acumule 150 revisões no histórico do Codex.",
    group: "editing",
    tier: "legendary",
    icon: "Sparkles",
    target: 150,
    measure: (m) => m.revisionCount,
  },
  {
    id: "coop_5",
    title: "Arqueólogo Colaborativo",
    description: "Edite 5 páginas criadas por outros membros.",
    group: "editing",
    tier: "uncommon",
    icon: "Users",
    target: 5,
    measure: (m) => m.editedOtherPagesCount,
  },
  {
    id: "coop_15",
    title: "Restaurador da Mesa",
    description: "Edite 15 páginas criadas por outros membros.",
    group: "editing",
    tier: "epic",
    icon: "HeartHandshake",
    target: 15,
    measure: (m) => m.editedOtherPagesCount,
  },
  {
    id: "rev_single_10",
    title: "Perfeccionista",
    description: "Faça 10 ou mais revisões em uma mesma página.",
    group: "editing",
    tier: "rare",
    icon: "Target",
    target: 10,
    measure: (m) => m.maxRevisionsSinglePage,
  },
  {
    id: "change_notes_10",
    title: "Nota de Rodapé",
    description: "Preencha notas de alteração em 10 revisões.",
    group: "editing",
    tier: "uncommon",
    icon: "FileCheck2",
    target: 10,
    measure: (m) => m.changeNoteCount,
  },

  // 3. Personagens & One-Shots (10)
  {
    id: "char_link_1",
    title: "Rosto na Mesa",
    description: "Vincule seu primeiro personagem ao perfil.",
    group: "characters",
    tier: "common",
    icon: "UserCheck",
    target: 1,
    measure: (m) => m.linkedCharsCount,
  },
  {
    id: "char_link_3",
    title: "Veterano de Aventuras",
    description: "Vincule 3 personagens ao seu perfil.",
    group: "characters",
    tier: "uncommon",
    icon: "Swords",
    target: 3,
    measure: (m) => m.linkedCharsCount,
  },
  {
    id: "char_link_5",
    title: "Mil Faces",
    description: "Vincule 5 personagens ao seu perfil.",
    group: "characters",
    tier: "rare",
    icon: "Drama",
    target: 5,
    measure: (m) => m.linkedCharsCount,
  },
  {
    id: "char_link_8",
    title: "Elenco Completo",
    description: "Vincule 8 ou mais personagens ao seu perfil.",
    group: "characters",
    tier: "legendary",
    icon: "Award",
    target: 8,
    measure: (m) => m.linkedCharsCount,
  },
  {
    id: "oneshot_1",
    title: "Viajante de One-Shots",
    description: "Participe ou registre uma página/personagem ligado a uma one-shot.",
    group: "characters",
    tier: "uncommon",
    icon: "Compass",
    target: 1,
    measure: (m) => (m.hasOneShotInvolvement ? 1 : 0),
  },
  {
    id: "char_create_5",
    title: "Criador de Elenco",
    description: "Crie 5 páginas de Personagens / NPCs.",
    group: "characters",
    tier: "uncommon",
    icon: "UsersRound",
    target: 5,
    measure: (m) => m.createdCharPagesCount,
  },
  {
    id: "char_create_15",
    title: "Mestre dos NPCs",
    description: "Crie 15 páginas de Personagens / NPCs.",
    group: "characters",
    tier: "epic",
    icon: "Crown",
    target: 15,
    measure: (m) => m.createdCharPagesCount,
  },
  {
    id: "char_multiclass",
    title: "Caminho Híbrido",
    description: "Vincule um personagem multiclasse (classes separadas por vírgula).",
    group: "characters",
    tier: "rare",
    icon: "GitFork",
    target: 1,
    measure: (m) => (m.hasMulticlassChar ? 1 : 0),
  },
  {
    id: "char_alive_3",
    title: "Sobrevivente",
    description: "Mantenha 3 personagens vinculados com status vivo ou ativo.",
    group: "characters",
    tier: "rare",
    icon: "ShieldCheck",
    target: 3,
    measure: (m) => m.aliveLinkedCharsCount,
  },
  {
    id: "char_fallen",
    title: "Memorial dos Caídos",
    description: "Tenha um personagem vinculado marcado como morto ou desaparecido.",
    group: "characters",
    tier: "rare",
    icon: "Skull",
    target: 1,
    measure: (m) => (m.fallenLinkedCharsCount >= 1 ? 1 : 0),
  },

  // 4. Itens & Relíquias (6)
  {
    id: "item_1",
    title: "Primeiro Tesouro",
    description: "Catalogar seu primeiro item na wiki.",
    group: "items",
    tier: "common",
    icon: "Gem",
    target: 1,
    measure: (m) => m.createdItemPagesCount,
  },
  {
    id: "item_5",
    title: "Colecionador de Relíquias",
    description: "Crie 5 páginas de Itens / Artefatos.",
    group: "items",
    tier: "uncommon",
    icon: "Package",
    target: 5,
    measure: (m) => m.createdItemPagesCount,
  },
  {
    id: "item_12",
    title: "Senhor do Arsenal",
    description: "Crie 12 páginas de Itens / Artefatos.",
    group: "items",
    tier: "epic",
    icon: "Hammer",
    target: 12,
    measure: (m) => m.createdItemPagesCount,
  },
  {
    id: "item_legendary",
    title: "Forjador Lendário",
    description: "Crie um item de raridade Lendário, Artefato, Mítico ou Único.",
    group: "items",
    tier: "legendary",
    icon: "Flame",
    target: 1,
    measure: (m) => (m.hasLegendaryItem ? 1 : 0),
  },
  {
    id: "item_attuned",
    title: "Sintonizador Arcano",
    description: "Crie um item com sintonização e propriedades preenchidas.",
    group: "items",
    tier: "rare",
    icon: "Wand2",
    target: 1,
    measure: (m) => (m.hasAttunedItemWithProps ? 1 : 0),
  },
  {
    id: "item_merchant",
    title: "Mercador de X'ere",
    description: "Catalogar 3 itens com valor estimado e peso preenchidos.",
    group: "items",
    tier: "rare",
    icon: "Coins",
    target: 3,
    measure: (m) => m.merchantItemsCount,
  },

  // 5. Reinos, Locais & Cartografia (8)
  {
    id: "loc_1",
    title: "Primeiro Marco",
    description: "Crie sua primeira página de Reino / Local.",
    group: "world",
    tier: "common",
    icon: "MapPin",
    target: 1,
    measure: (m) => m.createdLocationCount,
  },
  {
    id: "loc_5",
    title: "Geógrafo do Reino",
    description: "Crie 5 páginas de Reinos / Locais.",
    group: "world",
    tier: "uncommon",
    icon: "Map",
    target: 5,
    measure: (m) => m.createdLocationCount,
  },
  {
    id: "loc_15",
    title: "Arquiteto de Continentes",
    description: "Crie 15 páginas de Reinos / Locais.",
    group: "world",
    tier: "epic",
    icon: "Globe",
    target: 15,
    measure: (m) => m.createdLocationCount,
  },
  {
    id: "pin_1",
    title: "Agulha no Pergaminho",
    description: "Posicione seu primeiro pin no mapa interativo.",
    group: "world",
    tier: "common",
    icon: "Flag",
    target: 1,
    measure: (m) => m.userPinsCount,
  },
  {
    id: "pin_5",
    title: "Cartógrafo Oficial",
    description: "Posicione 5 pins no mapa interativo.",
    group: "world",
    tier: "uncommon",
    icon: "Navigation",
    target: 5,
    measure: (m) => m.userPinsCount,
  },
  {
    id: "pin_15",
    title: "Explorador dos Confins",
    description: "Posicione 15 pins no mapa interativo.",
    group: "world",
    tier: "legendary",
    icon: "Compass",
    target: 15,
    measure: (m) => m.userPinsCount,
  },
  {
    id: "pin_dungeon",
    title: "Explorador de Masmorras",
    description: "Marque uma masmorra (dungeon) no mapa.",
    group: "world",
    tier: "rare",
    icon: "Mountain",
    target: 1,
    measure: (m) => (m.hasDungeonPin ? 1 : 0),
  },
  {
    id: "pin_capital",
    title: "Fundador de Capitais",
    description: "Marque uma capital no mapa do mundo.",
    group: "world",
    tier: "rare",
    icon: "Castle",
    target: 1,
    measure: (m) => (m.hasCapitalPin ? 1 : 0),
  },

  // 6. Facções, Eventos, Panteão & Versatilidade (7)
  {
    id: "faction_1",
    title: "Voz da Ordem",
    description: "Crie sua primeira página de Facção / Organização.",
    group: "world",
    tier: "common",
    icon: "Shield",
    target: 1,
    measure: (m) => m.createdFactionCount,
  },
  {
    id: "faction_5",
    title: "Eminência Parda",
    description: "Crie 5 páginas de Facções / Organizações.",
    group: "world",
    tier: "rare",
    icon: "Landmark",
    target: 5,
    measure: (m) => m.createdFactionCount,
  },
  {
    id: "event_1",
    title: "Relato da Sessão",
    description: "Registre seu primeiro Evento / Sessão.",
    group: "world",
    tier: "common",
    icon: "Calendar",
    target: 1,
    measure: (m) => m.createdEventCount,
  },
  {
    id: "event_5",
    title: "Historiador de Épocas",
    description: "Registre 5 Eventos ou Sessões.",
    group: "world",
    tier: "rare",
    icon: "Clock",
    target: 5,
    measure: (m) => m.createdEventCount,
  },
  {
    id: "pantheon_1",
    title: "Tocado pelo Divino",
    description: "Crie uma página ligada ao Panteão ou a Divindades.",
    group: "world",
    tier: "epic",
    icon: "Sun",
    target: 1,
    measure: (m) => (m.hasPantheonPage ? 1 : 0),
  },
  {
    id: "polymath_5",
    title: "Polímata Enciclopédico",
    description: "Crie páginas em 5 categorias diferentes.",
    group: "mastery",
    tier: "rare",
    icon: "Layers",
    target: 5,
    measure: (m) => m.distinctCreatedCategoriesCount,
  },
  {
    id: "polymath_7",
    title: "Mestre de Todas as Artes",
    description: "Crie páginas em 7 ou mais categorias diferentes.",
    group: "mastery",
    tier: "legendary",
    icon: "Star",
    target: 7,
    measure: (m) => m.distinctCreatedCategoriesCount,
  },

  // 7. Grafo, Blocos Ricos & Escrita (10)
  {
    id: "links_15",
    title: "Tecelão de Links",
    description: "Escreva 15 [[Wikilinks]] em páginas criadas por você.",
    group: "mastery",
    tier: "uncommon",
    icon: "Link2",
    target: 15,
    measure: (m) => m.outgoingLinksFromCreated,
  },
  {
    id: "links_50",
    title: "Arquiteto do Grafo",
    description: "Escreva 50 [[Wikilinks]] em páginas criadas por você.",
    group: "mastery",
    tier: "epic",
    icon: "Network",
    target: 50,
    measure: (m) => m.outgoingLinksFromCreated,
  },
  {
    id: "backlinks_8",
    title: "Centro das Atenções",
    description: "Tenha uma página citada por 8 ou mais outras páginas.",
    group: "mastery",
    tier: "epic",
    icon: "Orbit",
    target: 8,
    measure: (m) => m.maxBacklinksOnCreatedPage,
  },
  {
    id: "backlinks_15",
    title: "Lenda Viva",
    description: "Tenha uma página citada por 15 ou mais outras páginas.",
    group: "mastery",
    tier: "mythic",
    icon: "Sparkle",
    target: 15,
    measure: (m) => m.maxBacklinksOnCreatedPage,
  },
  {
    id: "tome_3000",
    title: "Tomo Iluminado",
    description: "Crie uma página com 3.000+ caracteres e imagem de capa.",
    group: "mastery",
    tier: "rare",
    icon: "BookOpenText",
    target: 1,
    measure: (m) => (m.hasIllustratedLongTome ? 1 : 0),
  },
  {
    id: "epic_8000",
    title: "Escritor de Épicos",
    description: "Crie uma obra-prima com 8.000 ou mais caracteres.",
    group: "mastery",
    tier: "legendary",
    icon: "Scroll",
    target: 1,
    measure: (m) => (m.hasEpicLengthPage ? 1 : 0),
  },
  {
    id: "rich_rpg",
    title: "Mestre dos Atributos",
    description: "Use um bloco wiki-radar ou wiki-statblock em suas páginas.",
    group: "mastery",
    tier: "uncommon",
    icon: "BarChart3",
    target: 1,
    measure: (m) => (m.hasRadarOrStatblock ? 1 : 0),
  },
  {
    id: "rich_time",
    title: "Senhor do Tempo",
    description: "Use wiki-timeline, wiki-tree ou wiki-submap em uma página.",
    group: "mastery",
    tier: "rare",
    icon: "GitBranch",
    target: 1,
    measure: (m) => (m.hasTimelineTreeOrSubmap ? 1 : 0),
  },
  {
    id: "visual_5",
    title: "Ilustrador do Codex",
    description: "Publique 5 páginas com capa ou galeria de figuras.",
    group: "mastery",
    tier: "rare",
    icon: "Image",
    target: 5,
    measure: (m) => m.visualPagesCount,
  },
  {
    id: "tags_15",
    title: "Taxonomista",
    description: "Utilize 15 ou mais tags distintas em suas páginas.",
    group: "mastery",
    tier: "uncommon",
    icon: "Hash",
    target: 15,
    measure: (m) => m.distinctTagsUsedCount,
  },

  // 8. Social, Identidade & Exclusivas (5)
  {
    id: "profile_full",
    title: "Identidade Forjada",
    description: "Personalize avatar, moldura, wallpaper, cor HEX, citação e bio.",
    group: "social",
    tier: "epic",
    icon: "Palette",
    target: 1,
    measure: (m) => (m.hasFullCustomProfile ? 1 : 0),
  },
  {
    id: "wall_sent_1",
    title: "Voz da Taverna",
    description: "Envie um recado no mural de outro membro.",
    group: "social",
    tier: "common",
    icon: "MessageSquare",
    target: 1,
    measure: (m) => m.sentWallPostsCount,
  },
  {
    id: "wall_recv_5",
    title: "Alma da Mesa",
    description: "Receba 5 recados no mural do seu perfil.",
    group: "social",
    tier: "rare",
    icon: "Heart",
    target: 5,
    measure: (m) => m.receivedWallPostsCount,
  },
  {
    id: "wall_recv_15",
    title: "Lenda Aclamada",
    description: "Receba 15 recados no mural do seu perfil.",
    group: "social",
    tier: "legendary",
    icon: "Trophy",
    target: 15,
    measure: (m) => m.receivedWallPostsCount,
  },
  {
    id: "staff_throne",
    title: "Trono do Mestre",
    description: "Insígnia exclusiva para Mestres e Administradores do Codex.",
    group: "social",
    tier: "mythic",
    icon: "ShieldAlert",
    target: 1,
    measure: (m) => (m.isStaffRole ? 1 : 0),
  },
];

export function evaluateUserAchievements(
  ctx: AchievementEvaluationContext
): UserAchievementsReport {
  const metrics = computeMetrics(ctx);
  const tierOrder: AchievementTier[] = [
    "common",
    "uncommon",
    "rare",
    "epic",
    "legendary",
    "mythic",
  ];

  const countsByTier = tierOrder.reduce(
    (acc, tier) => {
      acc[tier] = { unlocked: 0, total: 0 };
      return acc;
    },
    {} as Record<AchievementTier, { unlocked: number; total: number }>
  );

  let totalPoints = 0;
  let earnedPoints = 0;

  const all: EvaluatedAchievement[] = ACHIEVEMENT_CATALOG.map((def) => {
    const raw = Math.max(0, def.measure(metrics));
    const current = Math.min(raw, def.target);
    const unlocked = raw >= def.target;
    const points = ACHIEVEMENT_TIER_META[def.tier].points;

    countsByTier[def.tier].total += 1;
    totalPoints += points;
    if (unlocked) {
      countsByTier[def.tier].unlocked += 1;
      earnedPoints += points;
    }

    return {
      id: def.id,
      title: def.title,
      description: def.description,
      group: def.group,
      tier: def.tier,
      icon: def.icon,
      current,
      target: def.target,
      unlocked,
      progressPct: Math.min(100, Math.round((current / def.target) * 100)),
      points,
    };
  });

  const unlocked = all.filter((a) => a.unlocked);
  const locked = all.filter((a) => !a.unlocked);

  return {
    all,
    unlocked,
    locked,
    totalCount: all.length,
    unlockedCount: unlocked.length,
    totalPoints,
    earnedPoints,
    completionPct:
      all.length > 0 ? Math.round((unlocked.length / all.length) * 100) : 0,
    countsByTier,
  };
}
