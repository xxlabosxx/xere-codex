import { describe, expect, it } from "vitest";
import { createDemoSeed } from "@/lib/data/demo-seed";
import { demoActions } from "@/lib/data/local-demo-repository";
import {
  resolveCategoryMeta,
  UNCATEGORIZED_ID,
} from "@/lib/data/infobox-templates";
import {
  canDeleteCategory,
  canManageCategories,
} from "@/lib/permissions";

describe("CRUD de categorias, permissões e fallback Sem categoria", () => {
  it("permite que jogadores comuns criem e editem categorias, mas bloqueia exclusão", () => {
    const seed = createDemoSeed();
    const playerUser = seed.profiles.find((u) => u.role === "player")!;
    expect(canManageCategories(playerUser)).toBe(true);
    expect(canDeleteCategory(playerUser)).toBe(false);

    const asPlayer = { ...seed, currentUserId: playerUser.id };

    const createdRes = demoActions.createCategory(asPlayer, {
      label: "Panteão",
      pluralLabel: "Divindades e Panteão",
      color: "#eab308",
      fields: [{ key: "dominio", label: "Domínio", placeholder: "Domínio divino" }],
    });

    expect(createdRes.category.id).toBe("panteao");
    expect(createdRes.state.categories.some((c) => c.id === "panteao")).toBe(true);

    const updatedRes = demoActions.updateCategory(createdRes.state, "panteao", {
      label: "Divindade",
      pluralLabel: "Divindades",
      color: "#f59e0b",
      fields: [{ key: "dominio", label: "Domínio", placeholder: "Domínio divino" }],
    });

    expect(updatedRes.category.label).toBe("Divindade");

    expect(() =>
      demoActions.deleteCategory(updatedRes.state, "panteao")
    ).toThrow(/Apenas Mestres e Administradores/i);
  });

  it("ao excluir uma categoria como Mestre/Admin, preserva as páginas e as move para 'Sem categoria'", () => {
    const seed = createDemoSeed();
    const gmUser = seed.profiles.find((u) => u.role === "gm")!;
    expect(canDeleteCategory(gmUser)).toBe(true);

    const asGm = { ...seed, currentUserId: gmUser.id };
    const totalPagesBefore = asGm.pages.length;
    const locationPagesBefore = asGm.pages.filter((p) => p.category === "location");
    expect(locationPagesBefore.length).toBeGreaterThan(0);

    const afterDelete = demoActions.deleteCategory(asGm, "location");

    // Nenhuma página é excluída
    expect(afterDelete.pages.length).toBe(totalPagesBefore);
    expect(afterDelete.categories.some((c) => c.id === "location")).toBe(false);

    // Todas as páginas da categoria excluída agora são "uncategorized" -> "Sem categoria"
    for (const oldLoc of locationPagesBefore) {
      const preserved = afterDelete.pages.find((p) => p.id === oldLoc.id)!;
      expect(preserved).toBeDefined();
      expect(preserved.deleted_at).toBeNull();
      expect(preserved.category).toBe(UNCATEGORIZED_ID);

      const meta = resolveCategoryMeta(preserved.category, afterDelete.categories);
      expect(meta.id).toBe(UNCATEGORIZED_ID);
      expect(meta.label).toBe("Sem categoria");
    }
  });
});
