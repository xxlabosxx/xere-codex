import type {
  AuditLog,
  MapPin,
  PageLink,
  PageRevision,
  PageSpoilerAccess,
  ProfileWallPost,
  UserProfile,
  WikiCategory,
  WikiMap,
  WikiPage,
  WikiSettings,
} from "@/lib/data/types";
import { DEFAULT_CATEGORIES } from "@/lib/data/infobox-templates";

export interface LocalStoreState {
  settings: WikiSettings;
  categories: WikiCategory[];
  profiles: UserProfile[];
  currentUserId: string | null;
  pages: WikiPage[];
  revisions: PageRevision[];
  links: PageLink[];
  spoilerAccess: PageSpoilerAccess[];
  maps: WikiMap[];
  pins: MapPin[];
  auditLogs: AuditLog[];
  wallPosts?: ProfileWallPost[];
}

const DEMO_MAP_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" width="1600" height="1000">
  <defs>
    <radialGradient id="ocean" cx="50%" cy="50%" r="70%">
      <stop offset="0%" stop-color="#172436" />
      <stop offset="100%" stop-color="#0b121c" />
    </radialGradient>
    <linearGradient id="land" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#2c2923" />
      <stop offset="50%" stop-color="#3a3328" />
      <stop offset="100%" stop-color="#24201b" />
    </linearGradient>
    <pattern id="grid" width="80" height="80" patternUnits="userSpaceOnUse">
      <path d="M 80 0 L 0 0 0 80" fill="none" stroke="#d97706" stroke-opacity="0.08" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="1600" height="1000" fill="url(#ocean)"/>
  <rect width="1600" height="1000" fill="url(#grid)"/>
  <!-- Continente Principal -->
  <path d="M 210 220 Q 320 120 520 150 Q 720 110 890 190 Q 1080 140 1260 230 Q 1410 310 1370 490 Q 1340 650 1180 760 Q 980 860 800 790 Q 650 740 540 830 Q 340 870 230 710 Q 150 540 180 370 Z" fill="url(#land)" stroke="#d97706" stroke-opacity="0.45" stroke-width="3"/>
  <!-- Ilha do Leste -->
  <path d="M 1290 660 Q 1400 620 1460 710 Q 1490 810 1390 870 Q 1270 860 1250 760 Z" fill="url(#land)" stroke="#d97706" stroke-opacity="0.4" stroke-width="2.5"/>
  <!-- Cordilheira do Norte -->
  <path d="M 450 260 L 490 210 L 530 260 L 570 205 L 615 260 L 655 215 L 700 265" fill="none" stroke="#a89070" stroke-width="3" stroke-linecap="round"/>
  <path d="M 740 280 L 780 230 L 820 280 L 865 225 L 910 280" fill="none" stroke="#a89070" stroke-width="3" stroke-linecap="round"/>
  <!-- Rio Principal -->
  <path d="M 620 270 Q 640 410 560 520 Q 490 630 560 790" fill="none" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="5" stroke-linecap="round"/>
  <path d="M 850 290 Q 920 420 1040 490 Q 1160 560 1230 700" fill="none" stroke="#38bdf8" stroke-opacity="0.4" stroke-width="4" stroke-linecap="round"/>
  <!-- Rosa dos Ventos -->
  <g transform="translate(140, 140)" stroke="#d97706" stroke-opacity="0.6" fill="none">
    <circle cx="0" cy="0" r="42" stroke-width="1.5"/>
    <path d="M 0 -52 L 8 -8 L 52 0 L 8 8 L 0 52 L -8 8 L -52 0 L -8 -8 Z" fill="#d97706" fill-opacity="0.18" stroke-width="1.5"/>
    <text x="0" y="-60" text-anchor="middle" fill="#f59e0b" font-size="14" font-family="serif" stroke="none">N</text>
  </g>
  <text x="800" y="950" text-anchor="middle" fill="#d97706" fill-opacity="0.35" font-size="22" font-family="serif" letter-spacing="8">MAPA DEMO INTERATIVO</text>
