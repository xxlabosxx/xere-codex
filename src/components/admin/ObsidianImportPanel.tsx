"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  FileText,
  FolderOpen,
  ShieldAlert,
  Upload,
} from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import { getCategoryBadgeStyle } from "@/lib/data/infobox-templates";
import {
  extractMarkdownFilesFromZip,
  parseObsidianMarkdown,
  type ParsedObsidianFile,
} from "@/lib/markdown/obsidian-importer";
import { canImportObsidian } from "@/lib/permissions";
import { slugify } from "@/lib/markdown/wikilinks";

interface ObsidianImportPanelProps {
  embedded?: boolean;
}

export function ObsidianImportPanel({ embedded = false }: ObsidianImportPanelProps) {
  const { currentUser, pages, importObsidianBatch, getCategory } = useWiki();
  const allowed = canImportObsidian(currentUser);

  const [parsedFiles, setParsedFiles] = useState<ParsedObsidianFile[]>([]);
  const [conflictPolicy, setConflictPolicy] = useState<"skip" | "update">("skip");
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{
    created: number;
    updated: number;
    skipped: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const existingSlugs = useMemo(
    () => new Set(pages.map((p) => p.slug)),
    [pages]
  );

  if (!allowed) {
    return (
      <div className="mx-auto max-w-xl p-8 text-center">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-rose-400" />
        <h1 className="font-display text-xl font-bold">Acesso Restrito</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Apenas Administradores podem importar vaults do Obsidian.
        </p>
      </div>
    );
  }

  const handleFilesSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setError(null);
    setResult(null);

    try {
      const collected: { path: string; content: string }[] = [];

      for (const file of Array.from(fileList)) {
        if (file.name.toLowerCase().endsWith(".zip")) {
          const buffer = await file.arrayBuffer();
          const mdFiles = await extractMarkdownFilesFromZip(buffer);
          collected.push(...mdFiles);
        } else if (file.name.toLowerCase().endsWith(".md")) {
          const content = await file.text();
          const relative =
            (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
            file.name;
          collected.push({ path: relative, content });
        }
      }

      if (collected.length === 0) {
        setError("Nenhum arquivo .md válido encontrado na seleção.");
        return;
      }

      const parsed = collected.map((f) =>
        parseObsidianMarkdown(f.path, f.content, true)
      );
      setParsedFiles(parsed);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao processar arquivos."
      );
    }
  };

  const handleImport = async () => {
    if (parsedFiles.length === 0) return;
    setImporting(true);
    setError(null);
    try {
      const summary = await importObsidianBatch(parsedFiles, conflictPolicy);
      setResult(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao importar notas.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className={embedded ? "space-y-6" : "mx-auto max-w-5xl space-y-6 p-4 lg:p-8"}>
      <div>
        <h2
          className={`font-display font-bold ${
            embedded ? "text-lg" : "text-2xl"
          }`}
        >
          Importador de Vault do Obsidian
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Envie um arquivo <code>.zip</code> do seu cofre do Obsidian ou selecione múltiplos arquivos <code>.md</code>. Pastas, YAML frontmatter, <code>#tags</code> e <code>[[wikilinks]]</code> serão preservados e conectados automaticamente no Grafo.
        </p>
      </div>

      <div
        className="rounded-2xl border border-dashed p-8 text-center"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <Upload className="mx-auto mb-3 h-9 w-9 text-amber-500" />
        <p className="text-sm font-medium">
          Selecione o <code>.zip</code> do Vault ou vários arquivos <code>.md</code>
        </p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Arquivos internos de configuração (<code>.obsidian/</code> e <code>.trash/</code>) são ignorados automaticamente.
        </p>
        <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500">
          <Upload className="h-3.5 w-3.5" />
          Escolher Arquivos (.zip ou .md)
          <input
            type="file"
            multiple
            accept=".zip,.md"
            onChange={handleFilesSelected}
            className="hidden"
          />
        </label>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {result && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>
              Importação concluída! <strong>{result.created}</strong> criadas,{" "}
              <strong>{result.updated}</strong> atualizadas,{" "}
              <strong>{result.skipped}</strong> ignoradas.
            </span>
          </div>
          <Link href="/graph" className="font-semibold underline">
            Ver conexões no Grafo
          </Link>
        </div>
      )}

      {parsedFiles.length > 0 && (
        <div
          className="space-y-4 rounded-2xl border p-5"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold">
                Pré-visualização ({parsedFiles.length} notas detectadas)
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Revise as categorias inferidas e escolha o que fazer caso alguma página já exista.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={conflictPolicy}
                onChange={(e) =>
                  setConflictPolicy(e.target.value as "skip" | "update")
                }
                className="rounded-lg border px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <option value="skip">Se já existir: Pular página</option>
                <option value="update">
                  Se já existir: Atualizar criando revisão
                </option>
              </select>

              <button
                onClick={handleImport}
                disabled={importing}
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
              >
                {importing ? "Importando..." : `Importar ${parsedFiles.length} Notas`}
              </button>
            </div>
          </div>

          <div
            className="max-h-[420px] overflow-auto rounded-xl border"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <table className="w-full text-left text-xs">
              <thead
                className="sticky top-0 border-b text-[11px] uppercase text-[var(--text-muted)]"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <tr>
                  <th className="px-3 py-2">Título</th>
                  <th className="px-3 py-2">Pasta</th>
                  <th className="px-3 py-2">Categoria</th>
                  <th className="px-3 py-2">Links</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody
                className="divide-y"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                {parsedFiles.map((item) => {
                  const slug = item.input.slug || slugify(item.input.title);
                  const exists = existingSlugs.has(slug);
                  const cat = getCategory(item.input.category);
                  return (
                    <tr key={item.sourcePath}>
                      <td className="px-3 py-2 font-medium">
                        <span className="inline-flex items-center gap-1.5">
                          <FileText className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                          {item.input.title}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <FolderOpen className="h-3 w-3" />
                          {item.input.folder_path}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className="rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                          style={getCategoryBadgeStyle(cat.color)}
                        >
                          {cat.label}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-[var(--text-muted)]">
                        {item.wikilinks.length}
                      </td>
                      <td className="px-3 py-2">
                        {exists ? (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-400">
                            Conflito ({conflictPolicy === "skip" ? "Pular" : "Nova revisão"})
                          </span>
                        ) : (
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-400">
                            Nova
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
