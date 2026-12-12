"use client";

import React, { useState } from "react";
import { Compass, Gamepad2, MapPin, Sword, Users } from "lucide-react";
import { CodexdleGame } from "@/components/games/CodexdleGame";
import type { CodexdleModeId } from "@/lib/games/codexdle";

const MODE_TABS: Array<{
  id: CodexdleModeId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "character", label: "Personagem", icon: Users },
  { id: "item", label: "Item", icon: Sword },
  { id: "location", label: "Local", icon: MapPin },
  { id: "general", label: "Geral", icon: Compass },
];

export default function GamesPage() {
  const [activeMode, setActiveMode] = useState<CodexdleModeId>("character");

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Cabeçalho do Hub de Minigames */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold text-amber-400">
            <Gamepad2 className="h-3.5 w-3.5" />
            Minigames Diários
          </div>
          <h1 className="font-display mt-2 text-2xl font-bold sm:text-3xl">
            Jogos do Codex
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Adivinhe o desafio do dia por categoria comparando atributos do universo. Renova todo dia à 00h (Brasília).
          </p>
        </div>

        {/* Seletor de minigames por categoria */}
        <div
          className="flex flex-wrap items-center gap-1.5 rounded-xl border p-1.5"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          {MODE_TABS.map(({ id, label, icon: Icon }) => {
            const active = activeMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveMode(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-amber-600 text-white shadow-sm"
                    : "text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <CodexdleGame modeId={activeMode} />
    </div>
  );
}
