import { describe, expect, it } from "vitest";
import {
  extractAllPageWikilinks,
  extractInlineTags,
} from "@/lib/markdown/wikilinks";
import {
  parseChartBlock,
  parseColumnsBlock,
  parseGalleryBlock,
  parseImageMeta,
  parseLoreBlock,
  parseMetersBlock,
  parseRadarBlock,
  parseRelationsBlock,
  parseSpoilerBlock,
  parseStatblock,
  parseSubmapBlock,
  parseTabsBlock,
  parseTimelineBlock,
  parseTreeBlock,
} from "@/lib/markdown/rich-blocks";
import {
  MAX_ARTICLE_IMAGE_SIZE_BYTES,
  MAX_GIF_IMAGE_SIZE_BYTES,
  validateImageFile,
} from "@/lib/media/image-optimizer";

describe("rich wiki blocks & media optimization", () => {
  it("indexa [[wikilinks]] e #tags dentro de blocos wiki-*, mas ignora código comum", () => {
    const content = `
\`\`\`ts
const ignored = "[[NaoIndexar]] #codigo";
\`\`\`

\`\`\`\`wiki-tabs
@tab História
Nasceu em [[Reino de X'ere]]. #origem
\`\`\`\`

\`\`\`wiki-relations
[[Lyra Vance]] | Aliada | Lutaram em [[Porto Norte]].
\`\`\`

\`\`\`wiki-gallery
https://exemplo.com/a.gif | Forma de [[Dragão]]
\`\`\`
`;

    const links = extractAllPageWikilinks({
      content_md: content,
      infobox_data: {
        gallery_images: [{ label: "Brasão de [[Casa Sol]]", url: "https://exemplo.com/b.png" }],
      },
    });

    const titles = links.map((l) => l.targetTitle);
    expect(titles).toContain("Reino de X'ere");
    expect(titles).toContain("Lyra Vance");
    expect(titles).toContain("Porto Norte");
    expect(titles).toContain("Dragão");
    expect(titles).toContain("Casa Sol");
    expect(titles).not.toContain("NaoIndexar");

    const tags = extractInlineTags(content);
    expect(tags).toContain("origem");
    expect(tags).not.toContain("codigo");
  });

  it("parsers de blocos lidam com entradas válidas e incompletas sem erros", () => {
    const gallery = parseGalleryBlock("colunas: 3\naltura: 160\nhttps://a.png | Legenda [[A]]\n\n");
    expect(gallery.columns).toBe(3);
    expect(gallery.height).toBe(160);
    expect(gallery.items).toHaveLength(1);

    const radar = parseRadarBlock("titulo: Atributos\nmax: 120\ncor: #38bdf8\nForça: 90\nArcano: 110\nAgilidade: 70");
    expect(radar.title).toBe("Atributos");
    expect(radar.max).toBe(120);
    expect(radar.entries).toHaveLength(3);

    const chart = parseChartBlock("tipo: pizza\ntitulo: Facções\nGuilda | 60\nCoroa | 40");
    expect(chart.kind).toBe("pizza");
    expect(chart.entries).toHaveLength(2);

    expect(parseMetersBlock("Reputação | 80 | 100 | #10b981")).toHaveLength(1);
    expect(parseTreeBlock("Rei -> [[Guarda Real]] | comanda")).toHaveLength(1);

    const stat = parseStatblock("nome: Dragão\nsubtitulo: Besta\natributos: FOR 20 | DES 10\nCA: 18\n---\nSopro: 6d6 fogo");
    expect(stat.name).toBe("Dragão");
    expect(stat.attributes).toHaveLength(2);
    expect(stat.properties).toHaveLength(1);
    expect(stat.sections).toHaveLength(1);

    expect(parseTimelineBlock("Ano 1 | Fundação | Texto")).toHaveLength(1);
    expect(parseRelationsBlock("[[Alvo]] | Aliado | Desc | aliado")).toHaveLength(1);
    expect(parseLoreBlock("Texto antigo\nautor: Sábio").author).toBe("Sábio");
    expect(parseTabsBlock("@tab A\nUm\n@tab B\nDois")).toHaveLength(2);
    expect(parseSpoilerBlock("Segredo | fechado | spoiler\nTexto")).toMatchObject({
      title: "Segredo",
      defaultOpen: false,
      isSpoiler: true,
    });
    expect(parseColumnsBlock("Col 1\n@col\nCol 2")).toHaveLength(2);

    const submap = parseSubmapBlock("titulo: Taverna\nfonte: primary\npin: 25, 40 | Balcão | [[Taverneiro]]");
    expect(submap.source).toBe("primary");
    expect(submap.pins[0]).toMatchObject({ x: 25, y: 40, label: "Balcão" });

    expect(parseImageMeta("Mapa antigo|right|260")).toEqual({
      caption: "Mapa antigo",
      align: "right",
      width: 260,
    });
  });

  it("protege armazenamento gratuito limitando GIFs locais acima de 500 KB", () => {
    const bigGif = new File([new Uint8Array(MAX_GIF_IMAGE_SIZE_BYTES + 1024)], "anim.gif", {
      type: "image/gif",
    });
    const smallGif = new File([new Uint8Array(100 * 1024)], "ok.gif", {
      type: "image/gif",
    });

    expect(validateImageFile(bigGif, MAX_ARTICLE_IMAGE_SIZE_BYTES)).toMatch(/500 KB/i);
    expect(validateImageFile(smallGif, MAX_ARTICLE_IMAGE_SIZE_BYTES)).toBeNull();
  });
});