</svg>`;

export const DEMO_MAP_IMAGE_URL = `data:image/svg+xml;utf8,${encodeURIComponent(
  DEMO_MAP_SVG
)}`;

export function createDemoSeed(): LocalStoreState {
  const now = "2026-12-01T18:00:00.000Z";

  const profiles: UserProfile[] = [
    {
      id: "demo-admin",
      email: "admin@mesa.rpg",
      display_name: "Mestre Fundador (Admin)",
      avatar_url: null,
      role: "admin",
      status: "active",
      approved_by: null,
      approved_at: now,
      created_at: now,
      profile_data: {
        avatar_frame: "celestial_gold",
        theme_colors: {
          accentHex: "#f59e0b",
        },
        quote_text: "Toda boa mesa começa com uma fogueira e um mapa inacabado em [[Valdris]].",
        quote_author: "Mestre Fundador",
        bio_md: "Guardando as crônicas, one-shots e segredos de **X'ere**. Confira nossa capital em [[Valdris]] e as expedições às [[Ruínas de Kar-Vesh]].",
        favorite_page_ids: ["page-valdris"],
      },
    },
    {
      id: "demo-gm",
      email: "comestre@mesa.rpg",
      display_name: "Co-Mestre Helena (GM)",
      avatar_url: null,
      role: "gm",
      status: "active",
      approved_by: "demo-admin",
      approved_at: now,
      created_at: now,
      profile_data: {
        avatar_frame: "arcane_runes",
        theme_colors: {
          accentHex: "#38bdf8",
        },
        quote_text: "Os dados nunca esquecem uma rolagem natural 1.",
        bio_md: "Co-mestrando arcos paralelos e one-shots experimentais.",
      },
    },
    {
      id: "demo-player",
      email: "jogador@mesa.rpg",
      display_name: "Lucas (Jogador)",
      avatar_url: null,
      role: "player",
      status: "active",
      approved_by: "demo-admin",
      approved_at: now,
      created_at: now,
      profile_data: {
        avatar_frame: "dragon_fire",
        theme_colors: {
          accentHex: "#a855f7",
        },
        favorite_page_ids: ["page-bussola"],
      },
    },
    {
      id: "demo-pending",
      email: "convidado@mesa.rpg",
      display_name: "Mariana (Aguardando)",
      avatar_url: null,
      role: "player",
      status: "pending",
      approved_by: null,
      approved_at: null,
      created_at: "2026-12-06T21:15:00.000Z",
    },
  ];

  const pages: WikiPage[] = [
    {
      id: "page-valdris",
      slug: "valdris",
      title: "Valdris",
      folder_path: "/Reinos/Costa Norte",
      category: "location",
      summary:
        "Cidade-estado portuária construída sobre falésias de basalto, ponto de partida de diversas one-shots e da campanha principal.",
      cover_image_url: null,
      infobox_data: {
        region: "Costa Norte",
        location_type: "Cidade-Estado Portuária",
        climate: "Costeiro, Temperado",
        danger_level: "Baixo",
        ruler: "Conselho das Sete Velas",
        population: "~48.000 habitantes",
        factions: "Liga dos Cartógrafos, Guarda do Cais",
        notable_places: "Farol de Âmbar, Mercado Flutuante, Cidadela Baixa",
        status: "Próspera",
      },
      tags: ["cidade", "porto", "campanha-principal"],
      is_spoiler: false,
      created_by: "demo-admin",
      updated_by: "demo-gm",
      created_at: now,
      updated_at: "2026-12-05T20:00:00.000Z",
      deleted_at: null,
      deleted_by: null,
      content_md: `# Valdris, a Cidade das Sete Velas

**Valdris** é o maior entreposto comercial da Costa Norte. Quase todas as expedições que rumam para as [[Ruínas de Kar-Vesh]] abastecem seus navios aqui.

> [!tip] Para Mestres e Jogadores
> Esta cidade é cenário recorrente tanto da campanha principal quanto de one-shots urbanas. Sinta-se livre para adicionar novos bairros, tavernas e NPCs!

## Bairros Principais

### Distrito do Farol
Abriga a sede da [[Liga dos Cartógrafos]] e a residência oficial da arquimaga [[Lyra Vance]].

### Cais Rubro
Região boêmia e perigosa onde mercenários são contratados. Rumores ligam os armazéns abandonados a uma relíquia conhecida como [[Bússola de Obsidiana]].

