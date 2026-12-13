import { describe, expect, it } from "vitest";
import { createDemoSeed } from "@/lib/data/demo-seed";
import {
  DEFAULT_CATEGORIES,
  UNCATEGORIZED_ID,
} from "@/lib/data/infobox-templates";
import type { MapPin, WikiPage } from "@/lib/data/types";
import { buildWikiHealthReport } from "@/lib/wiki/wiki-health";

function makePage(overrides: Partial<WikiPage>): WikiPage {
  const base = createDemoSeed().pages[0];
  return {
    ...base,
    is_spoiler: false,
    deleted_at: null,
    summary: "Resumo detalhado de teste para esta página do Codex.",
    tags: ["lore"],
    cover_image_url: null,
    infobox_data: {},
    content_md:
      "Este artigo possui bastante texto descritivo para ultrapassar o limite mínimo de palavras e não ser considerado um rascunho curto pela análise automática de saúde da wiki.",
    ...overrides,
  };
}

describe("wiki-health diagnostics", () => {
  it("detecta links quebrados agrupados por menções e respeita flexão de gênero como link válido", () => {
    const p1 = makePage({
      id: "p1",
      slug: "arquimaga-lyra",
      title: "Arquimaga Lyra",
      category: "character",
      content_md:
        "Lyra busca o [[Artefato Perdido]] enquanto investiga as terras antigas descritas na crônica da mesa com riqueza de detalhes.",
    });
    const p2 = makePage({
      id: "p2",
      slug: "cidade-alta",
      title: "Cidade Alta",
      category: "location",
      content_md:
        "A [[Arquimago Lyra]] visitou este local procurando o [[Artefato Perdido]] segundo registros antigos da biblioteca local.",
    });

    const report = buildWikiHealthReport({
      pages: [p1, p2],
      links: [],
      pins: [],
      categories: DEFAULT_CATEGORIES,
    });

    // [[Arquimago Lyra]] deve resolver para "Arquimaga Lyra" sem ser considerado link quebrado
    expect(report.brokenLinks).toHaveLength(1);
    expect(report.brokenLinks[0].targetTitle).toBe("Artefato Perdido");
    expect(report.brokenLinks[0].mentionCount).toBe(2);
    expect(report.brokenLinks[0].sources.map((s) => s.id)).toEqual(["p1", "p2"]);
    expect(report.orphanPages).toHaveLength(0);
  });

  it("identifica páginas órfãs, incompletas, mídia base64 pesada, mapa e duplicatas", () => {
    const bigBase64 = `data:image/webp;base64,${"A".repeat(130 * 1024)}`;

    const orphanStub = makePage({
      id: "o1",
      slug: "nota-solta",
      title: "Nota Solta",
      category: UNCATEGORIZED_ID,
      summary: "",
      tags: [],
      content_md: "Texto curto.",
    });

    const heavyPage = makePage({
      id: "h1",
      slug: "torre-rubra",
      title: "Torre Rubra",
      category: "location",
      content_md: `![Torre](${bigBase64})\n\nTexto completo sobre a torre antiga construída nas montanhas do norte durante a primeira era do mundo.`,
    });

    const dupA = makePage({
      id: "d1",
      slug: "guerreiro-errante",
      title: "Guerreiro Errante",
      category: "character",
    });
    const dupB = makePage({
      id: "d2",
      slug: "guerreira-errante",
      title: "Guerreira Errante",
      category: "character",
    });

    const loosePin: MapPin = {
      id: "pin-1",
      map_id: "map-1",
      page_id: null,
      label: "Porto Fantasma",
      pin_type: "port",
      x: 100,
      y: 100,
      short_description: "",
      color: "#d97706",
      created_by: null,
      updated_by: null,
      created_at: "",
      updated_at: "",
      deleted_at: null,
      deleted_by: null,
    };

    const report = buildWikiHealthReport({
      pages: [orphanStub, heavyPage, dupA, dupB],
      links: [],
      pins: [loosePin],
      categories: DEFAULT_CATEGORIES,
    });

    expect(report.orphanPages.map((o) => o.page.id)).toContain("o1");

    const incompleteStub = report.incompletePages.find(
      (i) => i.page.id === "o1"
    );
    expect(incompleteStub?.reasons).toEqual([
      "no_summary",
      "short_content",
      "no_tags",
      "uncategorized",
    ]);

    expect(report.heavyMediaPages).toHaveLength(1);
    expect(report.heavyMediaPages[0].page.id).toBe("h1");
    expect(report.heavyMediaPages[0].estimatedBytes).toBeGreaterThanOrEqual(
      120 * 1024
    );

    expect(report.locationsWithoutPin.map((p) => p.id)).toEqual(["h1"]);
    expect(report.pinsWithoutPage.map((p) => p.id)).toEqual(["pin-1"]);
    expect(report.possibleDuplicates).toHaveLength(1);
    expect(report.possibleDuplicates[0].pages).toHaveLength(2);
  });

  it("calcula pendências do Codexdle ignorando páginas marcadas como spoiler", () => {
    const completeChar = makePage({
      id: "c1",
      slug: "kaelen",
      title: "Kaelen",
      category: "character",
      infobox_data: {
        race: "Anão",
        class_or_role: "Guerreiro",
        affiliation: "Liga",
        current_location: "Valdris",
        status: "Vivo",
        height: "1.42m",
        weight: "84kg",
      },
    });
    const incompleteChar = makePage({
      id: "c2",
      slug: "sera",
      title: "Sera",
      category: "character",
      infobox_data: {
        race: "Elfa",
        status: "Desaparecida",
      },
    });
    const spoilerChar = makePage({
      id: "c3",
      slug: "vilao-secreto",
      title: "Vilão Secreto",
      category: "character",
      is_spoiler: true,
      infobox_data: {},
    });

    const report = buildWikiHealthReport({
      pages: [completeChar, incompleteChar, spoilerChar],
      links: [],
      pins: [],
      categories: DEFAULT_CATEGORIES,
    });

    const charSummary = report.codexdleSummaries.find(
      (s) => s.categoryId === "character"
    );
    expect(charSummary?.totalPages).toBe(2);
    expect(charSummary?.completePages).toBe(1);

    expect(report.codexdleMissing).toHaveLength(1);
    expect(report.codexdleMissing[0].page.id).toBe("c2");
    expect(report.codexdleMissing[0].missingFields).toEqual([
      "Classe / Papel",
      "Afiliação",
      "Localização",
      "Altura",
      "Peso",
    ]);
  });
});
