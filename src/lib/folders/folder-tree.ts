import { normalizeFolderPath } from "@/lib/markdown/wikilinks";
import { matchesIdentityQuery, normalizeTagSearch } from "@/lib/tags/tag-autocomplete";

export interface FolderTreeNode<TPage extends { title: string; folder_path: string }> {
  name: string;
  path: string;
  children: Map<string, FolderTreeNode<TPage>>;
  pages: TPage[];
}

/**
 * Filtra uma árvore de diretórios e páginas por texto (insensível a acentos e maiúsculas).
 * - Se um diretório corresponde ao termo, ele e seu conteúdo são preservados.
 * - Caso contrário, mantém apenas páginas correspondentes e subdiretórios com resultados.
 */
export function filterFolderTree<TPage extends { title: string; folder_path: string }>(
  node: FolderTreeNode<TPage>,
  rawQuery: string
): FolderTreeNode<TPage> {
  const q = normalizeTagSearch(rawQuery);
  if (!q) return node;

  const selfMatches =
    node.path !== "/" &&
    (matchesIdentityQuery(node.name, rawQuery) ||
      matchesIdentityQuery(node.path, rawQuery));

  if (selfMatches) {
    return node;
  }

  const filteredChildren = new Map<string, FolderTreeNode<TPage>>();
  for (const [key, child] of node.children.entries()) {
    const filteredChild = filterFolderTree(child, rawQuery);
    const childSelfMatches =
      matchesIdentityQuery(child.name, rawQuery) ||
      matchesIdentityQuery(child.path, rawQuery);

    if (
      childSelfMatches ||
      filteredChild.pages.length > 0 ||
      filteredChild.children.size > 0
    ) {
      filteredChildren.set(key, filteredChild);
    }
  }

  const filteredPages = node.pages.filter(
    (p) =>
      matchesIdentityQuery(p.title, rawQuery) ||
      matchesIdentityQuery(p.folder_path, rawQuery)
  );

  return {
    name: node.name,
    path: node.path,
    children: filteredChildren,
    pages: filteredPages,
  };
}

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