## Eventos Recentes
- Foi aqui que os heróis se reuniram durante a [[Sessão 01 — Juramento no Cais]].
`,
    },
    {
      id: "page-lyra",
      slug: "lyra-vance",
      title: "Lyra Vance",
      folder_path: "/Personagens/NPCs",
      category: "character",
      summary:
        "Arquimaga cartógrafa que financia expedições em busca de mapas anteriores à Queda.",
      cover_image_url: null,
      infobox_data: {
        race: "Humana",
        class_or_role: "Maga, Cartógrafa",
        affiliation: "Liga dos Cartógrafos, Conselho das Sete Velas",
        current_location: "Valdris",
        height: "1.68m",
        weight: "58kg",
        age: "36 anos",
        first_appearance: "Sessão 01 — Juramento no Cais",
        status: "Viva",
      },
      tags: ["npc", "aliada", "arcano"],
      is_spoiler: false,
      created_by: "demo-gm",
      updated_by: "demo-gm",
      created_at: now,
      updated_at: "2026-12-04T19:00:00.000Z",
      deleted_at: null,
      deleted_by: null,
      content_md: `# Lyra Vance

Líder respeitada da [[Liga dos Cartógrafos]] em [[Valdris]]. Lyra mantém um acervo imenso de pergaminhos antigos e costuma contratar grupos independentes para explorar locais remotos como as [[Ruínas de Kar-Vesh]].

## Motivações
Busca reconstruir o mapa completo do continente antes do cataclismo e desconfia que a [[Bússola de Obsidiana]] aponte para algo maior do que tesouros.
`,
    },
    {
      id: "page-liga",
      slug: "liga-dos-cartografos",
      title: "Liga dos Cartógrafos",
      folder_path: "/Facções",
      category: "faction",
      summary:
        "Guilda de exploradores, magos e navegadores que cataloga rotas seguras pelo mundo.",
      cover_image_url: null,
      infobox_data: {
        leader: "Lyra Vance",
        headquarters: "Valdris (Distrito do Farol)",
        alignment_or_goal: "Mapear regiões inexploradas e preservar conhecimento",
        allies: "Conselho das Sete Velas",
        rivals: "Círculo da Cinza",
        status: "Ativa",
      },
      tags: ["faccao", "guilda", "exploracao"],
      is_spoiler: false,
      created_by: "demo-admin",
      updated_by: "demo-admin",
      created_at: now,
      updated_at: now,
      deleted_at: null,
      deleted_by: null,
      content_md: `# Liga dos Cartógrafos

Fundada há três séculos em [[Valdris]], a Liga mantém postos avançados em diversas cidades e paga generosamente por relatos precisos de expedições.

Sob o comando de [[Lyra Vance]], qualquer aventureiro pode registrar descobertas em seus arquivos compartilhados.
`,
    },
    {
      id: "page-bussola",
      slug: "bussola-de-obsidiana",
      title: "Bússola de Obsidiana",
      folder_path: "/Itens",
      category: "item",
      summary:
        "Artefato antigo cuja agulha não aponta para o norte magnético, mas para fendas planares adormecidas.",
      cover_image_url: null,
      infobox_data: {
        item_type: "Artefato de Navegação",
        rarity: "Lendário",
        owner: "Desconhecido (visto em Valdris)",
        origin: "Ruínas de Kar-Vesh",
        attunement: "Sim",
        estimated_value: "12.000 po",
        item_weight: "0.4kg",
        properties: "Detecta distorções planares em um raio de 50 léguas",
        status: "Em disputa",
      },
      tags: ["item", "artefato", "campanha-principal"],
      is_spoiler: false,
      created_by: "demo-player",
      updated_by: "demo-player",
      created_at: "2026-12-03T16:00:00.000Z",
      updated_at: "2026-12-03T16:00:00.000Z",
      deleted_at: null,
      deleted_by: null,
      content_md: `# Bússola de Obsidiana

Relíquia esculpida em vidro vulcânico negro, supostamente forjada nas [[Ruínas de Kar-Vesh]].

## Registros Conhecidos
Durante a [[Sessão 01 — Juramento no Cais]], descobriu-se que a bússola reage à proximidade de [[Lyra Vance]], embora ninguém saiba o porquê.
`,
    },
    {
      id: "page-ruinas",
      slug: "ruinas-de-kar-vesh",
      title: "Ruínas de Kar-Vesh",
      folder_path: "/Reinos/Cordilheira",
      category: "location",
      summary:
        "Fortaleza anã soterrada nas montanhas do norte, palco de diversas one-shots de exploração.",
      cover_image_url: null,
      infobox_data: {
        region: "Cordilheira do Norte",
        location_type: "Masmorra / Ruína Antiga",
        climate: "Montanha, Subterrâneo",
        danger_level: "Mortal",
        ruler: "Abandonada",
        population: "0",
        status: "Perigosa",
      },
      tags: ["masmorra", "one-shot", "norte"],
      is_spoiler: false,
      created_by: "demo-admin",
      updated_by: "demo-admin",
      created_at: now,
      updated_at: now,
      deleted_at: null,
      deleted_by: null,
      content_md: `# Ruínas de Kar-Vesh

