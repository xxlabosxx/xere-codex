/**
 * Normalizador central de gênero/flexão em PT-BR para campos de identificação,
 * tags, autocompletes, buscas e citações da Wiki RPG.
 *
 * Objetivo: permitir que fichas usem a flexão natural do personagem ("Viva", "Humana",
 * "Elfa da Floresta", "Arquimaga", "Guerreira", "Anã", "Guardiã") enquanto o sistema
 * trata variações masculino/feminino (e singular/plural leve em papéis/status) como
 * equivalentes na comparação, busca e agrupamento — sem alterar o texto exibido.
 */

/**
 * Mapa explícito de formas femininas / irregulares (sem acentos, em minúsculas)
 * para sua forma canônica unificada.
 */
const IRREGULAR_GENDER_MAP: Record<string, string> = {
  // Artigos / pronomes curtos em títulos ou expressões (mantemos preposições intactas)
  uma: "um",

  // Status e condições comuns em RPG
  viva: "vivo",
  vivas: "vivos",
  morta: "morto",
  mortas: "mortos",
  ativa: "ativo",
  ativas: "ativos",
  inativa: "inativo",
  inativas: "inativos",
  desaparecida: "desaparecido",
  desaparecidas: "desaparecidos",
  perdida: "perdido",
  perdidas: "perdidos",
  destruida: "destruido",
  destruidas: "destruidos",
  abandonada: "abandonado",
  abandonadas: "abandonados",
  selada: "selado",
  seladas: "selados",
  oculta: "oculto",
  ocultas: "ocultos",
  secreta: "secreto",
  secretas: "secretos",
  proibida: "proibido",
  proibidas: "proibidos",
  protegida: "protegido",
  protegidas: "protegidos",
  vigiada: "vigiado",
  vigiadas: "vigiados",
  prospera: "prospero",
  prosperas: "prosperos",
  perigosa: "perigoso",
  perigosas: "perigosos",
  segura: "seguro",
  seguras: "seguros",
  pacifica: "pacifico",
  pacificas: "pacificos",
  arruinada: "arruinado",
  arruinadas: "arruinados",
  sagrada: "sagrado",
  sagradas: "sagrados",
  profana: "profano",
  profanas: "profanos",
  desconhecida: "desconhecido",
  desconhecidas: "desconhecidos",
  extinta: "extinto",
  extintas: "extintos",
  presa: "preso",
  presas: "presos",
  ferida: "ferido",
  feridas: "feridos",
  adormecida: "adormecido",
  adormecidas: "adormecidos",
  desperta: "desperto",
  despertas: "despertos",
  corrompida: "corrompido",
  corrompidas: "corrompidos",
  amaldicoada: "amaldicoado",
  amaldicoadas: "amaldicoados",
  abencoada: "abencoado",
  abencoadas: "abencoados",
  caida: "caido",
  caidas: "caidos",
  exilada: "exilado",
  exiladas: "exilados",
  foragida: "foragido",
  foragidas: "foragidos",
  fugitiva: "fugitivo",
  fugitivas: "fugitivos",
  escolhida: "escolhido",
  escolhidas: "escolhidos",

  // Raridades e escalas
  rara: "raro",
  raras: "raros",
  lendaria: "lendario",
  lendarias: "lendarios",
  mitica: "mitico",
  miticas: "miticos",
  unica: "unico",
  unicas: "unicos",
  alta: "alto",
  altas: "altos",
  baixa: "baixo",
  baixas: "baixos",
  media: "medio",
  medias: "medios",
  moderada: "moderado",
  moderadas: "moderados",
  extrema: "extremo",
  extremas: "extremos",
  critica: "critico",
  criticas: "criticos",

  // Raças e espécies de fantasia / D&D
  humana: "humano",
  humanas: "humanos",
  elfa: "elfo",
  elfas: "elfos",
  meia: "meio",
  ana: "anao",
  anas: "anoes",
  anao: "anao",
  anoes: "anoes",
  gnoma: "gnomo",
  gnomas: "gnomos",
  draconata: "draconato",
  draconatas: "draconatos",
  tiefling: "tiefling",
  construta: "construto",
  construtras: "construtos",
  vampira: "vampiro",
  vampiras: "vampiros",
  demonia: "demonio",
  demonias: "demonios",
  anja: "anjo",
  anjas: "anjos",
   loba: "lobo",
  tritoa: "tritao",
  orquesa: "orc",
  goblin: "goblin",

  // Classes, ocupações, títulos e relações
  maga: "mago",
  magas: "magos",
  arquimaga: "arquimago",
  arquimagas: "arquimagos",
  bruxa: "bruxo",
  bruxas: "bruxos",
  feiticeira: "feiticeiro",
  feiticeiras: "feiticeiros",
  cleriga: "clerigo",
  clerigas: "clerigos",
  paladina: "paladino",
  paladinas: "paladinos",
  guerreira: "guerreiro",
  guerreiras: "guerreiros",
  ladina: "ladino",
  ladinas: "ladinos",
  ladra: "ladrao",
  ladras: "ladroes",
  barbara: "barbaro",
  barbaras: "barbaros",
  barda: "bardo",
  bardas: "bardos",
  monja: "monge",
  monjas: "monges",
  druidesa: "druida",
  druidesas: "druidas",
  patrulheira: "patrulheiro",
  patrulheiras: "patrulheiros",
  cacadora: "cacador",
  cacadoras: "cacadores",
  arqueira: "arqueiro",
  arqueiras: "arqueiros",
  assassina: "assassino",
  assassinas: "assassinos",
  espia: "espiao",
  espias: "espioes",
  mercenaria: "mercenario",
  mercenarias: "mercenarios",
  ferreira: "ferreiro",
  ferreiras: "ferreiros",
  cartografa: "cartografo",
  cartografas: "cartografos",
  cavaleira: "cavaleiro",
  cavaleiras: "cavaleiros",
  guardia: "guardiao",
  guardias: "guardioes",
  capita: "capitao",
  capitas: "capitaes",
  sacerdotisa: "sacerdote",
  sacerdotisas: "sacerdotes",
  profetisa: "profeta",
  profetisas: "profetas",
  heroina: "heroi",
  heroinas: "herois",
  vila_vilao: "vilao", // nota: "vila" isolada significa povoado (village), então NÃO mapeamos "vila" -> "vilao"!
  aliada: "aliado",
  aliadas: "aliados",
  inimiga: "inimigo",
  inimigas: "inimigos",
  amiga: "amigo",
  amigas: "amigos",
  prisioneira: "prisioneiro",
  prisioneiras: "prisioneiros",
  campea: "campeao",
  campeas: "campeoes",
  ancia: "anciao",
  ancias: "anciaos",
  aldea: "aldeao",
  aldeas: "aldeoes",
  cidada: "cidadao",
  cidadas: "cidadaos",
  orfa: "orfao",
  orfas: "orfaos",
  mestra: "mestre",
  mestras: "mestres",
  discipula: "discipulo",
  discipulas: "discipulos",
  soldada: "soldado",
  soldadas: "soldados",
  sabia: "sabio",
  sabias: "sabios",
  estudiosa: "estudioso",
  estudiosas: "estudiosos",
  arqueologa: "arqueologo",
  arqueologas: "arqueologos",
  curandeira: "curandeiro",
  curandeiras: "curandeiros",
  aventureira: "aventureiro",
  aventureiras: "aventureiros",
  exploradora: "explorador",
  exploradoras: "exploradores",
  navegadora: "navegador",
  navegadoras: "navegadores",
  mercadora: "mercador",
  mercadoras: "mercadores",
  conselheira: "conselheiro",
  conselheiras: "conselheiros",
  taberneira: "taberneiro",
  taberneiras: "taberneiros",
  vendedora: "vendedor",
  vendedoras: "vendedores",
  senhora: "senhor",
  senhoras: "senhores",
  dona: "dono",
  donas: "donos",
  herdeira: "herdeiro",
  herdeiras: "herdeiros",
  fundadora: "fundador",
  fundadoras: "fundadores",
  protetora: "protetor",
  protetoras: "protetores",
  traidora: "traidor",
  traidoras: "traidores",
  governadora: "governador",
  governadoras: "governadores",
  imperatriz: "imperador",
  rainha: "rei",
  princesa: "principe",
  duquesa: "duque",
  condessa: "conde",
  baronesa: "barao",
};

