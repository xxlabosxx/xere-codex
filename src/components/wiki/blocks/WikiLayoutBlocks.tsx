"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, ShieldAlert } from "lucide-react";
import {
  parseColumnsBlock,
  parseSpoilerBlock,
  parseTabsBlock,
} from "@/lib/markdown/rich-blocks";

interface RenderMarkdownProp {
  renderMarkdown: (md: string) => React.ReactNode;
}

export function WikiTabsBlock({
  raw,
  renderMarkdown,
}: { raw: string } & RenderMarkdownProp) {
  const tabs = useMemo(() => parseTabsBlock(raw), [raw]);
  const [activeIndex, setActiveIndex] = useState(0);

  if (tabs.length === 0) return null;
  const safeIdx = Math.min(activeIndex, tabs.length - 1);
  const current = tabs[safeIdx];

  return (
    <div
      className="my-4 overflow-hidden rounded-xl border not-prose"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div
        className="flex items-center gap-1 overflow-x-auto border-b px-2 pt-2"
        style={{
          backgroundColor: "var(--bg-elevated)",
          borderColor: "var(--border-subtle)",
        }}
      >
        {tabs.map((tab, idx) => {
          const isActive = idx === safeIdx;
          return (
            <button
              key={`${tab.title}-${idx}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`shrink-0 whitespace-nowrap rounded-t-lg border-x border-t px-3 py-1.5 text-xs font-semibold transition ${
                isActive
                  ? "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-amber-400"
                  : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.title}
            </button>
          );
        })}
      </div>

      <div className="p-4">{renderMarkdown(current.content)}</div>
    </div>
  );
}

export function WikiSpoilerBlock({
  raw,
  renderMarkdown,
}: { raw: string } & RenderMarkdownProp) {
  const parsed = useMemo(() => parseSpoilerBlock(raw), [raw]);
  const [open, setOpen] = useState(parsed.defaultOpen);

  return (
    <div
      className={`my-4 overflow-hidden rounded-xl border not-prose ${
        parsed.isSpoiler ? "border-rose-500/40" : ""
      }`}
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: parsed.isSpoiler ? undefined : "var(--border-subtle)",
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-semibold transition hover:bg-[var(--bg-hover)]"
        style={{ backgroundColor: "var(--bg-elevated)" }}
      >
        <span className="flex items-center gap-2">
          {open ? (
            <ChevronDown className="h-4 w-4 text-amber-500" />
          ) : (
            <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
          )}
          {parsed.isSpoiler && (
            <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
          )}
          <span className="text-[var(--text-primary)]">{parsed.title}</span>
        </span>
        <span className="text-[10px] font-normal text-[var(--text-muted)]">
          {open ? "Ocultar" : "Expandir"}
        </span>
      </button>

      {open && (
        <div
          className="border-t p-4"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          {renderMarkdown(parsed.content)}
        </div>
      )}
    </div>
  );
}

export function WikiColumnsBlock({
  raw,
  renderMarkdown,
}: { raw: string } & RenderMarkdownProp) {
  const cols = useMemo(() => parseColumnsBlock(raw), [raw]);
  if (cols.length === 0) return null;

  const gridClass =
    cols.length >= 3
      ? "grid-cols-1 md:grid-cols-3"
      : cols.length === 2
      ? "grid-cols-1 md:grid-cols-2"
      : "grid-cols-1";

  return (
    <div className={`my-4 grid gap-4 ${gridClass} not-prose`}>
      {cols.map((colMd, idx) => (
        <div
          key={idx}
          className="min-w-0 rounded-xl border p-4"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          {renderMarkdown(colMd)}
        </div>
      ))}
    </div>
  );
}
