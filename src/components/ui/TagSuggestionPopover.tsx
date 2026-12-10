"use client";

import React from "react";
import { Hash } from "lucide-react";
import type { TagSuggestion } from "@/lib/tags/tag-autocomplete";

interface TagSuggestionPopoverProps {
  suggestions: TagSuggestion[];
  activeIndex: number;
  onSelect: (tag: string) => void;
  onHoverIndex?: (index: number) => void;
  title?: string;
  className?: string;
}

export function TagSuggestionPopover({
  suggestions,
  activeIndex,
  onSelect,
  onHoverIndex,
  title = "Tags existentes",
  className = "",
}: TagSuggestionPopoverProps) {
  if (suggestions.length === 0) return null;

  return (
    <div
      role="listbox"
      aria-label={title}
      onMouseDown={(e) => {
        // Mantém o foco no input ao clicar ou arrastar a barra de rolagem do popover
        e.preventDefault();
      }}
      className={`z-30 w-full min-w-[210px] max-w-xs overflow-hidden rounded-lg border shadow-xl backdrop-blur-md ${className}`}
      style={{
        backgroundColor: "var(--bg-elevated)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div
        className="flex items-center justify-between border-b px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        <span>{title}</span>
        <span className="font-normal normal-case opacity-80">sugestão</span>
      </div>

      <div className="max-h-[156px] overflow-y-auto p-1">
        {suggestions.map((item, idx) => {
          const isHighlighted = idx === activeIndex;
          return (
            <button
              key={item.tag}
              type="button"
              role="option"
              aria-selected={isHighlighted}
              onMouseDown={(e) => {
                // Evita perder foco do input antes de aplicar a sugestão
                e.preventDefault();
                onSelect(item.tag);
              }}
              onMouseEnter={() => onHoverIndex?.(idx)}
              className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-xs transition ${
                isHighlighted
                  ? "bg-[var(--accent-soft)] text-amber-400"
                  : "text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <Hash className="h-3 w-3 shrink-0 text-amber-500/80" />
                <span className="truncate font-medium">{item.tag}</span>
              </span>
              <span
                className="shrink-0 rounded px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]"
                style={{ backgroundColor: "var(--bg-canvas)" }}
              >
                {item.count}
              </span>
            </button>
          );
        })}
      </div>

      <div
        className="border-t px-2.5 py-1 text-[10px] text-[var(--text-muted)]"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        ↑↓ escolher · Enter/Tab aplicar · Esc fechar
      </div>
    </div>
  );
}
