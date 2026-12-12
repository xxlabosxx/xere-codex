import { describe, expect, it } from "vitest";
import { createDemoSeed } from "@/lib/data/demo-seed";
import {
  DEFAULT_CATEGORIES,
  mergeBuiltinCategoryFields,
} from "@/lib/data/infobox-templates";
import type { MapPin, PageLink, WikiPage } from "@/lib/data/types";
import {
  buildCodexdleShareText,
  compareFolderPaths,
  compareTags,
  compareTextField,
  computeCodexdleStats,
  computeGraphDistance,
  evaluateCodexdleGuess,
  formatCleanFolder,
  getDailyEditionNumber,
  getRecentCodexdleHistory,
  NOT_INFORMED,
  parseDangerRank,
  parseHeightCm,
  parseQuantityNumber,
  parseRarityRank,
  parseWeightKg,
  pickDailyPageForMode,
  type StoredCodexdleRun,
} from "@/lib/games/codexdle";

function makePage(overrides: Partial<WikiPage>): WikiPage {
  const base = createDemoSeed().pages[0];
  return {
    ...base,
    is_spoiler: false,
    deleted_at: null,
    tags: [],
    infobox_data: {},
    cover_image_url: null,
    ...overrides,
  };
}

const getCategory = (id: string) =>
  DEFAULT_CATEGORIES.find((c) => c.id === id) ?? DEFAULT_CATEGORIES[0];