/**
 * Palavras substantivas femininas fixas de geografia/itens que terminam em sufixos
 * parecidos com adjetivos/agentes, mas NÃO são flexão de gênero de personagem
 * e devem permanecer intactas.
 */
const PROTECTED_WORDS = new Set([
  "espada",
  "espadas",
  "adaga",
  "adagas",
  "lanca",
  "lancas",
  "armadura",
  "armaduras",
  "floresta",
  "florestas",
  "montanha",
  "montanhas",
  "cordilheira",
  "cordilheiras",
  "estrada",
  "estradas",
  "entrada",
  "entradas",
  "saida",
  "saidas",
  "baixada",
  "baixadas",
  "enseada",
  "enseadas",
  "cascata",
  "cascatas",
  "fronteira",
  "fronteiras",
  "geleira",
  "geleiras",
  "clareira",
  "clareiras",
  "ribeira",
  "ribeiras",
  "madeira",
  "madeiras",
  "pedreira",
  "pedreiras",
  "bandeira",
  "bandeiras",
  "cadeira",
  "fogueria",
  "fogueira",
  "poeira",
  "aurora",
  "flora",
  "pandora",
  "ancora",
  "masmorra",
  "masmorras",
  "taverna",
  "tavernas",
  "caverna",
  "cavernas",
  "vila",
  "vilas",
  "ilha",
  "ilhas",
  "costa",
  "costas",
  "porta",
  "portas",
  "rota",
  "rotas",
  "fenda",
  "fendas",
  "lenda",
  "lendas",
  "guilda",
  "guildas",
  "liga",
  "ligas",
  "bussola",
  "bussolas",
  "coroa",
  "coroas",
  "runa",
  "runas",
  "fada",
  "fadas",
]);

