"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type { WikiPage } from "@/lib/data/types";
import { slugify } from "@/lib/markdown/wikilinks";

interface WikilinkTextProps {
  text: string;
  pages: WikiPage[];
  /** Se false, renderiza apenas o texto/apelido sem tags <a> ou botões interativos. */
  interactive?: boolean;
  className?: string;
}

const RICH_INLINE_TOKEN_REGEX =
  /(\[\[[^[\]\n]+\]\]|\[kbd:[^\]\n]+\]|\[badge:[^\]\n]+\]|\[bar:[^\]\n]+\]|\|\|[^|\n]+\|\|)/g;

const BADGE_TONES: Record<string, string> = {
  amber: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  rose: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  red: "border-red-500/40 bg-red-500/15 text-red-300",
  emerald: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  sky: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  purple: "border-purple-500/40 bg-purple-500/15 text-purple-300",
  slate: "border-slate-500/40 bg-slate-500/15 text-slate-300",
};

const BAR_COLORS: Record<string, string> = {
  amber: "#f59e0b",
  rose: "#f43f5e",
  red: "#ef4444",
  emerald: "#10b981",
  sky: "#38bdf8",
  purple: "#a855f7",
  slate: "#94a3b8",
};

function InlineSpoiler({ text, interactive }: { text: string; interactive: boolean }) {
  const [revealed, setRevealed] = useState(false);

  if (!interactive) {
    return (
      <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[var(--text-muted)]">
        •••
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setRevealed((v) => !v);
      }}
      title={revealed ? "Clique para ocultar spoiler" : "Clique para revelar spoiler"}
      className={`inline rounded px-1.5 py-0.5 text-xs transition ${
        revealed
          ? "bg-rose-500/15 text-rose-200"
          : "bg-slate-700/80 text-transparent select-none hover:bg-slate-600/80"
      }`}
    >
      {text}
    </button>
  );
}

export function WikilinkText({
  text,
  pages,
  interactive = true,
  className,
}: WikilinkTextProps) {
  const { byTitle, bySlug } = useMemo(() => {
    const tMap = new Map<string, WikiPage>();
    const sMap = new Map<string, WikiPage>();
    for (const p of pages) {
      tMap.set(p.title.toLowerCase(), p);
      sMap.set(p.slug, p);
    }
    return { byTitle: tMap, bySlug: sMap };
  }, [pages]);

  const hasSpecialTokens =
    text.includes("[[") ||
    text.includes("[kbd:") ||
    text.includes("[badge:") ||
    text.includes("[bar:") ||
    text.includes("||");

  if (!hasSpecialTokens) {
    return <span className={className}>{text}</span>;
  }

  const segments = text.split(RICH_INLINE_TOKEN_REGEX);

  return (
    <span className={className}>
      {segments.map((segment, idx) => {
        if (!segment) return null;

        // 1. [kbd:Open / Activate]
        if (segment.startsWith("[kbd:") && segment.endsWith("]")) {
          const label = segment.slice(5, -1).trim();
          return (
            <kbd
              key={idx}
              className="mx-0.5 inline-flex items-center rounded border border-b-2 px-1.5 py-0.5 font-mono text-[11px] font-semibold shadow-sm"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              {label}
            </kbd>
          );
        }

        // 2. [badge:Texto|cor]
        if (segment.startsWith("[badge:") && segment.endsWith("]")) {
          const inner = segment.slice(7, -1).trim();
          const [rawLabel, rawTone = "amber"] = inner.split("|").map((s) => s.trim());
          const toneClass = BADGE_TONES[rawTone.toLowerCase()] ?? BADGE_TONES.amber;
          return (
            <span
              key={idx}
              className={`mx-0.5 inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-none ${toneClass}`}
            >
              {rawLabel}
            </span>
          );
        }

        // 3. [bar:75/100|amber|Rótulo opcional] ou [bar:80%|emerald]
        if (segment.startsWith("[bar:") && segment.endsWith("]")) {
          const inner = segment.slice(5, -1).trim();
          const [rawVal = "0", rawTone = "amber", rawCaption] = inner
            .split("|")
            .map((s) => s.trim());
          let pct = 0;
          if (rawVal.includes("/")) {
            const [num, den] = rawVal.split("/").map((n) => Number(n.trim()));
            pct = den > 0 ? (num / den) * 100 : 0;
          } else {
            pct = Number(rawVal.replace("%", ""));
          }
          const clamped = Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
          const fillColor = /^#[0-9a-fA-F]{3,8}$/.test(rawTone)
            ? rawTone
            : BAR_COLORS[rawTone.toLowerCase()] ?? BAR_COLORS.amber;

          return (
            <span
              key={idx}
              className="mx-0.5 inline-flex min-w-[96px] max-w-[160px] flex-col gap-0.5 align-middle"
            >
              <span className="flex items-center justify-between gap-2 text-[10px] font-semibold text-[var(--text-secondary)]">
                <span>{rawCaption || rawVal}</span>
                {rawCaption && <span>{rawVal}</span>}
              </span>
              <span
                className="block h-1.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: "var(--bg-canvas)" }}
              >
                <span
                  className="block h-full rounded-full transition-all"
                  style={{ width: `${clamped}%`, backgroundColor: fillColor }}
                />
              </span>
            </span>
          );
        }

        // 4. ||spoiler||
        if (segment.startsWith("||") && segment.endsWith("||") && segment.length > 4) {
          return (
            <InlineSpoiler
              key={idx}
              text={segment.slice(2, -2)}
              interactive={interactive}
            />
          );
        }

        // 5. [[Wikilink|Alias]]
        if (!segment.startsWith("[[") || !segment.endsWith("]]")) {
          return <React.Fragment key={idx}>{segment}</React.Fragment>;
        }

        const inner = segment.slice(2, -2).trim();
        if (!inner) return <React.Fragment key={idx}>{segment}</React.Fragment>;

        const [rawTarget, rawAlias] = inner.split("|");
        const withoutAnchor = rawTarget.split("#")[0].trim();
        const targetTitle = withoutAnchor.includes("/")
          ? withoutAnchor.split("/").pop()!.trim()
          : withoutAnchor;
        const alias = (rawAlias ?? targetTitle).trim();
        const targetSlug = slugify(targetTitle);

        const targetPage =
          byTitle.get(targetTitle.toLowerCase()) ?? bySlug.get(targetSlug) ?? null;

        if (!interactive) {
          return (
            <span
              key={idx}
              className={
                targetPage
                  ? "font-medium text-amber-400"
                  : "text-amber-400/75 underline decoration-dashed underline-offset-2"
              }
            >
              {alias}
            </span>
          );
        }

        if (targetPage) {
          return (
            <Link
              key={idx}
              href={`/wiki/${targetPage.slug}`}
              title={targetPage.summary || targetPage.title}
              className="font-medium text-amber-400 underline decoration-amber-500/40 underline-offset-2 transition hover:text-amber-300 hover:decoration-amber-400"
            >
              {alias}
            </Link>
          );
        }

        return (
          <Link
            key={idx}
            href={`/wiki/new?title=${encodeURIComponent(targetTitle)}`}
            title={`Página "${targetTitle}" ainda não existe — clique para criar`}
            className="text-amber-400/75 underline decoration-dashed decoration-amber-500/40 underline-offset-2 transition hover:text-amber-300"
          >
            {alias}
          </Link>
        );
      })}
    </span>
  );
}