describe("codexdle engine (4 modos + parsers estilo Pokedle)", () => {
  it("converte altura, peso, quantidades, raridade e perigo corretamente", () => {
    expect(parseHeightCm("1.80m")).toBe(180);
    expect(parseHeightCm("1,75 m")).toBe(175);
    expect(parseHeightCm("190cm")).toBe(190);

    expect(parseWeightKg("75kg")).toBe(75);
    expect(parseWeightKg("500g")).toBe(0.5);
    expect(parseWeightKg("2,5 kg")).toBe(2.5);

    expect(parseQuantityNumber("1.200 po")).toBe(1200);
    expect(parseQuantityNumber("50 mil")).toBe(50000);
    expect(parseQuantityNumber("2 milhões")).toBe(2000000);

    expect(parseRarityRank("Comum")).toBe(1);
    expect(parseRarityRank("Incomum")).toBe(2);
    expect(parseRarityRank("Raro")).toBe(3);
    expect(parseRarityRank("Muito Raro")).toBe(4);
    expect(parseRarityRank("Lendário")).toBe(5);
    expect(parseRarityRank("Artefato")).toBe(6);

    expect(parseDangerRank("Seguro")).toBe(1);
    expect(parseDangerRank("Médio")).toBe(3);
    expect(parseDangerRank("Mortal")).toBe(5);
  });

  it("formata diretórios limpos sem barra e exibe todas as tags sem '+1'", () => {
    expect(formatCleanFolder("/")).toBe("Geral");
    expect(formatCleanFolder("/Locais/Cidade")).toBe("Locais › Cidade");
    expect(compareFolderPaths("/Personagens/NPCs", "/Personagens/Player")).toEqual({
      displayValue: "Personagens › NPCs",
      status: "partial",
      direction: null,
    });
    expect(compareTags(["a", "b", "c"], ["a"]).displayValue).toBe("#a, #b, #c");
    expect(compareTextField("", "Elfo").displayValue).toBe(NOT_INFORMED);

    // Campos separados por vírgula: ordem invertida dá match, item em comum dá partial e retorna chips
    const multiExact = compareTextField(
      "Associação da guilda, Calamidade",
      "Calamidade, Associação da guilda"
    );
    expect(multiExact.status).toBe("match");
    expect(multiExact.items).toEqual(["Associação da guilda", "Calamidade"]);

    const multiPartial = compareTextField(
      "Associação da guilda, Calamidade",
      "Calamidade"
    );
    expect(multiPartial.status).toBe("partial");
    expect(multiPartial.items).toEqual(["Associação da guilda", "Calamidade"]);
    expect(multiPartial.matchedItems).toEqual(["Calamidade"]);

    const tagPartial = compareTags(["a", "b", "c"], ["b"]);
    expect(tagPartial.status).toBe("partial");
    expect(tagPartial.matchedItems).toEqual(["#b"]);
  });

  it("avalia modo Personagem com Altura/Peso (setas ⬆️/⬇️) e sem expor Jogador", () => {
    const target = makePage({
      id: "c1",
      title: "Mongrel",
      category: "character",
      infobox_data: {
        race: "Elfo da floresta / Humano",
        class_or_role: "Assassino",
        affiliation: "[[Calamidade]]",
        current_location: "[[Caminho Branco]]",
        status: "Vivo",
        height: "1.85m",
        weight: "70kg",
        player_name: "Jogador Secreto",
      },
    });
    const guess = makePage({
      id: "c2",
      title: "Achuak",
      category: "character",
      infobox_data: {
        race: "Elfo da floresta",
        class_or_role: "",
        affiliation: "Calamidade",
        current_location: "",
        status: "Vivo",
        height: "1.70m",
        weight: "82kg",
        player_name: "Outro Jogador",
      },
    });

    const ev = evaluateCodexdleGuess(guess, target, "character", {
      pages: [target, guess],
      links: [],
      pins: [],
      getCategory,
    });

    expect(ev.columns.some((c) => c.key === "player_name")).toBe(false);
    expect(ev.columns.find((c) => c.key === "race")?.status).toBe("partial");
    expect(ev.columns.find((c) => c.key === "class_or_role")?.displayValue).toBe(
      NOT_INFORMED
    );
    expect(ev.columns.find((c) => c.key === "height")?.direction).toBe("higher");
    expect(ev.columns.find((c) => c.key === "weight")?.direction).toBe("lower");

    const share = buildCodexdleShareText({
      dateKey: "2026-12-12",
      modeId: "character",
      evaluations: [ev],
      won: false,
    });
    expect(share).toContain("⬆️⬇️");
    expect(share).not.toContain("Mongrel");
  });

  it("avalia modos Item, Local e Geral corretamente", () => {
    const itemA = makePage({
      id: "i1",
      title: "Espada Solar",
      category: "item",
      infobox_data: {
        item_type: "Arma",
        rarity: "Lendário",
        owner: "Achuak",
        origin: "Reino de X'ere",
        attunement: "Sim",
        estimated_value: "5.000 po",
      },
    });
    const itemB = makePage({
      id: "i2",
      title: "Adaga Comum",
      category: "item",
      infobox_data: {
        item_type: "Arma",
        rarity: "Comum",
        owner: "",
        origin: "Reino de X'ere",
        attunement: "Não",
        estimated_value: "50 po",
      },
    });

    const itemEv = evaluateCodexdleGuess(itemB, itemA, "item", {
      pages: [itemA, itemB],
      links: [],
      pins: [],
      getCategory,
    });
    expect(itemEv.columns.find((c) => c.key === "rarity")?.direction).toBe("higher");
    expect(itemEv.columns.find((c) => c.key === "estimated_value")?.direction).toBe(
      "higher"
    );
    expect(itemEv.columns.find((c) => c.key === "owner")?.displayValue).toBe(
      NOT_INFORMED
    );

    const locA = makePage({
      id: "l1",
      title: "Manguense",
      category: "location",
      folder_path: "/Locais/Cidade",
      infobox_data: {
        region: "Reino de X'ere",
        location_type: "Cidade",
        climate: "Costeiro",
        ruler: "Conselho",
        population: "50 mil",
        danger_level: "Alto",
      },
    });
    const locB = makePage({
      id: "l2",
      title: "Vila Clara",
      category: "location",
      folder_path: "/Locais/Vila",
      infobox_data: {
        region: "Reino de X'ere",
        location_type: "Vila",
        climate: "Floresta",
        ruler: "Prefeito",
        population: "1.200",
        danger_level: "Seguro",
      },
    });

    const locEv = evaluateCodexdleGuess(locB, locA, "location", {
      pages: [locA, locB],
      links: [],
      pins: [],
      getCategory,
    });
    expect(locEv.columns.find((c) => c.key === "population")?.direction).toBe(
      "higher"
    );
    expect(locEv.columns.find((c) => c.key === "danger_level")?.direction).toBe(
      "higher"
    );

    const links: PageLink[] = [
      { id: "lk1", source_page_id: "l1", target_page_id: "l2", target_title: "Vila Clara" },
      { id: "lk2", source_page_id: "l1", target_page_id: "i1", target_title: "Espada Solar" },
    ];
    const pins: MapPin[] = [];
    expect(computeGraphDistance("l2", "l1", links)).toBe(1);

    const genEv = evaluateCodexdleGuess(locB, locA, "general", {
      pages: [locA, locB, itemA],
      links,
      pins,
      getCategory,
    });
    expect(genEv.columns.map((c) => c.key)).toEqual([
      "category",
      "folder",
      "tags",
      "connections",
      "location",
      "relevance",
    ]);
    expect(genEv.columns.find((c) => c.key === "connections")?.displayValue).toBe(
      "Direto"
    );
    expect(genEv.columns.find((c) => c.key === "relevance")?.direction).toBe(
      "higher"
    );
  });

  it("mescla novos campos padrão em categorias salvas e calcula histórico/streak", () => {
    const legacyCharCat = {
      ...DEFAULT_CATEGORIES.find((c) => c.id === "character")!,
      fields: [
        { key: "race", label: "Raça", placeholder: "" },
        { key: "status", label: "Status", placeholder: "" },
      ],
    };
    const merged = mergeBuiltinCategoryFields([legacyCharCat])[0];
    expect(merged.fields.map((f) => f.key)).toEqual([
      "race",
      "height",
      "weight",
      "age",
      "status",
    ]);

    const pages = [
      makePage({ id: "p1", title: "Achuak", category: "character" }),
      makePage({ id: "p2", title: "Bortran", category: "character" }),
    ];
    expect(pickDailyPageForMode(pages, "2026-12-12", "character")?.id).toBe(
      pickDailyPageForMode([...pages].reverse(), "2026-12-12", "character")?.id
    );
    // Dia #1 (2026-12-12) não gera histórico artificial de dias anteriores
    expect(getDailyEditionNumber("2026-12-12")).toBe(1);
    expect(getRecentCodexdleHistory(pages, "2026-12-12", "character", 5)).toHaveLength(
      0
    );

    // Em 2026-12-15 (Dia #4) mostra exatamente os 3 dias anteriores (14, 13, 12)
    expect(getDailyEditionNumber("2026-12-15")).toBe(4);
    const hist = getRecentCodexdleHistory(pages, "2026-12-15", "character", 10);
    expect(hist).toHaveLength(3);
    expect(hist.map((h) => h.dayNumber)).toEqual([3, 2, 1]);
    expect(hist.some((h) => h.dateKey === "2026-12-15")).toBe(false);

    const runs: Record<string, StoredCodexdleRun> = {
      "character:2026-12-10": {
        dateKey: "2026-12-10",
        modeId: "character",
        targetPageId: "p1",
        guessedPageIds: ["p1"],
        status: "won",
        updatedAt: "",
      },
      "character:2026-12-11": {
        dateKey: "2026-12-11",
        modeId: "character",
        targetPageId: "p2",
        guessedPageIds: ["p1", "p2"],
        status: "won",
        updatedAt: "",
      },
    };
    expect(computeCodexdleStats(runs, "character").currentStreak).toBe(2);
  });
});
