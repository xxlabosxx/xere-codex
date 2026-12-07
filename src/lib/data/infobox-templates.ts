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
  color: string;
  badgeClass: string;
  fields: InfoboxFieldSchema[];
}

export const PAGE_CATEGORIES: Record<PageCategory, CategoryMeta> = {
  location: {
    id: "location",
    label: "Reino / Local",
    pluralLabel: "Reinos e Locais",
    color: "#d97706",
    badgeClass: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    fields: [
      { key: "region", label: "Reino / Região", placeholder: "Ex: Costa Norte" },
      { key: "location_type", label: "Tipo", placeholder: "Capital, Cidade, Bairro, Masmorra..." },
      { key: "ruler", label: "Governante / Líder", placeholder: "Ex: Conselho das Guildas" },
      { key: "population", label: "População", placeholder: "Ex: ~32.000 habitantes" },
      { key: "factions", label: "Facções Presentes", placeholder: "Ex: Guarda de Ferro, Liga Arcana" },
      { key: "notable_places", label: "Pontos de Interesse", placeholder: "Ex: Torre do Sino, Cais Rubro" },
      { key: "status", label: "Status", placeholder: "Próspera, Em ruínas, Sitiada..." },
    ],
  },
  character: {
    id: "character",
    label: "Personagem / NPC",
    pluralLabel: "Personagens e NPCs",
    color: "#38bdf8",
    badgeClass: "bg-sky-500/15 text-sky-400 border-sky-500/30",
    fields: [
      { key: "race", label: "Raça / Espécie", placeholder: "Ex: Meio-Elfo, Anão..." },
      { key: "class_or_role", label: "Classe / Ocupação", placeholder: "Ex: Arquimago, Ferreiro, Capitão" },
      { key: "affiliation", label: "Afiliação", placeholder: "Ex: Ordem do Crepúsculo" },
      { key: "current_location", label: "Localização Atual", placeholder: "Ex: Porto de Valdris" },
      { key: "first_appearance", label: "Primeira Aparição", placeholder: "Ex: Sessão 04" },
      { key: "player_name", label: "Jogador (se PJ)", placeholder: "Deixe vazio para NPC" },
      { key: "status", label: "Status", placeholder: "Vivo, Morto, Desaparecido..." },
    ],
  },
  item: {
    id: "item",
    label: "Item",
    pluralLabel: "Itens e Artefatos",
    color: "#a855f7",
    badgeClass: "bg-purple-500/15 text-purple-400 border-purple-500/30",
    fields: [
      { key: "item_type", label: "Tipo", placeholder: "Arma, Relíquia, Grimório, Poção..." },
      { key: "rarity", label: "Raridade", placeholder: "Comum, Raro, Lendário, Único..." },
      { key: "owner", label: "Portador Atual", placeholder: "Ex: Sir Kaelen" },
      { key: "origin", label: "Origem", placeholder: "Ex: Forjas de Khar-Dum" },
      { key: "properties", label: "Propriedades", placeholder: "Resumo de efeitos/habilidades" },
      { key: "status", label: "Status", placeholder: "Em posse, Perdido, Destruído..." },
    ],
  },
  faction: {
    id: "faction",
    label: "Facção / Organização",
    pluralLabel: "Facções e Organizações",
    color: "#ef4444",
    badgeClass: "bg-rose-500/15 text-rose-400 border-rose-500/30",
    fields: [
      { key: "leader", label: "Líder", placeholder: "Ex: Grão-Mestre Vorian" },
      { key: "headquarters", label: "Sede", placeholder: "Ex: Cidadela Alta" },
      { key: "alignment_or_goal", label: "Objetivo / Natureza", placeholder: "Ex: Preservar relíquias proibidas" },
      { key: "allies", label: "Aliados", placeholder: "Ex: Coroa do Sul" },
      { key: "rivals", label: "Rivais", placeholder: "Ex: Irmandade das Sombras" },
      { key: "status", label: "Status", placeholder: "Ativa, Clandestina, Dissolvida..." },
    ],
  },
  event: {
    id: "event",
    label: "Evento / Sessão",
    pluralLabel: "Eventos e Sessões",
    color: "#10b981",
    badgeClass: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    fields: [
      { key: "campaign_or_oneshot", label: "Campanha / One-shot", placeholder: "Ex: Campanha Principal #18" },
      { key: "gm_name", label: "Mestre Responsável", placeholder: "Nome do GM da sessão" },
      { key: "in_world_date", label: "Data no Mundo", placeholder: "Ex: 14 de Brumas, Era 4" },
      { key: "real_date", label: "Data Real", placeholder: "Ex: 05/12/2026" },
      { key: "location", label: "Local", placeholder: "Ex: Vale das Cinzas" },
      { key: "participants", label: "Participantes", placeholder: "Personagens / grupos envolvidos" },
    ],
  },
  note: {
    id: "note",
    label: "Nota Livre",
    pluralLabel: "Notas Gerais",
    color: "#94a3b8",
    badgeClass: "bg-slate-500/15 text-slate-300 border-slate-500/30",
    fields: [
      { key: "status", label: "Classificação", placeholder: "Lore, Cosmologia, Regra da Casa..." },
    ],
  },
  other: {
    id: "other",
    label: "Outros",
    pluralLabel: "Outros Temas",
    color: "#14b8a6",
    badgeClass: "bg-teal-500/15 text-teal-400 border-teal-500/30",
    fields: [
      { key: "subtype", label: "Subtipo / Tema", placeholder: "Magia, Bestiário, Religião, Raça..." },
      { key: "origin", label: "Origem / Relação", placeholder: "Ex: Plano Astral, Floresta Sul" },
      { key: "status", label: "Status", placeholder: "Ativo, Raro, Extinto, Proibido..." },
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
