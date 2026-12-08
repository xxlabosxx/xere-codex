"use client";

import React from "react";
import Link from "next/link";
import { MapPin, ShieldAlert } from "lucide-react";
import { PAGE_CATEGORIES } from "@/lib/data/infobox-templates";
import type { MapPin as MapPinType, WikiPage } from "@/lib/data/types";
import { WikilinkText } from "@/components/wiki/WikilinkText";

interface InfoboxCardProps {
  page: WikiPage;
  pages?: WikiPage[];
  linkedPin?: MapPinType | null;
}

export function InfoboxCard({ page, pages = [], linkedPin }: InfoboxCardProps) {
  const meta = PAGE_CATEGORIES[page.category];
  const entries = meta.fields
    .map((f) => ({
      label: f.label,
      value: page.infobox_data?.[f.key],
    }))
    .filter((item): item is { label: string; value: string } =>
      Boolean(typeof item.value === "string" && item.value.trim())
    );

  const customFields = Array.isArray(page.infobox_data?.custom_fields)
    ? page.infobox_data.custom_fields.filter((c) => c.label.trim() && c.value.trim())
    : [];

  return (
    <aside
      className="overflow-hidden rounded-xl border shadow-sm"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div
        className="flex items-center justify-between gap-2 border-b px-4 py-2.5"
        style={{
          backgroundColor: "var(--bg-elevated)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <span className="font-display truncate text-sm font-bold">{page.title}</span>
        <span
          className={`shrink-0 rounded border px-2 py-0.5 text-[10px] font-semibold uppercase ${meta.badgeClass}`}
        >
          {meta.label}
        </span>
      </div>

      {page.cover_image_url && (
        <div className="border-b bg-black/20" style={{ borderColor: "var(--border-subtle)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={page.cover_image_url}
            alt={page.title}
            className="max-h-56 w-full object-cover"
          />
        </div>
      )}

      {page.is_spoiler && (
        <div className="flex items-center gap-2 border-b bg-rose-500/10 px-4 py-2 text-xs text-rose-400" style={{ borderColor: "var(--border-subtle)" }}>
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          <span>Conteúdo Spoiler Restrito</span>
        </div>
      )}

      <div className="divide-y text-xs" style={{ borderColor: "var(--border-subtle)" }}>
        {entries.length === 0 && customFields.length === 0 ? (
          <div className="px-4 py-3 text-[var(--text-muted)]">
            Sem ficha técnica preenchida.
          </div>
        ) : (
          <>
            {entries.map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-5 gap-2 px-4 py-2"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <span className="col-span-2 font-semibold text-[var(--text-muted)]">
                  {row.label}
                </span>
                <span className="col-span-3 text-[var(--text-primary)]">
                  <WikilinkText text={row.value} pages={pages} />
                </span>
              </div>
            ))}
            {customFields.map((row, idx) => (
              <div
                key={`${row.label}-${idx}`}
                className="grid grid-cols-5 gap-2 px-4 py-2"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <span className="col-span-2 font-semibold text-[var(--text-muted)]">
                  {row.label}
                </span>
                <span className="col-span-3 text-[var(--text-primary)]">
                  <WikilinkText text={row.value} pages={pages} />
                </span>
              </div>
            ))}
          </>
        )}
      </div>

      {linkedPin ? (
        <div
          className="border-t p-3"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <Link
            href={`/map?pin=${linkedPin.id}`}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-400 transition hover:bg-amber-500/25"
          >
            <MapPin className="h-3.5 w-3.5" />
            Ver &ldquo;{linkedPin.label}&rdquo; no Mapa
          </Link>
        </div>
      ) : (
        page.category === "location" && (
          <div
            className="border-t p-3"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <Link
              href={`/map?createForPage=${page.id}`}
              className="flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-amber-400"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <MapPin className="h-3.5 w-3.5 text-amber-500" />
              Marcar este local no Mapa
            </Link>
          </div>
        )
      )}
    </aside>
  );
}
