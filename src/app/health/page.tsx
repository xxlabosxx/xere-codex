"use client";

import React from "react";
import { Activity } from "lucide-react";
import { WikiHealthPanel } from "@/components/admin/WikiHealthPanel";

export default function WikiHealthPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 lg:p-8">
      <div>
        <h1 className="font-display flex items-center gap-2 text-2xl font-bold">
          <Activity className="h-6 w-6 text-amber-500" />
          Saúde da Wiki
        </h1>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Acompanhe links quebrados, páginas órfãs, completude das fichas para o Codexdle, marcações no mapa e uso de mídia.
        </p>
      </div>

      <WikiHealthPanel />
    </div>
  );
}