Antiga cidadela subterrânea a cinco dias de marcha ao norte de [[Valdris]]. Foi o berço da [[Bússola de Obsidiana]].

> [!warning] Zona de Risco
> Expedições sem guia da [[Liga dos Cartógrafos]] raramente retornam dos níveis inferiores.
`,
    },
    {
      id: "page-sessao-01",
      slug: "sessao-01-juramento-no-cais",
      title: "Sessão 01 — Juramento no Cais",
      folder_path: "/Eventos/Campanha Principal",
      category: "event",
      summary:
        "O encontro inicial do grupo em Valdris e a descoberta do roubo da Bússola de Obsidiana.",
      cover_image_url: null,
      infobox_data: {
        campaign_or_oneshot: "Campanha Principal #01",
        gm_name: "Mestre Fundador",
        in_world_date: "12 de Outono, Era 4",
        real_date: "15/11/2026",
        location: "Valdris",
        participants: "Grupo da Mesa, Lyra Vance",
      },
      tags: ["sessao", "campanha-principal"],
      is_spoiler: false,
      created_by: "demo-player",
      updated_by: "demo-player",
      created_at: "2026-12-02T22:00:00.000Z",
      updated_at: "2026-12-02T22:00:00.000Z",
      deleted_at: null,
      deleted_by: null,
      content_md: `# Sessão 01 — Juramento no Cais

O grupo foi contratado por [[Lyra Vance]] em [[Valdris]] para recuperar um baú contrabandeado no Cais Rubro. Dentro dele havia pistas apontando para a [[Bússola de Obsidiana]] e um mapa antigo das [[Ruínas de Kar-Vesh]].
`,
    },
    {
      id: "page-spoiler-segredo",
      slug: "pacto-do-eclipse-oculto",
      title: "Pacto do Eclipse Oculto",
      folder_path: "/Segredos dos Mestres",
      category: "note",
      summary:
        "Plano secreto do antagonista por trás das expedições nas Ruínas de Kar-Vesh.",
      cover_image_url: null,
      infobox_data: {
        status: "Segredo de Campanha",
      },
      tags: ["spoiler", "vilao", "ato-2"],
      is_spoiler: true,
      created_by: "demo-admin",
      updated_by: "demo-gm",
      created_at: now,
      updated_at: "2026-12-06T10:00:00.000Z",
      deleted_at: null,
      deleted_by: null,
      content_md: `# Pacto do Eclipse Oculto (Spoiler de Mestre)

> [!important] Confidencial
> Esta página é invisível para jogadores na wiki, na busca, no grafo e no mapa até que um Mestre libere o acesso individualmente.

A [[Bússola de Obsidiana]] não serve para encontrar tesouros: ela é a chave que destrava a câmara selada abaixo da Ilha do Leste, manipulando indiretamente a [[Liga dos Cartógrafos]].
`,
    },
    {
      id: "page-kaelen",
      slug: "kaelen-ferrogris",
      title: "Kaelen Ferrogris",
      folder_path: "/Personagens/NPCs",
      category: "character",
      summary:
        "Capitão anão veterano da Guarda do Cais e mestre ferreiro em Valdris.",
      cover_image_url: null,
      infobox_data: {
        race: "Anão",
        class_or_role: "Guerreiro, Ferreiro",
        affiliation: "Guarda do Cais, Liga dos Cartógrafos",
        current_location: "Valdris",
        height: "1.42m",
        weight: "84kg",
        age: "112 anos",
        status: "Vivo",
      },
      tags: ["npc", "aliado", "guerreiro"],
      is_spoiler: false,
      created_by: "demo-admin",
      updated_by: "demo-admin",
      created_at: now,
      updated_at: now,
      deleted_at: null,
      deleted_by: null,
      content_md: `# Kaelen Ferrogris

