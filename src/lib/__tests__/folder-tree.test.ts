import { describe, expect, it } from "vitest";
import {
  canDropFolderInto,
  computeMovedFolderPath,
  remapPageFolderPath,
} from "@/lib/folders/folder-tree";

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
});
