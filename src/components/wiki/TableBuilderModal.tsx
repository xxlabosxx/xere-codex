"use client";

import React, { useMemo, useState } from "react";
import { Eye, Plus, Table2, Trash2, X } from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import { MarkdownRenderer } from "@/components/wiki/MarkdownRenderer";

interface TableBuilderModalProps {
  open: boolean;
  onClose: () => void;
  onInsert: (markdownTable: string) => void;
}

export function TableBuilderModal({
  open,
  onClose,
  onInsert,
}: TableBuilderModalProps) {
  const { pages } = useWiki();
  const [headers, setHeaders] = useState<string[]>(["", "", ""]);
  const [rows, setRows] = useState<string[][]>([
    ["", "", ""],
    ["", "", ""],
  ]);

  const previewMarkdown = useMemo(() => {
    const cleanHeaders = headers.map((h, i) =>
      (h.trim() || `Coluna ${i + 1}`).replace(/\|/g, "\\|")
    );
    const separator = cleanHeaders.map(() => "---");
    const cleanRows = rows.map((row) =>
      cleanHeaders.map((_, cIdx) =>
        (row[cIdx] ?? "").trim().replace(/\|/g, "\\|") || "—"
      )
    );
    return [
      `| ${cleanHeaders.join(" | ")} |`,
      `| ${separator.join(" | ")} |`,
      ...cleanRows.map((r) => `| ${r.join(" | ")} |`),
    ].join("\n");
  }, [headers, rows]);

  if (!open) return null;

  const addColumn = () => {
    setHeaders((prev) => [...prev, ""]);
    setRows((prev) => prev.map((r) => [...r, ""]));
  };

  const removeColumn = (colIdx: number) => {
    if (headers.length <= 1) return;
    setHeaders((prev) => prev.filter((_, i) => i !== colIdx));
    setRows((prev) => prev.map((r) => r.filter((_, i) => i !== colIdx)));
  };

  const addRow = () => {
    setRows((prev) => [...prev, headers.map(() => "")]);
  };

  const removeRow = (rowIdx: number) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((_, i) => i !== rowIdx));
  };

  const handleInsert = () => {
    onInsert(`\n${previewMarkdown}\n`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[1260] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b px-4 py-3 sm:px-6"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="flex items-center gap-2">
            <Table2 className="h-4 w-4 text-amber-500" />
            <h2 className="font-display text-base font-bold">
              Construtor Visual de Tabela
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-auto p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[var(--text-muted)]">
              Suporta <code>[[Página]]</code> e <code>[badge:Texto|cor]</code> nas células.
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={addColumn}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium hover:bg-[var(--bg-hover)]"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <Plus className="h-3.5 w-3.5 text-amber-500" />
                Coluna
              </button>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium hover:bg-[var(--bg-hover)]"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <Plus className="h-3.5 w-3.5 text-amber-500" />
                Linha
              </button>
            </div>
          </div>

          <div
            className="overflow-x-auto rounded-xl border"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <table className="w-full text-xs">
              <thead>
                <tr style={{ backgroundColor: "var(--bg-elevated)" }}>
                  {headers.map((h, cIdx) => (
                    <th key={cIdx} className="p-2">
                      <div className="flex items-center gap-1">
                        <input
                          value={h}
                          onChange={(e) =>
                            setHeaders((prev) =>
                              prev.map((val, i) => (i === cIdx ? e.target.value : val))
                            )
                          }
                          placeholder={`Coluna ${cIdx + 1}`}
                          className="w-full min-w-[110px] rounded border px-2 py-1 font-semibold outline-none focus:border-amber-500"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            borderColor: "var(--border-subtle)",
                          }}
                        />
                        {headers.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeColumn(cIdx)}
                            className="rounded p-1 text-[var(--text-muted)] hover:text-rose-400"
                            title="Remover coluna"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </th>
                  ))}
                  <th className="w-8 p-2" />
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {rows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {headers.map((_, cIdx) => (
                      <td key={cIdx} className="p-2">
                        <input
                          value={row[cIdx] ?? ""}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((r, ri) =>
                                ri === rIdx
                                  ? r.map((cell, ci) =>
                                      ci === cIdx ? e.target.value : cell
                                    )
                                  : r
                              )
                            )
                          }
                          placeholder="Valor"
                          className="w-full min-w-[110px] rounded border px-2 py-1 outline-none focus:border-amber-500"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            borderColor: "var(--border-subtle)",
                          }}
                        />
                      </td>
                    ))}
                    <td className="p-2 text-center">
                      {rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRow(rIdx)}
                          className="rounded p-1 text-[var(--text-muted)] hover:text-rose-400"
                          title="Remover linha"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div
            className="rounded-xl border p-3.5"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <Eye className="h-3.5 w-3.5 text-amber-500" />
              Pré-visualização
            </div>
            <MarkdownRenderer content={previewMarkdown} pages={pages} />
          </div>
        </div>

        <div
          className="flex justify-end gap-2 border-t px-4 py-3 sm:px-6"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border px-3.5 py-2 text-xs font-medium hover:bg-[var(--bg-hover)]"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleInsert}
            className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500"
          >
            Inserir Tabela
          </button>
        </div>
      </div>
    </div>
  );
}
