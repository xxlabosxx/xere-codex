"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D, { type ForceGraphMethods } from "react-force-graph-2d";
import type { PageCategory } from "@/lib/data/types";

export interface GraphNodeItem {
  id: string;
  slug: string;
  title: string;
  category: PageCategory;
  color: string;
  degree: number;
}

export interface GraphLinkItem {
  source: string;
  target: string;
}

interface KnowledgeGraphCanvasProps {
  nodes: GraphNodeItem[];
  links: GraphLinkItem[];
  selectedNodeId: string | null;
  fitTrigger?: number;
  zoomInTrigger?: number;
  zoomOutTrigger?: number;
  onSelectNode: (node: GraphNodeItem) => void;
}

export function KnowledgeGraphCanvas({
  nodes,
  links,
  selectedNodeId,
  fitTrigger = 0,
  zoomInTrigger = 0,
  zoomOutTrigger = 0,
  onSelectNode,
}: KnowledgeGraphCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const fgRef = useRef<ForceGraphMethods | undefined>(undefined);
  const hasAutoFittedRef = useRef(false);

  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setDimensions({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const graphData = useMemo(
    () => ({
      nodes: nodes.map((n) => ({ ...n })),
      links: links.map((l) => ({ ...l })),
    }),
    [nodes, links]
  );

  // Vizinhos conectados ao nó em hover ou selecionado
  const adjacency = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const l of links) {
      if (!map.has(l.source)) map.set(l.source, new Set());
      if (!map.has(l.target)) map.set(l.target, new Set());
      map.get(l.source)!.add(l.target);
      map.get(l.target)!.add(l.source);
    }
    return map;
  }, [links]);

  const focusNodeId = hoveredNodeId ?? selectedNodeId;
  const focusNeighbors = useMemo(
    () => (focusNodeId ? adjacency.get(focusNodeId) ?? new Set<string>() : null),
    [adjacency, focusNodeId]
  );

  // Configura forças D3 mais espaçadas para evitar sobreposição de nós e letras
  useEffect(() => {
    const fg = fgRef.current;
    if (!fg) return;

    const chargeForce = fg.d3Force("charge") as
      | { strength?: (val: number) => void }
      | undefined;
    chargeForce?.strength?.(-450);

    const linkForce = fg.d3Force("link") as
      | { distance?: (val: number) => void }
      | undefined;
    linkForce?.distance?.(135);

    hasAutoFittedRef.current = false;
    fg.d3ReheatSimulation();
  }, [graphData]);

  useEffect(() => {
    if (fitTrigger > 0 && fgRef.current) {
      fgRef.current.zoomToFit(450, 75);
    }
  }, [fitTrigger]);

  useEffect(() => {
    if (zoomInTrigger > 0 && fgRef.current) {
      const current = fgRef.current.zoom();
      fgRef.current.zoom(current * 1.35, 250);
    }
  }, [zoomInTrigger]);

  useEffect(() => {
    if (zoomOutTrigger > 0 && fgRef.current) {
      const current = fgRef.current.zoom();
      fgRef.current.zoom(current * 0.75, 250);
    }
  }, [zoomOutTrigger]);

  return (
    <div ref={wrapperRef} className="h-full w-full">
      <ForceGraph2D
        ref={fgRef}
        width={dimensions.width}
        height={dimensions.height}
        graphData={graphData}
        backgroundColor="#0c0e13"
        cooldownTicks={120}
        onEngineStop={() => {
          if (!hasAutoFittedRef.current && fgRef.current) {
            hasAutoFittedRef.current = true;
            fgRef.current.zoomToFit(450, 75);
          }
        }}
        linkColor={(link) => {
          if (!focusNodeId) return "rgba(148, 163, 184, 0.28)";
          const src =
            typeof link.source === "object"
              ? (link.source as { id: string }).id
              : String(link.source);
          const tgt =
            typeof link.target === "object"
              ? (link.target as { id: string }).id
              : String(link.target);
          return src === focusNodeId || tgt === focusNodeId
            ? "rgba(245, 158, 11, 0.78)"
            : "rgba(148, 163, 184, 0.08)";
        }}
        linkWidth={(link) => {
          if (!focusNodeId) return 1;
          const src =
            typeof link.source === "object"
              ? (link.source as { id: string }).id
              : String(link.source);
          const tgt =
            typeof link.target === "object"
              ? (link.target as { id: string }).id
              : String(link.target);
          return src === focusNodeId || tgt === focusNodeId ? 2 : 0.75;
        }}
        linkDirectionalArrowLength={4}
        linkDirectionalArrowRelPos={1}
        nodeRelSize={6}
        onNodeHover={(node) => {
          const gNode = node as unknown as GraphNodeItem | null;
          setHoveredNodeId(gNode ? gNode.id : null);
        }}
        onNodeClick={(node) => {
          onSelectNode(node as unknown as GraphNodeItem);
        }}
        nodePointerAreaPaint={(node, color, ctx) => {
          const gNode = node as unknown as GraphNodeItem & { x?: number; y?: number };
          const x = gNode.x ?? 0;
          const y = gNode.y ?? 0;
          const radius = Math.min(13, 5 + Math.sqrt(gNode.degree || 0) * 1.8) + 4;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, 2 * Math.PI, false);
          ctx.fill();
        }}
        nodeCanvasObject={(node, ctx, globalScale) => {
          const gNode = node as unknown as GraphNodeItem & { x?: number; y?: number };
          const x = gNode.x ?? 0;
          const y = gNode.y ?? 0;
          const radius = Math.min(13, 5 + Math.sqrt(gNode.degree || 0) * 1.8);
          const isSelected = gNode.id === selectedNodeId;
          const isHovered = gNode.id === hoveredNodeId;
          const isHighlighted =
            !focusNodeId ||
            gNode.id === focusNodeId ||
            Boolean(focusNeighbors?.has(gNode.id));

          ctx.save();
          ctx.globalAlpha = isHighlighted ? 1 : 0.2;

          // Círculo do nó
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, 2 * Math.PI, false);
          ctx.fillStyle = gNode.color;
          ctx.fill();

          if (isSelected || isHovered) {
            ctx.lineWidth = 2.2 / globalScale;
            ctx.strokeStyle = "#ffffff";
            ctx.stroke();
          }

          // Rótulo com tamanho constante em pixels de tela e pílula escura legível
          if (globalScale >= 0.45 || isSelected || isHovered) {
            const fontSize = 12 / globalScale;
            ctx.font = `500 ${fontSize}px sans-serif`;
            const rawTitle = gNode.title;
            const label =
              isSelected || isHovered || rawTitle.length <= 28
                ? rawTitle
                : `${rawTitle.slice(0, 26)}…`;

            const textWidth = ctx.measureText(label).width;
            const padX = 6 / globalScale;
            const padY = 3 / globalScale;
            const boxWidth = textWidth + padX * 2;
            const boxHeight = fontSize + padY * 2;
            const labelY = y + radius + 5 / globalScale;

            ctx.fillStyle = "rgba(12, 14, 19, 0.86)";
            ctx.beginPath();
            const r = 4 / globalScale;
            const bx = x - boxWidth / 2;
            const by = labelY;
            if (typeof ctx.roundRect === "function") {
              ctx.roundRect(bx, by, boxWidth, boxHeight, r);
            } else {
              ctx.rect(bx, by, boxWidth, boxHeight);
            }
            ctx.fill();

            ctx.textAlign = "center";
            ctx.textBaseline = "top";
            ctx.fillStyle = isSelected || isHovered ? "#fbbf24" : "#f1f5f9";
            ctx.fillText(label, x, labelY + padY);
          }

          ctx.restore();
        }}
      />
    </div>
  );
}
