import { normalizeFolderPath } from "@/lib/markdown/wikilinks";

/**
 * Calcula o novo caminho de uma pasta ao movê-la para dentro de `targetParentPath`.
 * Retorna `null` se a movimentação for inválida (raiz, mesmo destino ou ciclo para descendente).
 */
export function computeMovedFolderPath(
  sourceFolderPath: string,
  targetParentPath: string
): string | null {
  const source = normalizeFolderPath(sourceFolderPath);
  const targetParent = normalizeFolderPath(targetParentPath);

  if (source === "/") return null;
  if (targetParent === source || targetParent.startsWith(`${source}/`)) {
    return null;
  }

  const segments = source.split("/").filter(Boolean);
  const folderName = segments[segments.length - 1];
  if (!folderName) return null;

  const nextPath =
    targetParent === "/" ? `/${folderName}` : `${targetParent}/${folderName}`;

  if (nextPath === source) return null;
  return nextPath;
}

/**
 * Remapeia o `folder_path` de uma página quando uma pasta ancestral (ou a própria pasta) é movida.
 * Retorna `null` se a página não pertencer à pasta movida.
 */
export function remapPageFolderPath(
  pageFolderPath: string,
  sourceFolderPath: string,
  newFolderPath: string
): string | null {
  const current = normalizeFolderPath(pageFolderPath);
  const source = normalizeFolderPath(sourceFolderPath);
  const dest = normalizeFolderPath(newFolderPath);

  if (current === source) return dest;
  if (current.startsWith(`${source}/`)) {
    return `${dest}${current.slice(source.length)}`;
  }
  return null;
}

export function canDropFolderInto(
  sourceFolderPath: string,
  targetParentPath: string
): boolean {
  return computeMovedFolderPath(sourceFolderPath, targetParentPath) !== null;
}

/**
 * Retorna true se `candidatePath` for exatamente `folderPath` ou uma subpasta dentro dele.
 */
export function isPathInsideFolder(
  candidatePath: string,
  folderPath: string
): boolean {
  const candidate = normalizeFolderPath(candidatePath);
  const folder = normalizeFolderPath(folderPath);
  if (folder === "/") return false;
  return candidate === folder || candidate.startsWith(`${folder}/`);
}
