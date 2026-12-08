import type { InfoboxData, PageCategory, PinType } from "@/lib/data/types";

export interface InfoboxFieldSchema {
  key: keyof InfoboxData & string;
  label: string;
  placeholder: string;
}

export interface CategoryMeta {
  id: PageCategory;
  label: string;
  pluralLabel: string;
  titlePlaceholder: string;
  color: string;
  badgeClass: string;
  fields: InfoboxFieldSchema[];
}

export const PAGE_CATEGORIES: Record<PageCategory, CategoryMeta> = {
  location: {
    id: "location",
    label: "Reino / Local",
    pluralLabel: "Reinos e Locais",
    titlePlaceholder: "Nome do local",
    color: "#d97706",
    badgeClass: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    fields: [
      { key: "region", label: "Reino / Região", placeholder: "Nome do reino ou região" },
      { key: "location_type", label: "Tipo", placeholder: "Tipo do local" },
      { key: "ruler", label: "Governante / Líder", placeholder: "Nome do governante ou líder" },
      { key: "population", label: "População", placeholder: "População estimada" },
      { key: "factions", label: "Facções Presentes", placeholder: "Facções presentes no local" },
      { key: "notable_places", label: "Pontos de Interesse", placeholder: "Pontos de interesse do local" },
      { key: "status", label: "Status", placeholder: "Situação atual do local" },
    ],
  },
  character: {
    id: "character",
    label: "Personagem / NPC",
    pluralLabel: "Personagens e NPCs",
    titlePlaceholder: "Nome do personagem",
    color: "#38bdf8",
    badgeClass: "bg-sky-500/15 text-sky-400 border-sky-500/30",
    fields: [
      { key: "race", label: "Raça / Espécie", placeholder: "Raça ou espécie" },
      { key: "class_or_role", label: "Classe / Ocupação", placeholder: "Classe ou ocupação" },
      { key: "affiliation", label: "Afiliação", placeholder: "Facção ou organização" },
      { key: "current_location", label: "Localização Atual", placeholder: "Localização atual" },
      { key: "first_appearance", label: "Primeira Aparição", placeholder: "Sessão ou evento de estreia" },
      { key: "player_name", label: "Jogador (se PJ)", placeholder: "Nome do jogador (deixe vazio para NPC)" },
      { key: "status", label: "Status", placeholder: "Status atual do personagem" },
    ],
  },
  item: {
    id: "item",
    label: "Item",
    pluralLabel: "Itens e Artefatos",
    titlePlaceholder: "Nome do item",
    color: "#a855f7",
    badgeClass: "bg-purple-500/15 text-purple-400 border-purple-500/30",
    fields: [
      { key: "item_type", label: "Tipo", placeholder: "Tipo do item" },
      { key: "rarity", label: "Raridade", placeholder: "Raridade do item" },
      { key: "owner", label: "Portador Atual", placeholder: "Nome do portador atual" },
      { key: "origin", label: "Origem", placeholder: "Origem do item" },
      { key: "properties", label: "Propriedades", placeholder: "Resumo de efeitos ou habilidades" },
      { key: "status", label: "Status", placeholder: "Status atual do item" },
    ],
  },
  faction: {
    id: "faction",
    label: "Facção / Organização",
    pluralLabel: "Facções e Organizações",
    titlePlaceholder: "Nome da facção",
    color: "#ef4444",
    badgeClass: "bg-rose-500/15 text-rose-400 border-rose-500/30",
    fields: [
      { key: "leader", label: "Líder", placeholder: "Nome do líder" },
      { key: "headquarters", label: "Sede", placeholder: "Local da sede" },
      { key: "alignment_or_goal", label: "Objetivo / Natureza", placeholder: "Objetivo ou natureza da facção" },
      { key: "allies", label: "Aliados", placeholder: "Facções ou grupos aliados" },
      { key: "rivals", label: "Rivais", placeholder: "Facções ou grupos rivais" },
      { key: "status", label: "Status", placeholder: "Status atual da facção" },
    ],
  },
  event: {
    id: "event",
    label: "Evento / Sessão",
    pluralLabel: "Eventos e Sessões",
    titlePlaceholder: "Nome do evento ou sessão",
    color: "#10b981",
    badgeClass: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    fields: [
      { key: "campaign_or_oneshot", label: "Campanha / One-shot", placeholder: "Nome da campanha ou one-shot" },
      { key: "gm_name", label: "Mestre Responsável", placeholder: "Nome do mestre da sessão" },
      { key: "in_world_date", label: "Data no Mundo", placeholder: "Data no calendário do mundo" },
      { key: "real_date", label: "Data Real", placeholder: "Data real da sessão" },
      { key: "location", label: "Local", placeholder: "Local do evento" },
      { key: "participants", label: "Participantes", placeholder: "Personagens ou grupos envolvidos" },
    ],
  },
  note: {
    id: "note",
    label: "Nota Livre",
    pluralLabel: "Notas Gerais",
    titlePlaceholder: "Título da nota",
    color: "#94a3b8",
    badgeClass: "bg-slate-500/15 text-slate-300 border-slate-500/30",
    fields: [
      { key: "status", label: "Classificação", placeholder: "Classificação da nota" },
    ],
  },
  other: {
    id: "other",
    label: "Outros",
    pluralLabel: "Outros Temas",
    titlePlaceholder: "Título da página",
    color: "#14b8a6",
    badgeClass: "bg-teal-500/15 text-teal-400 border-teal-500/30",
    fields: [
      { key: "subtype", label: "Subtipo / Tema", placeholder: "Subtipo ou tema" },
      { key: "origin", label: "Origem / Relação", placeholder: "Origem ou relação" },
      { key: "status", label: "Status", placeholder: "Status atual" },
    ],
  },
};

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
