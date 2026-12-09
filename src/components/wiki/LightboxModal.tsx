"use client";

import React, { useEffect } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { WikiPage } from "@/lib/data/types";
import { WikilinkText } from "@/components/wiki/WikilinkText";

export interface LightboxImageItem {
  url: string;
  caption?: string;
}

interface LightboxModalProps {
  items: LightboxImageItem[];
  activeIndex: number | null;
  pages?: WikiPage[];
  onClose: () => void;
  onChangeIndex: (nextIndex: number) => void;
}

export function LightboxModal({
  items,
  activeIndex,
  pages = [],
  onClose,
  onChangeIndex,
}: LightboxModalProps) {
  const isOpen = activeIndex !== null && items[activeIndex] !== undefined;

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft" && items.length > 1) {
        onChangeIndex((activeIndex - 1 + items.length) % items.length);
      } else if (e.key === "ArrowRight" && items.length > 1) {
        onChangeIndex((activeIndex + 1) % items.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, isOpen, items.length, onChangeIndex, onClose]);

  if (!isOpen || activeIndex === null) return null;
  const current = items[activeIndex];

  return (
    <div
      className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-4xl flex-col items-center gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex w-full items-center justify-between text-xs text-slate-300">
          <span>
            {items.length > 1 ? `${activeIndex + 1} / ${items.length}` : ""}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 bg-black/50 p-1.5 text-white hover:bg-white/10"
            aria-label="Fechar zoom"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative flex w-full items-center justify-center">
          {items.length > 1 && (
            <button
              type="button"
              onClick={() =>
                onChangeIndex((activeIndex - 1 + items.length) % items.length)
              }
              className="absolute left-2 z-10 rounded-full border border-white/15 bg-black/60 p-2 text-white hover:bg-black/80"
              aria-label="Imagem anterior"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={current.url}
            alt={current.caption || "Imagem ampliada"}
            className="max-h-[75vh] max-w-full rounded-xl border border-white/15 bg-black/40 object-contain shadow-2xl"
          />

          {items.length > 1 && (
            <button
              type="button"
              onClick={() => onChangeIndex((activeIndex + 1) % items.length)}
              className="absolute right-2 z-10 rounded-full border border-white/15 bg-black/60 p-2 text-white hover:bg-black/80"
              aria-label="Próxima imagem"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          )}
        </div>

        {current.caption && (
          <div
            className="max-w-2xl rounded-lg border px-4 py-2 text-center text-xs leading-relaxed text-[var(--text-primary)]"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <WikilinkText text={current.caption} pages={pages} />
          </div>
        )}
      </div>
    </div>
  );
}
