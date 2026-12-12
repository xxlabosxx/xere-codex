import type React from "react";
import type {
  CategoryFieldSchema,
  CategoryInput,
  PinType,
  WikiCategory,
} from "@/lib/data/types";
import { slugify } from "@/lib/markdown/wikilinks";

export type InfoboxFieldSchema = CategoryFieldSchema;
export type CategoryMeta = WikiCategory;

export const UNCATEGORIZED_ID = "uncategorized";

export const UNCATEGORIZED_CATEGORY: WikiCategory = {
  id: UNCATEGORIZED_ID,
  label: "Sem categoria",
  pluralLabel: "Sem categoria",
  titlePlaceholder: "Título da página",
  color: "#64748b",
  badgeClass: "border",
  fields: [],
  order: 9999,
};

export const CATEGORY_COLOR_PRESETS = [
  "#d97706", // Âmbar
  "#38bdf8", // Céu
  "#a855f7", // Roxo
  "#ef4444", // Rubro
  "#10b981", // Esmeralda
  "#14b8a6", // Turquesa
  "#f43f5e", // Rosa
  "#eab308", // Ouro
  "#6366f1", // Índigo
  "#84cc16", // Lima
  "#ec4899", // Magenta
  "#94a3b8", // Ardósia
];

export function getCategoryBadgeStyle(color: string): React.CSSProperties {
  const hex = /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#94a3b8";
  return {
    backgroundColor: `${hex}22`,
    color: hex,
    borderColor: `${hex}55`,
  };
}

