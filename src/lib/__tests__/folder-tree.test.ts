import { describe, expect, it } from "vitest";
import {
  canDropFolderInto,
  computeMovedFolderPath,
  filterFolderTree,
  isPathInsideFolder,
  remapPageFolderPath,
  type FolderTreeNode,
} from "@/lib/folders/folder-tree";
import { createDemoSeed } from "@/lib/data/demo-seed";
import { demoActions } from "@/lib/data/local-demo-repository";

describe("folder tree drag-and-drop helpers", () => {
  it("move pasta para dentro de outra pasta", () => {
    expect(computeMovedFolderPath("/Cidade", "/Reinos")).toBe("/Reinos/Cidade");
    expect(computeMovedFolderPath("/Personagens/NPCs", "/")).toBe("/NPCs");
  });

  it("impede mover pasta para si mesma, para o mesmo pai ou para um descendente", () => {
    expect(canDropFolderInto("/Personagens", "/Personagens")).toBe(false);
    expect(canDropFolderInto("/Personagens", "/Personagens/NPCs")).toBe(false);
    expect(canDropFolderInto("/Personagens/NPCs", "/Personagens")).toBe(false);
    expect(canDropFolderInto("/", "/Reinos")).toBe(false);
  });

  it("remapeia folder_path de páginas diretas e de subpastas", () => {
    expect(
      remapPageFolderPath("/Personagens/NPCs", "/Personagens", "/Mundo/Personagens")
    ).toBe("/Mundo/Personagens/NPCs");

    expect(
      remapPageFolderPath("/Personagens", "/Personagens", "/Mundo/Personagens")
    ).toBe("/Mundo/Personagens");

    expect(
      remapPageFolderPath("/Reinos", "/Personagens", "/Mundo/Personagens")
    ).toBeNull();
  });

  it("identifica caminhos dentro de um diretório e move páginas para a root ao excluir pasta", () => {
    expect(isPathInsideFolder("/Personagens", "/Personagens")).toBe(true);
    expect(isPathInsideFolder("/Personagens/NPCs", "/Personagens")).toBe(true);
    expect(isPathInsideFolder("/Personagens2", "/Personagens")).toBe(false);
    expect(isPathInsideFolder("/Reinos", "/")).toBe(false);

    const seed = createDemoSeed();
    const totalBefore = seed.pages.length;
    const inPersonagens = seed.pages.filter((p) =>
      isPathInsideFolder(p.folder_path, "/Personagens")
    );
    expect(inPersonagens.length).toBeGreaterThan(0);

    const afterDelete = demoActions.deleteFolder(seed, "/Personagens");
    expect(afterDelete.pages.length).toBe(totalBefore);
    for (const moved of inPersonagens) {
      const updated = afterDelete.pages.find((p) => p.id === moved.id)!;
      expect(updated.deleted_at).toBeNull();
      expect(updated.folder_path).toBe("/");
    }
  });

  it("filtra árvore por nome de página ou diretório (insensível a acentos)", () => {
    type SimplePage = { title: string; folder_path: string };
    const root: FolderTreeNode<SimplePage> = {
      name: "Raiz",
      path: "/",
      pages: [{ title: "Crônica Inicial", folder_path: "/" }],
      children: new Map([
        [
          "Facções",
          {
            name: "Facções",
            path: "/Facções",
            pages: [{ title: "Calamidade", folder_path: "/Facções" }],
            children: new Map(),
          },
        ],
        [
          "Locais",
          {
            name: "Locais",
            path: "/Locais",
            pages: [],
            children: new Map([
              [
                "Cidade",
                {
                  name: "Cidade",
                  path: "/Locais/Cidade",
                  pages: [{ title: "Manguense", folder_path: "/Locais/Cidade" }],
                  children: new Map(),
                },
              ],
            ]),
          },
        ],
      ]),
    };

    // Busca por diretório ("faccoes" sem acento)
    const byDir = filterFolderTree(root, "faccoes");
    expect(byDir.children.has("Facções")).toBe(true);
    expect(byDir.children.has("Locais")).toBe(false);
    expect(byDir.children.get("Facções")?.pages[0].title).toBe("Calamidade");

    // Busca por página aninhada ("mangu")
    const byPage = filterFolderTree(root, "mangu");
    expect(byPage.children.has("Facções")).toBe(false);
    expect(byPage.children.has("Locais")).toBe(true);
    expect(byPage.children.get("Locais")?.children.has("Cidade")).toBe(true);
  });
});