Veterano da guarda portuária de [[Valdris]], Kaelen frequentemente acompanha expedições financiadas por [[Lyra Vance]] portando a [[Lança do Sol Partido]].
`,
    },
    {
      id: "page-sera",
      slug: "sera-sombravento",
      title: "Sera Sombravento",
      folder_path: "/Personagens/NPCs",
      category: "character",
      summary:
        "Batedora elfa que desapareceu investigando rotas secretas nas montanhas do norte.",
      cover_image_url: null,
      infobox_data: {
        race: "Elfa da Floresta",
        class_or_role: "Ladina, Espiã",
        affiliation: "Círculo da Cinza",
        current_location: "Ruínas de Kar-Vesh",
        height: "1.76m",
        weight: "62kg",
        age: "185 anos",
        status: "Desaparecida",
      },
      tags: ["npc", "espia", "norte"],
      is_spoiler: false,
      created_by: "demo-gm",
      updated_by: "demo-gm",
      created_at: now,
      updated_at: now,
      deleted_at: null,
      deleted_by: null,
      content_md: `# Sera Sombravento

Antiga informante vista no [[Bosque de Cinza]] empunhando a [[Adaga da Maré]]. Desapareceu rumo às [[Ruínas de Kar-Vesh]].
`,
    },
    {
      id: "page-bortran",
      slug: "bortran-o-sem-rosto",
      title: "Bortran, o Sem-Rosto",
      folder_path: "/Personagens/Player",
      category: "character",
      summary:
        "Guardião silencioso de armadura antiga ligado a ordens rivais do continente.",
      cover_image_url: null,
      infobox_data: {
        race: "Construto",
        class_or_role: "Paladino, Guardião",
        affiliation: "Associação da Guilda, Calamidade",
        current_location: "Valdris",
        height: "2.05m",
        weight: "140kg",
        status: "Ativo",
      },
      tags: ["heroi", "arcano", "campanha-principal"],
      is_spoiler: false,
      created_by: "demo-player",
      updated_by: "demo-player",
      created_at: now,
      updated_at: now,
      deleted_at: null,
      deleted_by: null,
      content_md: `# Bortran, o Sem-Rosto

Chegou em [[Valdris]] durante a [[Sessão 01 — Juramento no Cais]] buscando pistas sobre a [[Bússola de Obsidiana]].
`,
    },
    {
      id: "page-adaga-mare",
      slug: "adaga-da-mare",
      title: "Adaga da Maré",
      folder_path: "/Itens",
      category: "item",
      summary:
        "Lâmina curva forjada com coral encantado que brilha quando há tempestade próxima.",
      cover_image_url: null,
      infobox_data: {
        item_type: "Arma, Adaga",
        rarity: "Incomum",
        owner: "Sera Sombravento",
        origin: "Valdris",
        attunement: "Não",
        estimated_value: "350 po",
        item_weight: "0.5kg",
        properties: "+1 em ataques sob chuva ou em alto-mar",
        status: "Em uso",
      },
      tags: ["item", "arma", "mar"],
      is_spoiler: false,
      created_by: "demo-gm",
      updated_by: "demo-gm",
      created_at: now,
      updated_at: now,
      deleted_at: null,
      deleted_by: null,
      content_md: `# Adaga da Maré

Forjada nos estaleiros arcanos de [[Valdris]] e carregada por [[Sera Sombravento]].
`,
    },
    {
      id: "page-lanca-sol",
      slug: "lanca-do-sol-partido",
      title: "Lança do Sol Partido",
      folder_path: "/Itens",
      category: "item",
      summary:
        "Lança rúnica resgatada das câmaras superiores de Kar-Vesh.",
      cover_image_url: null,
      infobox_data: {
        item_type: "Arma, Lança",
        rarity: "Muito Raro",
        owner: "Kaelen Ferrogris",
        origin: "Ruínas de Kar-Vesh",
        attunement: "Sim",
        estimated_value: "4.500 po",
        item_weight: "3.2kg",
        properties: "Emite luz solar intensa por 1 minuto",
        status: "Em uso",
      },
      tags: ["item", "arma", "artefato"],
      is_spoiler: false,
      created_by: "demo-admin",
      updated_by: "demo-admin",
      created_at: now,
      updated_at: now,
      deleted_at: null,
      deleted_by: null,
      content_md: `# Lança do Sol Partido