export const DEFAULT_CATEGORIES: WikiCategory[] = [
  {
    id: "location",
    label: "Reino / Local",
    pluralLabel: "Reinos e Locais",
    titlePlaceholder: "Nome do local",
    color: "#d97706",
    badgeClass: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    order: 0,
    fields: [
      { key: "region", label: "Reino / Região", placeholder: "Nome do reino ou região" },
      { key: "location_type", label: "Tipo", placeholder: "Tipo do local" },
      { key: "climate", label: "Clima / Bioma", placeholder: "Ex.: Floresta, Montanha, Costeiro, Deserto" },
      { key: "danger_level", label: "Nível de Perigo", placeholder: "Ex.: Seguro, Baixo, Médio, Alto, Mortal" },
      { key: "ruler", label: "Governante / Líder", placeholder: "Nome do governante ou líder" },
      { key: "population", label: "População", placeholder: "Ex.: 1.200 ou 50 mil" },
      { key: "factions", label: "Facções Presentes", placeholder: "Facções presentes no local" },
      { key: "notable_places", label: "Pontos de Interesse", placeholder: "Pontos de interesse do local" },
      { key: "status", label: "Status", placeholder: "Situação atual do local" },
    ],
  },
  {
    id: "character",
    label: "Personagem / NPC",
    pluralLabel: "Personagens e NPCs",
    titlePlaceholder: "Nome do personagem",
    color: "#38bdf8",
    badgeClass: "bg-sky-500/15 text-sky-400 border-sky-500/30",
    order: 1,
    fields: [
      { key: "race", label: "Raça / Espécie", placeholder: "Raça ou espécie" },
      { key: "class_or_role", label: "Classe / Ocupação", placeholder: "Classe ou ocupação" },
      { key: "affiliation", label: "Afiliação", placeholder: "Facção ou organização" },
      { key: "current_location", label: "Localização Atual", placeholder: "Localização atual" },
      { key: "height", label: "Altura", placeholder: "Ex.: 1.80m ou 180cm" },
      { key: "weight", label: "Peso", placeholder: "Ex.: 75kg" },
      { key: "age", label: "Idade", placeholder: "Ex.: 28 anos" },
      { key: "first_appearance", label: "Primeira Aparição", placeholder: "Sessão ou evento de estreia" },
      { key: "player_name", label: "Jogador (se PJ)", placeholder: "Nome do jogador (deixe vazio para NPC)" },
      { key: "status", label: "Status", placeholder: "Status atual do personagem" },
    ],
  },
  {
    id: "item",
    label: "Item",
    pluralLabel: "Itens e Artefatos",
    titlePlaceholder: "Nome do item",
    color: "#a855f7",
    badgeClass: "bg-purple-500/15 text-purple-400 border-purple-500/30",
    order: 2,
    fields: [
      { key: "item_type", label: "Tipo", placeholder: "Tipo do item" },
      { key: "rarity", label: "Raridade", placeholder: "Ex.: Comum, Incomum, Raro, Lendário" },
      { key: "owner", label: "Portador Atual", placeholder: "Nome do portador atual" },
      { key: "origin", label: "Origem", placeholder: "Origem do item" },
      { key: "attunement", label: "Sintonização", placeholder: "Ex.: Sim ou Não" },
      { key: "estimated_value", label: "Valor Estimado", placeholder: "Ex.: 500 po" },
      { key: "item_weight", label: "Peso", placeholder: "Ex.: 2.5kg" },
      { key: "properties", label: "Propriedades", placeholder: "Resumo de efeitos ou habilidades" },
      { key: "status", label: "Status", placeholder: "Status atual do item" },
    ],
  },
  {
    id: "faction",
    label: "Facção / Organização",
    pluralLabel: "Facções e Organizações",
    titlePlaceholder: "Nome da facção",
    color: "#ef4444",
    badgeClass: "bg-rose-500/15 text-rose-400 border-rose-500/30",
    order: 3,
    fields: [
      { key: "leader", label: "Líder", placeholder: "Nome do líder" },
      { key: "headquarters", label: "Sede", placeholder: "Local da sede" },
      { key: "alignment_or_goal", label: "Objetivo / Natureza", placeholder: "Objetivo ou natureza da facção" },
      { key: "allies", label: "Aliados", placeholder: "Facções ou grupos aliados" },
      { key: "rivals", label: "Rivais", placeholder: "Facções ou grupos rivais" },
      { key: "status", label: "Status", placeholder: "Status atual da facção" },
    ],
  },
  {
    id: "event",
    label: "Evento / Sessão",
    pluralLabel: "Eventos e Sessões",
    titlePlaceholder: "Nome do evento ou sessão",
    color: "#10b981",
    badgeClass: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    order: 4,
    fields: [
      { key: "campaign_or_oneshot", label: "Campanha / One-shot", placeholder: "Nome da campanha ou one-shot" },
      { key: "gm_name", label: "Mestre Responsável", placeholder: "Nome do mestre da sessão" },
      { key: "in_world_date", label: "Data no Mundo", placeholder: "Data no calendário do mundo" },
      { key: "real_date", label: "Data Real", placeholder: "Data real da sessão" },
      { key: "location", label: "Local", placeholder: "Local do evento" },
      { key: "participants", label: "Participantes", placeholder: "Personagens ou grupos envolvidos" },
    ],
  },
  {
    id: "note",
    label: "Nota Livre",
    pluralLabel: "Notas Gerais",
    titlePlaceholder: "Título da nota",
    color: "#94a3b8",
    badgeClass: "bg-slate-500/15 text-slate-300 border-slate-500/30",
    order: 5,
    fields: [
      { key: "status", label: "Classificação", placeholder: "Classificação da nota" },
    ],
  },
  {
    id: "other",
    label: "Outros",
    pluralLabel: "Outros Temas",
    titlePlaceholder: "Título da página",
    color: "#14b8a6",
    badgeClass: "bg-teal-500/15 text-teal-400 border-teal-500/30",
    order: 6,
    fields: [
      { key: "subtype", label: "Subtipo / Tema", placeholder: "Subtipo ou tema" },
      { key: "origin", label: "Origem / Relação", placeholder: "Origem ou relação" },
      { key: "status", label: "Status", placeholder: "Status atual" },
    ],
  },
];

export const PAGE_CATEGORIES: Record<string, WikiCategory> = Object.fromEntries([
  ...DEFAULT_CATEGORIES.map((c) => [c.id, c]),
  [UNCATEGORIZED_ID, UNCATEGORIZED_CATEGORY],
]);

/**
 * Resolve metadados da categoria a partir da lista ativa de categorias.
 * Caso a categoria tenha sido excluída ou seja "uncategorized", retorna "Sem categoria".
 */
export function resolveCategoryMeta(
  categoryId: string | null | undefined,
  categories: WikiCategory[] = DEFAULT_CATEGORIES
): WikiCategory {
  if (!categoryId || categoryId === UNCATEGORIZED_ID) {
    return UNCATEGORIZED_CATEGORY;
  }
  const found = categories.find((c) => c.id === categoryId);
  return found ?? UNCATEGORIZED_CATEGORY;
}

