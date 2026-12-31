import type {
  PageLink,
  WikiCategory,
  WikiPage,
  WikiSettings,
} from "@/lib/data/types";
import { UNCATEGORIZED_ID } from "@/lib/data/infobox-templates";
import { buildWikiHealthReport } from "@/lib/wiki/wiki-health";

/**
 * Gera um documento Markdown compacto e fiel com o catálogo atual das páginas
 * públicas da wiki, para servir de contexto para IAs generativas sem alucinar lore.
 * Ignora páginas marcadas como spoiler ou excluídas.
 */
export function buildWorldContextMarkdown(params: {
  settings: Pick<WikiSettings, "world_name" | "description">;
  pages: WikiPage[];
  links: PageLink[];
  categories: WikiCategory[];
}): string {
  const { settings, pages, links, categories } = params;
  const publicPages = pages
    .filter((p) => p.deleted_at === null && !p.is_spoiler)
    .sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));

  const pagesById = new Map(publicPages.map((p) => [p.id, p]));
  const activeCategoryIds = new Set(categories.map((c) => c.id));
  const categoryLabelById = new Map(categories.map((c) => [c.id, c.label]));

  const lines: string[] = [
    `# Contexto do Mundo — ${settings.world_name}`,
    "",
  ];

  if (settings.description?.trim()) {
    lines.push(settings.description.trim(), "");
  }

  lines.push(
    "> Este arquivo lista apenas as **páginas públicas** existentes na wiki.",
    "> Use exclusivamente estes nomes ao citar `[[Páginas]]` e não invente fatos que contradigam o que já está registrado.",
    ""
  );

  // Agrupa páginas públicas por categoria
  const grouped = new Map<string, WikiPage[]>();
  for (const page of publicPages) {
    const catId = activeCategoryIds.has(page.category)
      ? page.category
      : UNCATEGORIZED_ID;
    const list = grouped.get(catId) ?? [];
    list.push(page);
    grouped.set(catId, list);
  }

  const orderedCategoryIds = [
    ...categories.map((c) => c.id),
    UNCATEGORIZED_ID,
  ].filter((id) => (grouped.get(id)?.length ?? 0) > 0);

  lines.push(`## Páginas Existentes (${publicPages.length})`, "");

  for (const catId of orderedCategoryIds) {
    const catLabel =
      catId === UNCATEGORIZED_ID
        ? "Sem categoria"
        : categoryLabelById.get(catId) ?? catId;
    const list = grouped.get(catId) ?? [];

    lines.push(`### ${catLabel} (${list.length})`, "");

    for (const page of list) {
      lines.push(`#### [[${page.title}]]`);

      const metaParts: string[] = [`Pasta: \`${page.folder_path}\``];
      if (page.tags.length > 0) {
        metaParts.push(`Tags: ${page.tags.map((t) => `#${t}`).join(", ")}`);
      }
      lines.push(`- ${metaParts.join(" | ")}`);

      if (page.summary?.trim()) {
        lines.push(`- Resumo: ${page.summary.trim()}`);
      }

      // Campos preenchidos da Infobox (omite campos internos __* e player_name por privacidade)
      const infoEntries = Object.entries(page.infobox_data ?? {}).filter(
        ([k, v]) =>
          k !== "custom_fields" &&
          k !== "player_name" &&
          !k.startsWith("__") &&
          typeof v === "string" &&
          v.trim().length > 0
      );
      if (infoEntries.length > 0) {
        const formattedInfo = infoEntries
          .map(([k, v]) => `${k.replace(/_/g, " ")}: ${String(v).trim()}`)
          .join(" | ");
        lines.push(`- Ficha: ${formattedInfo}`);
      }

      // Conexões diretas públicas
      const outgoing = Array.from(
        new Set(
          links
            .filter(
              (l) =>
                l.source_page_id === page.id &&
                l.target_page_id &&
                l.target_page_id !== page.id
            )
            .map((l) => pagesById.get(l.target_page_id!)?.title)
            .filter((t): t is string => Boolean(t))
        )
      ).sort((a, b) => a.localeCompare(b, "pt-BR"));

      if (outgoing.length > 0) {
        lines.push(`- Conecta com: ${outgoing.map((t) => `[[${t}]]`).join(", ")}`);
      }

      lines.push("");
    }
  }

  // Lista de citações públicas sem página criada
  const health = buildWikiHealthReport({
    pages: publicPages,
    links,
    pins: [],
    categories,
  });

  if (health.brokenLinks.length > 0) {
    lines.push(
      `## Páginas Citadas Ainda Não Criadas (${health.brokenLinks.length})`,
      ""
    );
    for (const item of health.brokenLinks) {
      const citedIn = item.sources.map((s) => `[[${s.title}]]`).join(", ");
      lines.push(
        `- **[[${item.targetTitle}]]** (${item.mentionCount} ${
          item.mentionCount === 1 ? "menção" : "menções"
        } — citada em: ${citedIn})`
      );
    }
    lines.push("");
  }

  return lines.join("\n").trim() + "\n";
}
