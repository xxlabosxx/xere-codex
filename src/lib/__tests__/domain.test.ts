import { describe, expect, it } from "vitest";
import {
  canAccessWiki,
  canApproveUsers,
  canAssignRoles,
  canCreateSpoiler,
  canDeleteEntity,
  canManageSettings,
  canReadPage,
  canReadPin,
  canUploadMap,
  canViewAuditLogs,
} from "@/lib/permissions";
import {
  extractHeadings,
  extractInlineTags,
  extractWikilinks,
  normalizeFolderPath,
  slugify,
} from "@/lib/markdown/wikilinks";
import { parseObsidianMarkdown } from "@/lib/markdown/obsidian-importer";
import type { MapPin, UserProfile, WikiPage } from "@/lib/data/types";

const makeUser = (
  overrides: Partial<UserProfile> = {}
): UserProfile => ({
  id: "u-1",
  email: "user@example.com",
  display_name: "Aventureiro",
  avatar_url: null,
  role: "player",
  status: "active",
  approved_by: null,
  approved_at: null,
  created_at: "2026-01-01T00:00:00Z",
  ...overrides,
});

const makePage = (overrides: Partial<WikiPage> = {}): WikiPage => ({
  id: "p-1",
  slug: "valdris",
  title: "Valdris",
  folder_path: "/Reinos",
  category: "location",
  content_md: "Capital portuária.",
  summary: "Capital portuária.",
  cover_image_url: null,
  infobox_data: {},
  tags: ["cidade"],
  is_spoiler: false,
  created_by: "u-admin",
  updated_by: "u-admin",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  deleted_at: null,
  deleted_by: null,
  ...overrides,
});

describe("RBAC e Segurança de Spoilers (permissions.ts)", () => {
  const admin = makeUser({ id: "u-admin", role: "admin", status: "active" });
  const gm = makeUser({ id: "u-gm", role: "gm", status: "active" });
  const player = makeUser({ id: "u-player", role: "player", status: "active" });
  const pending = makeUser({ id: "u-pending", role: "player", status: "pending" });
  const revoked = makeUser({ id: "u-revoked", role: "player", status: "revoked" });

  it("bloqueia usuários pending e revoked de acessar qualquer conteúdo", () => {
    const publicPage = makePage({ is_spoiler: false });
    expect(canAccessWiki(null)).toBe(false);
    expect(canAccessWiki(pending)).toBe(false);
    expect(canAccessWiki(revoked)).toBe(false);
    expect(canReadPage(pending, publicPage, [])).toBe(false);
    expect(canReadPage(revoked, publicPage, [])).toBe(false);
  });

  it("garante permissões corretas por cargo", () => {
    expect(canDeleteEntity(player)).toBe(false);
    expect(canDeleteEntity(gm)).toBe(true);
    expect(canDeleteEntity(admin)).toBe(true);

    expect(canUploadMap(player)).toBe(false);
    expect(canUploadMap(gm)).toBe(true);
    expect(canUploadMap(admin)).toBe(true);

    expect(canCreateSpoiler(player)).toBe(false);
    expect(canCreateSpoiler(gm)).toBe(true);

    expect(canApproveUsers(player)).toBe(false);
    expect(canApproveUsers(gm)).toBe(true);

    expect(canAssignRoles(gm)).toBe(false);
    expect(canAssignRoles(admin)).toBe(true);

    expect(canManageSettings(gm)).toBe(false);
    expect(canManageSettings(admin)).toBe(true);

    expect(canViewAuditLogs(player)).toBe(false);
    expect(canViewAuditLogs(gm)).toBe(true);
  });

  it("oculta páginas Spoiler e pins vinculados para jogadores não autorizados", () => {
    const spoilerPage = makePage({ id: "p-secret", is_spoiler: true });
    const pagesMap = new Map([[spoilerPage.id, spoilerPage]]);
    const spoilerAccess = new Map<string, string[]>([
      [spoilerPage.id, ["u-lucky-player"]],
    ]);

    const pinOnSpoiler: MapPin = {
      id: "pin-1",
      map_id: "map-1",
      page_id: spoilerPage.id,
      label: "Covil Secreto",
      pin_type: "dungeon",
      x: 100,
      y: 200,
      short_description: "Segredo",
      color: "#dc2626",
      created_by: "u-gm",
      updated_by: "u-gm",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
      deleted_at: null,
      deleted_by: null,
    };

    expect(canReadPage(player, spoilerPage, ["u-lucky-player"])).toBe(false);
    expect(canReadPin(player, pinOnSpoiler, pagesMap, spoilerAccess)).toBe(false);

    const authorizedPlayer = makeUser({ id: "u-lucky-player", role: "player" });
    expect(canReadPage(authorizedPlayer, spoilerPage, ["u-lucky-player"])).toBe(true);
    expect(canReadPin(authorizedPlayer, pinOnSpoiler, pagesMap, spoilerAccess)).toBe(true);

    expect(canReadPage(gm, spoilerPage, [])).toBe(true);
    expect(canReadPin(gm, pinOnSpoiler, pagesMap, spoilerAccess)).toBe(true);
  });

  it("oculta páginas em soft delete para jogadores, mas mantém visível para staff", () => {
    const deletedPage = makePage({ deleted_at: "2026-02-01T00:00:00Z" });
    expect(canReadPage(player, deletedPage, [])).toBe(false);
    expect(canReadPage(gm, deletedPage, [])).toBe(true);
    expect(canReadPage(admin, deletedPage, [])).toBe(true);
  });
});

