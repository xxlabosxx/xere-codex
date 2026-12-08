import { describe, expect, it } from "vitest";
import {
  applyCommaTokenSuggestion,
  collectExistingTags,
  filterTagSuggestions,
  getActiveCommaToken,
} from "@/lib/tags/tag-autocomplete";
import { extractAllPageWikilinks } from "@/lib/markdown/wikilinks";

describe("tag autocomplete", () => {
  const samplePages = [
    { tags: ["associação da guilda", "reino de x'ere"] },
    { tags: ["reino de x'ere", "reino de eldoria"] },
    { tags: ["reino de valen", "guilda dos mercadores"] },
  ];

  it("coleta tags únicas ordenadas por frequência", () => {
    const tags = collectExistingTags(samplePages);
    expect(tags[0]).toEqual({ tag: "reino de x'ere", count: 2 });
    expect(tags.map((t) => t.tag)).toContain("associação da guilda");
  });

  it("sugere 'associação da guilda' ao digitar 'Guil-' (sem acento e com hífen)", () => {
    const tags = collectExistingTags(samplePages);
    const matches = filterTagSuggestions(tags, "Guil-");
    expect(matches.map((m) => m.tag)).toContain("associação da guilda");
    expect(matches.map((m) => m.tag)).toContain("guilda dos mercadores");
  });

  it("sugere diversos reinos ao digitar 'Reino de ' ordenados por uso", () => {
    const tags = collectExistingTags(samplePages);
    const matches = filterTagSuggestions(tags, "Reino de ");
    expect(matches.map((m) => m.tag)).toEqual([
      "reino de x'ere",
      "reino de eldoria",
      "reino de valen",
    ]);
  });

  it("identifica e substitui apenas o token atual separado por vírgula", () => {
    const raw = "reino de x'ere, Guil-";
    const ctx = getActiveCommaToken(raw, raw.length);
    expect(ctx.token).toBe("Guil-");
    expect(ctx.otherTokens).toEqual(["reino de x'ere"]);

    const { nextValue } = applyCommaTokenSuggestion(
      raw,
      ctx,
      "associação da guilda"
    );
    expect(nextValue).toBe("reino de x'ere, associação da guilda, ");
  });

  it("extrai [[wikilinks]] de corpo, resumo, campos da Infobox e campos extras", () => {
    const links = extractAllPageWikilinks({
      content_md: "História ligada a [[Reino de X'ere]].",
      summary: "Cidade sede da [[Associação da Guilda]].",
      infobox_data: {
        ruler: "[[Rei Aldric]]",
        factions: "[[Associação da Guilda]], [[Ordem Arcana]]",
        custom_fields: [{ label: "Aliado", value: "[[Porto Norte]]" }],
      },
    });

    expect(links.map((l) => l.targetTitle)).toEqual([
      "Reino de X'ere",
      "Associação da Guilda",
      "Rei Aldric",
      "Ordem Arcana",
      "Porto Norte",
    ]);
  });
});
