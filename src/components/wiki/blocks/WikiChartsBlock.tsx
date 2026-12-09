"use client";

import React, { useMemo } from "react";
import type { WikiPage } from "@/lib/data/types";
import {
  parseChartBlock,
  parseMetersBlock,
  parseRadarBlock,
  parseTreeBlock,
} from "@/lib/markdown/rich-blocks";
import { WikilinkText } from "@/components/wiki/WikilinkText";

const CHART_PALETTE = [
  "#f59e0b",
  "#38bdf8",
  "#a855f7",
  "#10b981",
  "#f43f5e",
  "#14b8a6",
  "#eab308",
  "#6366f1",
];

export function WikiRadarBlock({ raw }: { raw: string }) {
  const parsed = useMemo(() => parseRadarBlock(raw), [raw]);
  if (parsed.entries.length < 3) {
    return (
      <div
        className="my-4 rounded-xl border p-4 text-xs text-[var(--text-muted)]"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        Gráfico Radar precisa de pelo menos 3 atributos (ex.: <code>Força: 80</code>).
      </div>
    );
  }

  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 92;
  const count = parsed.entries.length;
  const rings = [0.25, 0.5, 0.75, 1];

  const pointFor = (idx: number, ratio: number) => {
    const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * radius * ratio,
      y: cy + Math.sin(angle) * radius * ratio,
    };
  };

  const dataPoints = parsed.entries.map((entry, idx) => {
    const ratio = Math.max(0.05, Math.min(1, entry.value / parsed.max));
    return pointFor(idx, ratio);
  });

  const polygonPoints = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <div
      className="my-4 rounded-xl border p-4 not-prose"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      {parsed.title && (
        <div className="font-display mb-2 text-center text-sm font-bold">
          {parsed.title}
        </div>
      )}

      <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="h-60 w-60 shrink-0 overflow-visible"
          role="img"
          aria-label={parsed.title || "Gráfico de Radar"}
        >
          {rings.map((r) => {
            const ringPts = Array.from({ length: count }, (_, i) => pointFor(i, r))
              .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
              .join(" ");
            return (
              <polygon
                key={r}
                points={ringPts}
                fill="none"
                stroke="var(--border-subtle)"
                strokeWidth="1"
              />
            );
          })}

          {parsed.entries.map((entry, idx) => {
            const outer = pointFor(idx, 1);
            const labelPos = pointFor(idx, 1.24);
            return (
              <g key={entry.label}>
                <line
                  x1={cx}
                  y1={cy}
                  x2={outer.x}
                  y2={outer.y}
                  stroke="var(--border-subtle)"
                  strokeWidth="1"
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="var(--text-secondary)"
                  fontSize="10"
                  fontWeight="600"
                >
                  {entry.label}
                </text>
              </g>
            );
          })}

          <polygon
            points={polygonPoints}
            fill={parsed.color}
            fillOpacity={0.25}
            stroke={parsed.color}
            strokeWidth="2"
          />

          {dataPoints.map((pt, idx) => (
            <circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r="3.5"
              fill={parsed.color}
              stroke="var(--bg-surface)"
              strokeWidth="1.5"
            />
          ))}
        </svg>

        <div className="grid w-full max-w-xs grid-cols-2 gap-2 text-xs sm:grid-cols-1">
          {parsed.entries.map((entry) => (
            <div
              key={entry.label}
              className="flex items-center justify-between rounded-lg border px-2.5 py-1.5"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <span className="truncate text-[var(--text-secondary)]">
                {entry.label}
              </span>
              <span className="ml-2 font-mono font-semibold text-amber-400">
                {entry.value}/{parsed.max}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function WikiChartBlock({ raw }: { raw: string }) {
  const parsed = useMemo(() => parseChartBlock(raw), [raw]);
  if (parsed.entries.length === 0) return null;

  const maxVal = Math.max(1, ...parsed.entries.map((e) => e.value));
  const totalVal = parsed.entries.reduce((sum, e) => sum + Math.max(0, e.value), 0) || 1;

  return (
    <div
      className="my-4 rounded-xl border p-4 not-prose"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      {parsed.title && (
        <div className="font-display mb-3 text-sm font-bold">{parsed.title}</div>
      )}

      {parsed.kind === "barras" && (
        <div className="space-y-2.5">
          {parsed.entries.map((entry, idx) => {
            const pct = Math.max(0, (entry.value / maxVal) * 100);
            const barColor =
              entry.color ?? CHART_PALETTE[idx % CHART_PALETTE.length];
            return (
              <div key={entry.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-primary)]">
                    {entry.label}
                  </span>
                  <span className="font-mono text-[var(--text-secondary)]">
                    {entry.value}
                    {parsed.unit ? ` ${parsed.unit}` : ""}
                  </span>
                </div>
                <div
                  className="h-2.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: "var(--bg-canvas)" }}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, backgroundColor: barColor }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {parsed.kind === "pizza" && (
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <svg viewBox="0 0 180 180" className="h-44 w-44 shrink-0">
            {(() => {
              let offset = 0;
              const r = 64;
              const circ = 2 * Math.PI * r;
              return parsed.entries.map((entry, idx) => {
                const frac = Math.max(0, entry.value) / totalVal;
                const dash = frac * circ;
                const sliceColor =
                  entry.color ?? CHART_PALETTE[idx % CHART_PALETTE.length];
                const el = (
                  <circle
                    key={entry.label}
                    cx="90"
                    cy="90"
                    r={r}
                    fill="transparent"
                    stroke={sliceColor}
                    strokeWidth="26"
                    strokeDasharray={`${dash} ${circ - dash}`}
                    strokeDashoffset={-offset}
                    transform="rotate(-90 90 90)"
                  />
                );
                offset += dash;
                return el;
              });
            })()}
            <text
              x="90"
              y="90"
              textAnchor="middle"
              dominantBaseline="middle"
              fill="var(--text-primary)"
              fontSize="13"
              fontWeight="700"
            >
              {totalVal}
              {parsed.unit ? ` ${parsed.unit}` : ""}
            </text>
          </svg>

          <div className="grid w-full flex-1 gap-1.5 text-xs">
            {parsed.entries.map((entry, idx) => {
              const pct = ((Math.max(0, entry.value) / totalVal) * 100).toFixed(1);
              const sliceColor =
                entry.color ?? CHART_PALETTE[idx % CHART_PALETTE.length];
              return (
                <div
                  key={entry.label}
                  className="flex items-center justify-between rounded-lg border px-2.5 py-1.5"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: sliceColor }}
                    />
                    <span className="text-[var(--text-primary)]">{entry.label}</span>
                  </span>
                  <span className="font-mono text-[var(--text-secondary)]">
                    {entry.value}
                    {parsed.unit ? ` ${parsed.unit}` : ""} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {parsed.kind === "linha" && (
        <div className="overflow-x-auto">
          {(() => {
            const w = Math.max(320, parsed.entries.length * 76);
            const h = 160;
            const padX = 28;
            const padY = 22;
            const usableW = w - padX * 2;
            const usableH = h - padY * 2;
            const pts = parsed.entries.map((entry, idx) => {
              const x =
                parsed.entries.length === 1
                  ? w / 2
                  : padX + (idx / (parsed.entries.length - 1)) * usableW;
              const y = padY + usableH - (entry.value / maxVal) * usableH;
              return { x, y, ...entry };
            });
            const poly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
            const area =
              pts.length > 0
                ? `${pts[0].x.toFixed(1)},${(h - padY).toFixed(1)} ${poly} ${pts[
                    pts.length - 1
                  ].x.toFixed(1)},${(h - padY).toFixed(1)}`
                : "";

            return (
              <svg viewBox={`0 0 ${w} ${h + 24}`} className="w-full min-w-[280px]">
                <line
                  x1={padX}
                  y1={h - padY}
                  x2={w - padX}
                  y2={h - padY}
                  stroke="var(--border-subtle)"
                />
                {area && <polygon points={area} fill="#f59e0b" fillOpacity={0.14} />}
                <polyline
                  points={poly}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="2.5"
                />
                {pts.map((p) => (
                  <g key={p.label}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r="4"
                      fill="#f59e0b"
                      stroke="var(--bg-surface)"
                      strokeWidth="1.5"
                    />
                    <text
                      x={p.x}
                      y={p.y - 9}
                      textAnchor="middle"
                      fill="var(--text-primary)"
                      fontSize="10"
                      fontWeight="600"
                    >
                      {p.value}
                      {parsed.unit ? parsed.unit : ""}
                    </text>
                    <text
                      x={p.x}
                      y={h + 4}
                      textAnchor="middle"
                      fill="var(--text-muted)"
                      fontSize="10"
                    >
                      {p.label}
                    </text>
                  </g>
                ))}
              </svg>
            );
          })()}
        </div>
      )}
    </div>
  );
}

export function WikiMetersBlock({ raw }: { raw: string }) {
  const entries = useMemo(() => parseMetersBlock(raw), [raw]);
  if (entries.length === 0) return null;

  return (
    <div
      className="my-4 space-y-2.5 rounded-xl border p-4 not-prose"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      {entries.map((m) => {
        const pct = Math.min(100, Math.round((m.value / m.max) * 100));
        return (
          <div key={m.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--text-primary)]">
                {m.label}
              </span>
              <span className="font-mono text-[var(--text-secondary)]">
                {m.value} / {m.max} ({pct}%)
              </span>
            </div>
            <div
              className="h-2.5 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: "var(--bg-canvas)" }}
            >
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${pct}%`, backgroundColor: m.color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function WikiTreeBlock({ raw, pages }: { raw: string; pages: WikiPage[] }) {
  const edges = useMemo(() => parseTreeBlock(raw), [raw]);
  if (edges.length === 0) return null;

  return (
    <div
      className="my-4 rounded-xl border p-4 not-prose"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        Árvore / Diagrama de Relações
      </div>
      <div className="space-y-2">
        {edges.map((edge, idx) => (
          <div
            key={`${edge.parent}-${edge.child}-${idx}`}
            className="flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 font-medium text-[var(--text-primary)]">
              <WikilinkText text={edge.parent} pages={pages} />
            </span>
            <span className="text-amber-400">
              {edge.note ? `— ${edge.note} →` : "→"}
            </span>
            <span className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-1 font-medium text-[var(--text-primary)]">
              <WikilinkText text={edge.child} pages={pages} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
