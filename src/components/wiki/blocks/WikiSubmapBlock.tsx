"use client";

import React, { useMemo, useState } from "react";
import { MapPin, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import type { WikiPage } from "@/lib/data/types";
import { parseSubmapBlock } from "@/lib/markdown/rich-blocks";
import { useWiki } from "@/components/providers/WikiProvider";
import { WikilinkText } from "@/components/wiki/WikilinkText";

interface WikiSubmapBlockProps {
  raw: string;
  pages: WikiPage[];
}

export function WikiSubmapBlock({ raw, pages }: WikiSubmapBlockProps) {
  const { maps } = useWiki();
  const parsed = useMemo(() => parseSubmapBlock(raw), [raw]);
  const [zoom, setZoom] = useState(1);
  const [selectedPinIdx, setSelectedPinIdx] = useState<number | null>(null);

  const imageUrl = useMemo(() => {
    if (!parsed.source || parsed.source.toLowerCase() === "primary") {
      const primary = maps.find((m) => m.is_primary) ?? maps[0];
      return primary?.image_url ?? "";
    }
    return parsed.source;
  }, [maps, parsed.source]);

  if (!imageUrl) {
    return (
      <div
        className="my-4 rounded-xl border p-4 text-xs text-[var(--text-muted)]"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        Sub-mapa sem imagem definida (use <code>fonte: primary</code> ou cole uma URL de imagem).
      </div>
    );
  }

  const selectedPin =
    selectedPinIdx !== null ? parsed.pins[selectedPinIdx] ?? null : null;

  return (
    <div
      className="my-5 overflow-hidden rounded-xl border not-prose"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2"
        style={{
          backgroundColor: "var(--bg-elevated)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex items-center gap-2 text-xs font-semibold">
          <MapPin className="h-3.5 w-3.5 text-amber-500" />
          <span>{parsed.title}</span>
          {parsed.pins.length > 0 && (
            <span className="text-[11px] font-normal text-[var(--text-muted)]">
              ({parsed.pins.length} marcadores)
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
            className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            title="Reduzir zoom"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[40px] text-center font-mono text-[11px] text-[var(--text-muted)]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
            className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            title="Aproximar zoom"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setSelectedPinIdx(null);
            }}
            className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            title="Resetar visualização"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="max-h-[420px] overflow-auto bg-black/30">
        <div
          className="relative mx-auto origin-top-left transition-transform duration-150"
          style={{
            width: `${zoom * 100}%`,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={parsed.title}
            className="block h-auto w-full select-none"
          />

          {parsed.pins.map((pin, idx) => {
            const isSelected = selectedPinIdx === idx;
            return (
              <button
                key={`${pin.label}-${idx}`}
                type="button"
                onClick={() => setSelectedPinIdx(isSelected ? null : idx)}
                style={{
                  left: `${pin.x}%`,
                  top: `${pin.y}%`,
                  backgroundColor: pin.color,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-lg transition hover:scale-125 ${
                  isSelected ? "h-5 w-5 ring-2 ring-amber-400" : "h-4 w-4"
                }`}
                title={pin.label}
                aria-label={pin.label}
              />
            );
          })}
        </div>
      </div>

      {selectedPin && (
        <div
          className="border-t px-4 py-2.5 text-xs"
          style={{
            backgroundColor: "var(--bg-elevated)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="font-bold text-amber-400">{selectedPin.label}</div>
          {selectedPin.note && (
            <div className="mt-0.5 text-[var(--text-secondary)]">
              <WikilinkText text={selectedPin.note} pages={pages} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
