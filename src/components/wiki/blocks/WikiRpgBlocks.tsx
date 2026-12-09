"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { Quote, Shield, Swords, Users } from "lucide-react";
import type { WikiPage } from "@/lib/data/types";
import {
  parseLoreBlock,
  parseRelationsBlock,
  parseStatblock,
  parseTimelineBlock,
} from "@/lib/markdown/rich-blocks";
import { slugify } from "@/lib/markdown/wikilinks";
import { WikilinkText } from "@/components/wiki/WikilinkText";

export function WikiStatblock({ raw, pages }: { raw: string; pages: WikiPage[] }) {
  const parsed = useMemo(() => parseStatblock(raw), [raw]);

  return (
    <div
      className="my-5 overflow-hidden rounded-xl border-2 border-amber-600/50 shadow-md not-prose"
      style={{ backgroundColor: "var(--bg-surface)" }}
    >
      <div
        className="border-b-2 border-amber-600/40 px-4 py-3"
        style={{ backgroundColor: "var(--bg-elevated)" }}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-amber-400">
            {parsed.name}
          </h3>
          <Swords className="h-4 w-4 shrink-0 text-amber-500" />
        </div>
        {parsed.subtitle && (
          <p className="text-xs italic text-[var(--text-secondary)]">
            <WikilinkText text={parsed.subtitle} pages={pages} />
          </p>
        )}
      </div>

      <div className="space-y-3 p-4 text-xs">
        {parsed.attributes.length > 0 && (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {parsed.attributes.map((attr) => (
              <div
                key={attr.label}
                className="rounded-lg border px-2 py-1.5 text-center"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div className="text-[10px] font-bold uppercase text-amber-400">
                  {attr.label}
                </div>
                <div className="mt-0.5 font-mono font-semibold text-[var(--text-primary)]">
                  {attr.value}
                </div>
              </div>
            ))}
          </div>
        )}

        {parsed.properties.length > 0 && (
          <div className="space-y-1 border-y border-amber-500/25 py-2.5">
            {parsed.properties.map((prop) => (
              <div key={prop.label} className="leading-relaxed">
                <strong className="text-amber-400">{prop.label}:</strong>{" "}
                <span className="text-[var(--text-primary)]">
                  <WikilinkText text={prop.value} pages={pages} />
                </span>
              </div>
            ))}
          </div>
        )}

        {parsed.sections.length > 0 && (
          <div className="space-y-2">
            {parsed.sections.map((sec, idx) => (
              <div key={idx} className="leading-relaxed text-[var(--text-secondary)]">
                {sec.title && (
                  <strong className="font-semibold italic text-[var(--text-primary)]">
                    {sec.title}.{" "}
                  </strong>
                )}
                <WikilinkText text={sec.body} pages={pages} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function WikiTimelineBlock({ raw, pages }: { raw: string; pages: WikiPage[] }) {
  const entries = useMemo(() => parseTimelineBlock(raw), [raw]);
  if (entries.length === 0) return null;

  return (
    <div
      className="my-5 rounded-xl border p-4 not-prose"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="relative space-y-4 border-l-2 border-amber-500/40 pl-5">
        {entries.map((item, idx) => (
          <div key={idx} className="relative">
            <span
              className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-amber-500"
              style={{ backgroundColor: "var(--bg-surface)" }}
            />
            {item.date && (
              <span className="mb-1 inline-block rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-400">
                {item.date}
              </span>
            )}
            <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
              <WikilinkText text={item.title} pages={pages} />
            </h4>
            {item.description && (
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                <WikilinkText text={item.description} pages={pages} />
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const RELATION_TONES: Record<
  string,
  { badge: string; label: string }
> = {
  aliado: {
    badge: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    label: "Aliado",
  },
  rival: {
    badge: "border-rose-500/40 bg-rose-500/15 text-rose-300",
    label: "Rival",
  },
  familia: {
    badge: "border-sky-500/40 bg-sky-500/15 text-sky-300",
    label: "Família",
  },
  mestre: {
    badge: "border-purple-500/40 bg-purple-500/15 text-purple-300",
    label: "Mestre / Mentor",
  },
  neutro: {
    badge: "border-slate-500/40 bg-slate-500/15 text-slate-300",
    label: "Vínculo",
  },
};

export function WikiRelationsBlock({ raw, pages }: { raw: string; pages: WikiPage[] }) {
  const entries = useMemo(() => parseRelationsBlock(raw), [raw]);
  const pagesLookup = useMemo(() => {
    const byTitle = new Map<string, WikiPage>();
    const bySlug = new Map<string, WikiPage>();
    for (const p of pages) {
      byTitle.set(p.title.toLowerCase(), p);
      bySlug.set(p.slug, p);
    }
    return { byTitle, bySlug };
  }, [pages]);

  if (entries.length === 0) return null;

  return (
    <div className="my-4 grid grid-cols-1 gap-3 sm:grid-cols-2 not-prose">
      {entries.map((rel, idx) => {
        const cleanTarget = rel.target.replace(/^\[\[|\]\]$/g, "").split("|")[0].trim();
        const linked =
          pagesLookup.byTitle.get(cleanTarget.toLowerCase()) ??
          pagesLookup.bySlug.get(slugify(cleanTarget)) ??
          null;
        const tone = RELATION_TONES[rel.tone] ?? RELATION_TONES.neutro;

        return (
          <div
            key={`${cleanTarget}-${idx}`}
            className="flex items-start gap-3 rounded-xl border p-3 transition hover:border-amber-500/40"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            {linked?.cover_image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={linked.cover_image_url}
                alt={cleanTarget}
                className="h-11 w-11 shrink-0 rounded-lg border object-cover"
                style={{ borderColor: "var(--border-subtle)" }}
              />
            ) : (
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border text-sm font-bold text-amber-400"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                {cleanTarget.slice(0, 2).toUpperCase() || (
                  <Users className="h-4 w-4" />
                )}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                {linked ? (
                  <Link
                    href={`/wiki/${linked.slug}`}
                    className="truncate text-sm font-bold text-amber-400 hover:underline"
                  >
                    {linked.title}
                  </Link>
                ) : (
                  <span className="truncate text-sm font-bold text-[var(--text-primary)]">
                    <WikilinkText text={rel.target} pages={pages} />
                  </span>
                )}
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${tone.badge}`}
                >
                  {rel.relation || tone.label}
                </span>
              </div>

              {rel.description && (
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  <WikilinkText text={rel.description} pages={pages} />
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function WikiLoreBlock({ raw, pages }: { raw: string; pages: WikiPage[] }) {
  const parsed = useMemo(() => parseLoreBlock(raw), [raw]);
  if (!parsed.text) return null;

  return (
    <figure
      className="my-5 rounded-xl border border-amber-500/35 p-4 shadow-sm not-prose"
      style={{
        background:
          "linear-gradient(135deg, color-mix(in srgb, var(--bg-elevated) 92%, #d97706 8%), var(--bg-surface))",
      }}
    >
      <div className="flex items-start gap-3">
        <Quote className="mt-0.5 h-5 w-5 shrink-0 text-amber-500/80" />
        <blockquote className="font-display text-sm italic leading-relaxed text-[var(--text-primary)] whitespace-pre-line">
          <WikilinkText text={parsed.text} pages={pages} />
        </blockquote>
      </div>
      {parsed.author && (
        <figcaption className="mt-2 flex items-center justify-end gap-1.5 text-xs font-medium text-amber-400/90">
          <Shield className="h-3 w-3" />
          <span>
            — <WikilinkText text={parsed.author} pages={pages} />
          </span>
        </figcaption>
      )}
    </figure>
  );
}