Relíquia encontrada nas [[Ruínas de Kar-Vesh]] e confiada a [[Kaelen Ferrogris]].
`,
    },
    {
      id: "page-bosque-cinza",
      slug: "bosque-de-cinza",
      title: "Bosque de Cinza",
      folder_path: "/Reinos/Costa Norte",
      category: "location",
      summary:
        "Floresta neblinosa ao leste de Valdris habitada por druidas e caçadores solitários.",
      cover_image_url: null,
      infobox_data: {
        region: "Costa Norte",
        location_type: "Floresta Antiga",
        climate: "Floresta, Neblinoso",
        danger_level: "Médio",
        ruler: "Druidas do Véu",
        population: "~800 habitantes",
        factions: "Druidas do Véu, Círculo da Cinza",
        status: "Vigiada",
      },
      tags: ["floresta", "one-shot", "costa-norte"],
      is_spoiler: false,
      created_by: "demo-gm",
      updated_by: "demo-gm",
      created_at: now,
      updated_at: now,
      deleted_at: null,
      deleted_by: null,
      content_md: `# Bosque de Cinza

Fica a meio dia de viagem de [[Valdris]]. [[Sera Sombravento]] usava suas trilhas ocultas para escapar da guarda.
`,
    },
  ];

  const revisions: PageRevision[] = pages.map((p) => ({
    id: `rev-${p.id}-1`,
    page_id: p.id,
    version_number: 1,
    title: p.title,
    content_md: p.content_md,
    infobox_data: p.infobox_data,
    tags: p.tags,
    change_note: "Versão inicial",
    author_id: p.created_by,
    created_at: p.created_at,
  }));

  const links: PageLink[] = [
    { id: "lnk-1", source_page_id: "page-valdris", target_page_id: "page-ruinas", target_title: "Ruínas de Kar-Vesh" },
    { id: "lnk-2", source_page_id: "page-valdris", target_page_id: "page-liga", target_title: "Liga dos Cartógrafos" },
    { id: "lnk-3", source_page_id: "page-valdris", target_page_id: "page-lyra", target_title: "Lyra Vance" },
    { id: "lnk-4", source_page_id: "page-valdris", target_page_id: "page-bussola", target_title: "Bússola de Obsidiana" },
    { id: "lnk-5", source_page_id: "page-valdris", target_page_id: "page-sessao-01", target_title: "Sessão 01 — Juramento no Cais" },
    { id: "lnk-6", source_page_id: "page-lyra", target_page_id: "page-liga", target_title: "Liga dos Cartógrafos" },
    { id: "lnk-7", source_page_id: "page-lyra", target_page_id: "page-valdris", target_title: "Valdris" },
    { id: "lnk-8", source_page_id: "page-lyra", target_page_id: "page-ruinas", target_title: "Ruínas de Kar-Vesh" },
    { id: "lnk-9", source_page_id: "page-lyra", target_page_id: "page-bussola", target_title: "Bússola de Obsidiana" },
    { id: "lnk-10", source_page_id: "page-liga", target_page_id: "page-valdris", target_title: "Valdris" },
    { id: "lnk-11", source_page_id: "page-liga", target_page_id: "page-lyra", target_title: "Lyra Vance" },
    { id: "lnk-12", source_page_id: "page-bussola", target_page_id: "page-ruinas", target_title: "Ruínas de Kar-Vesh" },
    { id: "lnk-13", source_page_id: "page-bussola", target_page_id: "page-sessao-01", target_title: "Sessão 01 — Juramento no Cais" },
    { id: "lnk-14", source_page_id: "page-bussola", target_page_id: "page-lyra", target_title: "Lyra Vance" },
    { id: "lnk-15", source_page_id: "page-ruinas", target_page_id: "page-valdris", target_title: "Valdris" },
    { id: "lnk-16", source_page_id: "page-ruinas", target_page_id: "page-bussola", target_title: "Bússola de Obsidiana" },
    { id: "lnk-17", source_page_id: "page-ruinas", target_page_id: "page-liga", target_title: "Liga dos Cartógrafos" },
    { id: "lnk-18", source_page_id: "page-sessao-01", target_page_id: "page-lyra", target_title: "Lyra Vance" },
    { id: "lnk-19", source_page_id: "page-sessao-01", target_page_id: "page-valdris", target_title: "Valdris" },
    { id: "lnk-20", source_page_id: "page-sessao-01", target_page_id: "page-bussola", target_title: "Bússola de Obsidiana" },
    { id: "lnk-21", source_page_id: "page-sessao-01", target_page_id: "page-ruinas", target_title: "Ruínas de Kar-Vesh" },
    { id: "lnk-22", source_page_id: "page-spoiler-segredo", target_page_id: "page-bussola", target_title: "Bússola de Obsidiana" },
    { id: "lnk-23", source_page_id: "page-spoiler-segredo", target_page_id: "page-liga", target_title: "Liga dos Cartógrafos" },
  ];

  const maps: WikiMap[] = [
    {
      id: "map-main",
      name: "Mapa Geral do Continente",
      description: "Mapa base ilustrativo para explorar cidades, rotas e pontos clicáveis.",
      image_url: DEMO_MAP_IMAGE_URL,
      width: 1600,
      height: 1000,
      is_primary: true,
      uploaded_by: "demo-admin",
      created_at: now,
      updated_at: now,
    },
  ];

  const pins: MapPin[] = [
    {
      id: "pin-valdris",
      map_id: "map-main",
      page_id: "page-valdris",
      label: "Valdris",
      pin_type: "port",
      x: 370,
      y: 520,
      short_description: "Cidade-estado portuária e sede da Liga dos Cartógrafos.",
      color: "#f59e0b",
      created_by: "demo-admin",
      updated_by: "demo-admin",
      created_at: now,
      updated_at: now,
      deleted_at: null,
      deleted_by: null,
    },
    {
      id: "pin-ruinas",
      map_id: "map-main",
      page_id: "page-ruinas",
      label: "Ruínas de Kar-Vesh",
      pin_type: "dungeon",
      x: 690,
      y: 255,
      short_description: "Cidadela anã soterrada nas montanhas do norte.",
      color: "#ef4444",
      created_by: "demo-gm",
      updated_by: "demo-gm",
      created_at: now,
      updated_at: now,
      deleted_at: null,
      deleted_by: null,
    },
    {
      id: "pin-ilha-secreta",
      map_id: "map-main",
      page_id: "page-spoiler-segredo",
      label: "Santuário do Eclipse",
      pin_type: "landmark",
      x: 1365,
      y: 760,
      short_description: "Local vinculado a uma página Spoiler (oculto para jogadores).",
      color: "#a855f7",
      created_by: "demo-admin",
      updated_by: "demo-admin",
      created_at: now,
      updated_at: now,
      deleted_at: null,
      deleted_by: null,
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: "log-1",
      actor_id: "demo-admin",
      action: "map.uploaded",
      entity_type: "map",
      entity_id: "map-main",
      metadata: { name: "Mapa Geral do Continente" },
      created_at: now,
    },
    {
      id: "log-2",
      actor_id: "demo-player",
      action: "page.created",
      entity_type: "page",
      entity_id: "page-bussola",
      metadata: { title: "Bússola de Obsidiana" },
      created_at: "2026-12-03T16:00:00.000Z",
    },
    {
      id: "log-3",
      actor_id: "demo-gm",
      action: "page.updated",
      entity_type: "page",
      entity_id: "page-valdris",
      metadata: { title: "Valdris" },
      created_at: "2026-12-05T20:00:00.000Z",
    },
  ];

  const wallPosts: ProfileWallPost[] = [
    {
      id: "wall-1",
      profile_id: "demo-admin",
      author_id: "demo-gm",
      content: "Excelente sessão em [[Valdris]]! A reviravolta na doca pegou todo mundo.",
      created_at: "2026-12-05T21:30:00.000Z",
      updated_at: "2026-12-05T21:30:00.000Z",
    },
    {
      id: "wall-2",
      profile_id: "demo-admin",
      author_id: "demo-player",
      content: "Assinatura obrigatória de quem já perdeu um personagem nas [[Ruínas de Kar-Vesh]].",
      created_at: "2026-12-06T12:00:00.000Z",
      updated_at: "2026-12-06T12:00:00.000Z",
    },
  ];

  return {
    settings: {
      id: 1,
      world_name: "Crônicas da Mesa",
      description:
        "Universo compartilhado para nossa campanha principal e one-shots colaborativas.",
      logo_url: null,
      invite_token: "mesa-rpg-convite-demo",
      theme: "dark",
      updated_at: now,
    },
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c, fields: [...c.fields] })),
    profiles,
    currentUserId: "demo-admin",
    pages,
    revisions,
    links,
    spoilerAccess: [],
    maps,
    pins,
    auditLogs,
    wallPosts,
  };
}
