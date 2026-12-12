import { describe, expect, it } from "vitest";
import { compareTags, compareTextField } from "@/lib/games/codexdle";
import {
  buildPageCitationLookup,
  resolvePageCitation,
} from "@/lib/markdown/wikilinks";
import {
  collectExistingTags,
  filterTagSuggestions,
} from "@/lib/tags/tag-autocomplete";
import {
  matchesIdentityQuery,
  normalizeIdentityText,
} from "@/lib/text/gender-normalizer";

describe("gender-normalizer across entire system", () => {
  it("unifica flexões de gênero em status, raças, classes e títulos de RPG", () => {
    expect(normalizeIdentityText("Viva")).toBe(normalizeIdentityText("Vivo"));
    expect(normalizeIdentityText("Desaparecida")).toBe(
      normalizeIdentityText("Desaparecido")
    );
    expect(normalizeIdentityText("Humana")).toBe(normalizeIdentityText("Humano"));
    expect(normalizeIdentityText("Elfa da Floresta")).toBe(
      normalizeIdentityText("Elfo da Floresta")
    );
    expect(normalizeIdentityText("Anã")).toBe(normalizeIdentityText("Anão"));
    expect(normalizeIdentityText("Arquimaga")).toBe(
      normalizeIdentityText("Arquimago")
    );
    expect(normalizeIdentityText("Espiã")).toBe(normalizeIdentityText("Espião"));
    expect(normalizeIdentityText("Guardiã")).toBe(
      normalizeIdentityText("Guardião")
    );
    expect(normalizeIdentityText("Monja")).toBe(normalizeIdentityText("Monge"));
    expect(normalizeIdentityText("Sacerdotisa")).toBe(
      normalizeIdentityText("Sacerdote")
    );
    expect(normalizeIdentityText("Aventureira")).toBe(
      normalizeIdentityText("Aventureiro")
    );
    expect(normalizeIdentityText("Caçadora")).toBe(
      normalizeIdentityText("Caçador")
    );
  });

  it("protege substantivos fixos de geografia/itens contra colisões falsas", () => {
    expect(normalizeIdentityText("Porta")).not.toBe(
      normalizeIdentityText("Porto")
    );
    expect(normalizeIdentityText("Vila")).not.toBe(
      normalizeIdentityText("Vilão")
    );
    expect(normalizeIdentityText("Floresta")).toBe("floresta");
    expect(normalizeIdentityText("Espada")).toBe("espada");
    expect(normalizeIdentityText("Guilda")).toBe("guilda");
  });

  it("unifica tags equivalentes em gênero e encontra sugestões independente do gênero digitado", () => {
    const pages = [
      { tags: ["aliado", "humano"] },
      { tags: ["aliado", "guerreiro"] },
      { tags: ["aliada", "humana", "espiã"] },
    ];

    const collected = collectExistingTags(pages);
    const aliadoEntry = collected.find((t) => t.tag === "aliado");
    const humanoEntry = collected.find((t) => t.tag === "humano");
    expect(aliadoEntry?.count).toBe(3);
    expect(humanoEntry?.count).toBe(2);
    expect(collected.some((t) => t.tag === "aliada")).toBe(false);

    // Digitar no feminino encontra a tag canônica no masculino e vice-versa
    expect(filterTagSuggestions(collected, "humana")[0]?.tag).toBe("humano");
    expect(filterTagSuggestions(collected, "espiao")[0]?.tag).toBe("espiã");
    // Prefixo parcial durante a digitação continua funcionando
    expect(filterTagSuggestions(collected, "guerreir")[0]?.tag).toBe("guerreiro");
  });

  it("resolve citações [[Wikilinks]] com flexão de gênero mantendo prioridade para título exato", () => {
    const pages = [
      { id: "1", title: "Arquimaga Lyra", slug: "arquimaga-lyra" },
      { id: "2", title: "Guardião do Véu", slug: "guardiao-do-veu" },
    ];
    const lookup = buildPageCitationLookup(pages);

    expect(resolvePageCitation("Arquimago Lyra", lookup)?.id).toBe("1");
    expect(resolvePageCitation("Guardiã do Véu", lookup)?.id).toBe("2");

    // Se existirem duas páginas distintas com nomes parecidos, o match exato vence
    const bothPages = [
      ...pages,
      { id: "3", title: "Guardiã do Véu", slug: "guardia-do-veu" },
    ];
    const bothLookup = buildPageCitationLookup(bothPages);
    expect(resolvePageCitation("Guardião do Véu", bothLookup)?.id).toBe("2");
    expect(resolvePageCitation("Guardiã do Véu", bothLookup)?.id).toBe("3");
  });

  it("compara campos e tags no Codexdle e buscas globais ignorando gênero", () => {
    expect(compareTextField("Viva", "Vivo").status).toBe("match");
    expect(compareTextField("Humana", "Humano").status).toBe("match");
    expect(
      compareTextField("Elfa da Floresta", "Elfo da Floresta").status
    ).toBe("match");

    const partialClasses = compareTextField(
      "Maga, Cartógrafa",
      "Mago, Guerreiro"
    );
    expect(partialClasses.status).toBe("partial");
    expect(partialClasses.matchedItems).toEqual(["Maga"]);

    expect(compareTags(["aliada", "espia"], ["aliado", "espiao"]).status).toBe(
      "match"
    );
    expect(matchesIdentityQuery("Lyra Vance Humana Arquimaga Viva", "arquimago")).toBe(
      true
    );
    expect(matchesIdentityQuery("Kaelen Guerreiro Vivo", "viva")).toBe(true);
  });
});