/**
 * Normaliza base textual (sem acentos, minúsculo, sem `#` inicial, hífens -> espaços).
 */
export function normalizeBaseText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^#+/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normaliza uma única palavra (já sem acentos e em minúsculas) para sua forma canônica de gênero.
 */
export function normalizeGenderWord(word: string): string {
  if (!word || word.length <= 2) {
    return IRREGULAR_GENDER_MAP[word] ?? word;
  }

  if (PROTECTED_WORDS.has(word)) {
    return word;
  }

  const mapped = IRREGULAR_GENDER_MAP[word];
  if (mapped) return mapped;

  // Sufixos morfológicos produtivos e seguros em português para papéis/adjetivos:
  // 1. -eira / -eiras -> -eiro / -eiros (ex.: aventureira, arqueira, conselheira)
  if (word.length >= 6 && word.endsWith("eira")) {
    return `${word.slice(0, -4)}eiro`;
  }
  if (word.length >= 7 && word.endsWith("eiras")) {
    return `${word.slice(0, -5)}eiros`;
  }

  // 2. -dora / -tora / -sora -> -dor / -tor / -sor (ex.: cacadora, protetora, invasora)
  if (word.length >= 6 && /[dts]ora$/.test(word)) {
    return word.slice(0, -1);
  }
  if (word.length >= 7 && /[dts]oras$/.test(word)) {
    return `${word.slice(0, -2)}es`;
  }

  // 3. -osa / -osas -> -oso / -osos (ex.: misteriosa, poderosa, gloriosa)
  if (word.length >= 6 && word.endsWith("osa")) {
    return `${word.slice(0, -3)}oso`;
  }
  if (word.length >= 7 && word.endsWith("osas")) {
    return `${word.slice(0, -4)}osos`;
  }

  // 4. Particípios/adjetivos -ada / -ida (>= 6 letras, ex.: encantada, banida, juramentada)
  if (word.length >= 6 && (word.endsWith("ada") || word.endsWith("ida"))) {
    return `${word.slice(0, -1)}o`;
  }
  if (word.length >= 7 && (word.endsWith("adas") || word.endsWith("idas"))) {
    return `${word.slice(0, -2)}os`;
  }

  return word;
}

/**
 * Normaliza uma expressão inteira (tag, campo de ficha, filtro ou citação)
 * unificando acentos, caixa e variações de gênero palavra por palavra.
 *
 * Exemplos:
 * - "Humana" -> "humano"
 * - "Viva" -> "vivo"
 * - "Elfa da Floresta" -> "elfo da floresta" ("floresta" preservada!)
 * - "Arquimaga / Cartógrafa" -> "arquimago / cartografo"
 */
export function normalizeIdentityText(input: string): string {
  const base = normalizeBaseText(input);
  if (!base) return "";

  return base
    .split(" ")
    .map((token) => {
      // Preserva separadores como "/" colados em tokens (ex.: "maga/cartografa")
      if (token.includes("/")) {
        return token
          .split("/")
          .map((part) => normalizeGenderWord(part))
          .join("/");
      }
      return normalizeGenderWord(token);
    })
    .join(" ");
}

/**
 * Verifica se um texto (`candidate`) corresponde a uma busca (`query`),
 * aceitando tanto correspondência literal sem acento (ótima para prefixos sendo digitados,
 * ex.: "anã" -> "ana", "guerreir") quanto correspondência canônica com gênero unificado
 * (ex.: buscar "humano" encontra "Humana", buscar "viva" encontra "Vivo").
 */
export function matchesIdentityQuery(candidate: string, query: string): boolean {
  const rawCand = normalizeBaseText(candidate);
  const rawQ = normalizeBaseText(query);
  if (!rawQ) return true;
  if (!rawCand) return false;
  if (rawCand.includes(rawQ)) return true;

  const canonCand = normalizeIdentityText(candidate);
  const canonQ = normalizeIdentityText(query);
  return Boolean(canonQ && canonCand.includes(canonQ));
}

/**
 * Calcula rank de relevância para autocomplete (0 = prefixo exato, 1 = prefixo de palavra,
 * 2 = substring, -1 = sem correspondência), levando em conta equivalência de gênero.
 */
export function scoreIdentityMatch(candidate: string, query: string): number {
  const rawCand = normalizeBaseText(candidate);
  const rawQ = normalizeBaseText(query);
  if (!rawCand || !rawQ) return -1;

  const canonCand = normalizeIdentityText(candidate);
  const canonQ = normalizeIdentityText(query);

  if (rawCand.startsWith(rawQ) || (canonQ && canonCand.startsWith(canonQ))) {
    return 0;
  }

  const rawWords = rawCand.split(" ");
  const canonWords = canonCand.split(" ");
  if (
    rawWords.some((w) => w.startsWith(rawQ)) ||
    (canonQ && canonWords.some((w) => w.startsWith(canonQ)))
  ) {
    return 1;
  }

  if (rawCand.includes(rawQ) || (canonQ && canonCand.includes(canonQ))) {
    return 2;
  }

  return -1;
}
