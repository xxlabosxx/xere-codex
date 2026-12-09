"use client";

import React, { useMemo, useState } from "react";
import { Maximize2 } from "lucide-react";
import type { WikiPage } from "@/lib/data/types";
import { parseGalleryBlock } from "@/lib/markdown/rich-blocks";
import { WikilinkText } from "@/components/wiki/WikilinkText";
import { LightboxModal } from "@/components/wiki/LightboxModal";

interface WikiGalleryBlockProps {
  raw: string;
  pages: WikiPage[];
}

export function WikiGalleryBlock({ raw, pages }: WikiGalleryBlockProps) {
  const parsed = useMemo(() => parseGalleryBlock(raw), [raw]);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  if (parsed.items.length === 0) return null;

  const gridClass =
    parsed.columns === 2
      ? "grid-cols-1 sm:grid-cols-2"
      : parsed.columns === 3
      ? "grid-cols-1 sm:grid-cols-2 md:grid-cols-3"
      : parsed.columns === 4
      ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
      : "grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 md:grid-cols-4";

  return (
    <div className="my-4 not-prose">
      <div className={`grid gap-3 ${gridClass}`}>
        {parsed.items.map((item, idx) => (
          <figure
            key={`${item.url}-${idx}`}
            className="group flex flex-col overflow-hidden rounded-xl border transition hover:border-amber-500/45"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <button
              type="button"
              onClick={() => setLightboxIdx(idx)}
              className="relative flex w-full items-center justify-center overflow-hidden p-2"
              style={{
                height: `${parsed.height}px`,
                backgroundColor: "var(--bg-canvas)",
              }}
              title="Clique para ampliar"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.url}
                alt={item.caption || `Imagem ${idx + 1}`}
                className="max-h-full max-w-full rounded object-contain transition duration-200 group-hover:scale-[1.03]"
              />
              <span className="absolute right-2 top-2 rounded-md bg-black/60 p-1 text-white opacity-0 transition group-hover:opacity-100">
                <Maximize2 className="h-3 w-3" />
              </span>
            </button>

            {item.caption && (
              <figcaption
                className="border-t px-2.5 py-2 text-xs leading-snug text-[var(--text-secondary)]"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <WikilinkText text={item.caption} pages={pages} />
              </figcaption>
            )}
          </figure>
        ))}
      </div>

      <LightboxModal
        items={parsed.items}
        activeIndex={lightboxIdx}
        pages={pages}
        onClose={() => setLightboxIdx(null)}
        onChangeIndex={setLightboxIdx}
      />
    </div>
  );
}