describe("Parser de Markdown, Wikilinks e Obsidian", () => {
  it("gera slugs normalizados sem acentos", () => {
    expect(slugify("Cidadela de São Valdris!")).toBe("cidadela-de-sao-valdris");
    expect(slugify("Ordem da Chama Carmesim")).toBe("ordem-da-chama-carmesim");
  });

  it("extrai [[wikilinks]] com alias, pasta e âncora ignorando code blocks", () => {
    const md = `
Em [[Valdris]] encontramos [[NPCs/Mestre Thorne|Thorne]] e [[Torre Cinzenta#Subsolo]].
\`\`\`
Não extrair [[CodigoIgnorado]] nem \`[[InlineIgnorado]]\`.
\`\`\`
Veja também \`[[OutroIgnorado]]\`.
`;
    const links = extractWikilinks(md);
    expect(links.map((l) => l.targetTitle)).toEqual([
      "Valdris",
      "Mestre Thorne",
      "Torre Cinzenta",
    ]);
    expect(links[1].alias).toBe("Thorne");
  });

  it("extrai #tags inline ignorando títulos Markdown, cores hex e URLs", () => {
    const md = `
# Título Principal
## Subtítulo
Cor #d97706 e link https://exemplo.com/rota#ancora.
Tags reais: #porto-livre, #campanha_norte e #one-shot.
`;
    expect(extractInlineTags(md)).toEqual([
      "porto-livre",
      "campanha_norte",
      "one-shot",
    ]);
  });

  it("extrai headings para o Sumário (TOC)", () => {
    const md = `# Título\n## História\n### Fundação\n## Bairros Principais`;
    expect(extractHeadings(md)).toEqual([
      { id: "historia", text: "História", level: 2 },
      { id: "fundacao", text: "Fundação", level: 3 },
      { id: "bairros-principais", text: "Bairros Principais", level: 2 },
    ]);
  });

  it("importa nota do Obsidian preservando pasta, frontmatter, categoria e tags", () => {
    const raw = `---
title: Porto de Cinzas
category: cidade
tags: [comercio, sul]
ruler: Conselheiro Vael
population: "45.000"
custom_threat: Alto
---

# Porto de Cinzas

Cidade ligada a [[Valdris]] e dominada pela [[Liga dos Mercadores]]. #navegacao
`;
    const parsed = parseObsidianMarkdown("Reinos/Sul/Porto de Cinzas.md", raw, true);
    expect(parsed.input.title).toBe("Porto de Cinzas");
    expect(parsed.input.slug).toBe("porto-de-cinzas");
    expect(parsed.input.folder_path).toBe("/Reinos/Sul");
    expect(parsed.input.category).toBe("location");
    expect(parsed.input.tags).toEqual(["comercio", "sul", "navegacao"]);
    expect(parsed.input.infobox_data.ruler).toBe("Conselheiro Vael");
    expect(parsed.input.infobox_data.custom_fields).toEqual([
      { label: "custom_threat", value: "Alto" },
    ]);
    expect(parsed.wikilinks).toEqual(["Valdris", "Liga dos Mercadores"]);
    expect(normalizeFolderPath("Reinos\\Norte\\")).toBe("/Reinos/Norte");
  });

  it("mapeia categorias diversas (outros/bestiário) para 'other'", () => {
    const raw = `---
title: Grifo de Âmbar
category: bestiário
subtype: Criatura Alada
---

Habita as montanhas do norte.
`;
    const parsed = parseObsidianMarkdown("Bestiário/Grifo de Âmbar.md", raw, true);
    expect(parsed.input.category).toBe("other");
    expect(parsed.input.infobox_data.subtype).toBe("Criatura Alada");
  });
});
