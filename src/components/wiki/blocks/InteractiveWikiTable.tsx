"use client";

import React, { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from "lucide-react";
import { matchesIdentityQuery } from "@/lib/tags/tag-autocomplete";

interface InteractiveWikiTableProps {
  children: React.ReactNode;
}

function extractNodeText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractNodeText(node.props.children);
  }
  return "";
}

export function InteractiveWikiTable({ children }: InteractiveWikiTableProps) {
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [filter, setFilter] = useState("");

  const { headerCells, bodyRows } = useMemo(() => {
    const childArray = React.Children.toArray(children);
    let headers: React.ReactElement[] = [];
    let rows: React.ReactElement[] = [];

    for (const section of childArray) {
      if (!React.isValidElement<{ children?: React.ReactNode }>(section)) continue;
      const tag = typeof section.type === "string" ? section.type : "";
      if (tag === "thead") {
        const trs = React.Children.toArray(section.props.children).filter(
          React.isValidElement
        ) as React.ReactElement<{ children?: React.ReactNode }>[];
        if (trs[0]) {
          headers = React.Children.toArray(trs[0].props.children).filter(
            React.isValidElement
          ) as React.ReactElement[];
        }
      } else if (tag === "tbody") {
        rows = React.Children.toArray(section.props.children).filter(
          React.isValidElement
        ) as React.ReactElement[];
      }
    }

    return { headerCells: headers, bodyRows: rows };
  }, [children]);

  const processedRows = useMemo(() => {
    const q = filter.trim();
    const filtered = q
      ? bodyRows.filter((row) =>
          matchesIdentityQuery(extractNodeText(row), q)
        )
      : [...bodyRows];

    if (sortCol === null) return filtered;

    return filtered.sort((a, b) => {
      const aProps = a.props as { children?: React.ReactNode };
      const bProps = b.props as { children?: React.ReactNode };
      const aCells = React.Children.toArray(aProps.children);
      const bCells = React.Children.toArray(bProps.children);
      const aTxt = extractNodeText(aCells[sortCol]).trim();
      const bTxt = extractNodeText(bCells[sortCol]).trim();

      const aNum = Number(aTxt.replace(/[^\d.,-]/g, "").replace(",", "."));
      const bNum = Number(bTxt.replace(/[^\d.,-]/g, "").replace(",", "."));
      const bothNumeric =
        aTxt.length > 0 &&
        bTxt.length > 0 &&
        !Number.isNaN(aNum) &&
        !Number.isNaN(bNum) &&
        /^[-+\d.,%\s]+$/.test(aTxt) &&
        /^[-+\d.,%\s]+$/.test(bTxt);

      let cmp = 0;
      if (bothNumeric) {
        cmp = aNum - bNum;
      } else {
        cmp = aTxt.localeCompare(bTxt, "pt-BR", { sensitivity: "base" });
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [bodyRows, filter, sortCol, sortDir]);

  const handleSortClick = (colIdx: number) => {
    if (sortCol !== colIdx) {
      setSortCol(colIdx);
      setSortDir("asc");
    } else if (sortDir === "asc") {
      setSortDir("desc");
    } else {
      setSortCol(null);
    }
  };

  // Fallback seguro caso a estrutura seja atípica
  if (headerCells.length === 0) {
    return (
      <div className="my-4 overflow-x-auto">
        <table>{children}</table>
      </div>
    );
  }

  return (
    <div className="my-4 space-y-2">
      {bodyRows.length >= 6 && (
        <div
          className="flex max-w-xs items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filtrar tabela..."
            className="w-full bg-transparent outline-none placeholder:text-[var(--text-muted)]"
          />
        </div>
      )}

      <div className="overflow-x-auto rounded-lg">
        <table className="!my-0">
          <thead>
            <tr>
              {headerCells.map((cell, idx) => {
                const isSorted = sortCol === idx;
                const cellProps = cell.props as { children?: React.ReactNode };
                return (
                  <th
                    key={idx}
                    onClick={() => handleSortClick(idx)}
                    className="cursor-pointer select-none transition hover:text-amber-400"
                    title="Clique para ordenar esta coluna"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <span>{cellProps.children}</span>
                      {isSorted ? (
                        sortDir === "asc" ? (
                          <ArrowUp className="h-3 w-3 text-amber-400" />
                        ) : (
                          <ArrowDown className="h-3 w-3 text-amber-400" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-35" />
                      )}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {processedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={headerCells.length}
                  className="py-4 text-center text-xs text-[var(--text-muted)]"
                >
                  Nenhuma linha corresponde ao filtro.
                </td>
              </tr>
            ) : (
              processedRows
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
