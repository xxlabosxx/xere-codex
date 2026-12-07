"use client";

import React, { useMemo, useRef } from "react";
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
  onSelectNode: (node: GraphNodeItem) => void;
}

export function KnowledgeGraphCanvas({
  nodes,
  links,
  selectedNodeId,
  onSelectNode,
}: KnowledgeGraphCanvasProps) {
  const fgRef = useRef<ForceGraphMethods | undefined>(undefined);

  const graphData = useMemo(
    () => ({
      nodes: nodes.map((n) => ({ ...n })),
      links: links.map((l) => ({ ...l })),
    }),
    [nodes, links]
  );

  return (
    <ForceGraph2D
      ref={fgRef}
      graphData={graphData}
      backgroundColor="#0c0e13"
      linkColor={() => "rgba(148, 163, 184, 0.25)"}
      linkDirectionalArrowLength={4}
      linkDirectionalArrowRelPos={1}
      nodeRelSize={5}
      onNodeClick={(node) => {
        onSelectNode(node as unknown as GraphNodeItem);
      }}
      nodeCanvasObject={(node, ctx, globalScale) => {
        const gNode = node as unknown as GraphNodeItem & { x?: number; y?: number };
        const x = gNode.x ?? 0;
        const y = gNode.y ?? 0;
        const radius = Math.min(12, 4 + Math.sqrt(gNode.degree || 0) * 1.8);
        const isSelected = gNode.id === selectedNodeId;

        ctx.beginPath();
        ctx.arc(x, y, radius, 0, 2 * Math.PI, false);
        ctx.fillStyle = gNode.color;
        ctx.fill();

        if (isSelected) {
          ctx.lineWidth = 2 / globalScale;
          ctx.strokeStyle = "#ffffff";
          ctx.stroke();
        }

        if (globalScale >= 0.7 || isSelected) {
          const fontSize = Math.max(9, 12 / globalScale);
          ctx.font = `${fontSize}px sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "top";
          ctx.fillStyle = "#e2e8f0";
          ctx.fillText(gNode.title, x, y + radius + 3);
        }
      }}
    />
  );
}