export function makeUniqueCategoryId(
  label: string,
  existingIds: string[]
): string {
  const reserved = new Set([
    UNCATEGORIZED_ID,
    "all",
    ...existingIds.map((id) => id.toLowerCase()),
  ]);
  const base = slugify(label) || "categoria";
  let candidate = base;
  let counter = 2;
  while (reserved.has(candidate.toLowerCase())) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

export function normalizeCategoryFields(
  fields?: CategoryFieldSchema[]
): CategoryFieldSchema[] {
  if (!Array.isArray(fields)) return [];
  const usedKeys = new Set<string>(["custom_fields"]);
  const result: CategoryFieldSchema[] = [];

  for (const f of fields) {
    const label = (f.label ?? "").trim();
    if (!label) continue;
    const rawKey = (f.key ?? "").trim() || slugify(label).replace(/-/g, "_");
    let key = rawKey.replace(/^_+/, "") || "campo";
    let n = 2;
    while (usedKeys.has(key)) {
      key = `${rawKey}_${n}`;
      n += 1;
    }
    usedKeys.add(key);
    result.push({
      key,
      label,
      placeholder: (f.placeholder ?? "").trim() || label,
    });
  }

  return result;
}

export function buildCategoryFromInput(
  id: string,
  input: CategoryInput,
  order: number
): WikiCategory {
  const label = input.label.trim();
  if (!label) {
    throw new Error("O nome da categoria é obrigatório.");
  }
  const pluralLabel = input.pluralLabel?.trim() || label;
  const titlePlaceholder =
    input.titlePlaceholder?.trim() || `Nome (${label.toLowerCase()})`;
  const color = /^#[0-9a-fA-F]{6}$/.test(input.color.trim())
    ? input.color.trim()
    : "#d97706";

  return {
    id,
    label,
    pluralLabel,
    titlePlaceholder,
    color,
    badgeClass: "border",
    fields: normalizeCategoryFields(input.fields),
    order,
  };
}

export function mergeBuiltinCategoryFields(
  categories: WikiCategory[]
): WikiCategory[] {
  const defaultById = new Map(DEFAULT_CATEGORIES.map((c) => [c.id, c]));
  const codexNewKeysByCat: Record<string, string[]> = {
    character: ["height", "weight", "age"],
    item: ["attunement", "estimated_value", "item_weight"],
    location: ["climate", "danger_level"],
  };

  return categories.map((cat) => {
    const extraKeys = codexNewKeysByCat[cat.id];
    const builtin = defaultById.get(cat.id);
    if (!extraKeys || !builtin) return cat;

    const existingKeys = new Set(cat.fields.map((f) => f.key));
    const missingFields = builtin.fields.filter(
      (f) => extraKeys.includes(f.key) && !existingKeys.has(f.key)
    );
    if (missingFields.length === 0) return cat;

    // Insere os campos novos antes de "status" (se houver), ou ao final
    const statusIdx = cat.fields.findIndex((f) => f.key === "status");
    const nextFields =
      statusIdx >= 0
        ? [
            ...cat.fields.slice(0, statusIdx),
            ...missingFields,
            ...cat.fields.slice(statusIdx),
          ]
        : [...cat.fields, ...missingFields];

    return { ...cat, fields: nextFields };
  });
}

export const PIN_TYPES: Record<
  PinType,
  { label: string; defaultColor: string; symbol: string }
> = {
  capital: { label: "Capital", defaultColor: "#f59e0b", symbol: "♛" },
  city: { label: "Cidade", defaultColor: "#d97706", symbol: "◆" },
  village: { label: "Vila / Povoado", defaultColor: "#10b981", symbol: "●" },
  dungeon: { label: "Masmorra / Ruína", defaultColor: "#ef4444", symbol: "☠" },
  landmark: { label: "Ponto de Interesse", defaultColor: "#a855f7", symbol: "★" },
  port: { label: "Porto", defaultColor: "#38bdf8", symbol: "⚓" },
  camp: { label: "Acampamento / Forte", defaultColor: "#84cc16", symbol: "▲" },
  other: { label: "Outro", defaultColor: "#14b8a6", symbol: "✦" },
};
