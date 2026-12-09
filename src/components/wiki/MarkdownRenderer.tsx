"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { WikiPage } from "@/lib/data/types";
import { getCategoryBadgeStyle } from "@/lib/data/infobox-templates";
import { useWiki } from "@/components/providers/WikiProvider";
import { slugify } from "@/lib/markdown/wikilinks";
import { parseImageMeta } from "@/lib/markdown/rich-blocks";
import {
  AlertTriangle,
  Info,
  Lightbulb,
  Maximize2,
  Sparkles,
} from "lucide-react";
import { LightboxModal } from "@/components/wiki/LightboxModal";
import { WikiGalleryBlock } from "@/components/wiki/blocks/WikiGalleryBlock";
import {
  WikiChartBlock,
  WikiMetersBlock,
  WikiRadarBlock,
  WikiTreeBlock,
} from "@/components/wiki/blocks/WikiChartsBlock";
import {
  WikiLoreBlock,
  WikiRelationsBlock,
  WikiStatblock,
  WikiTimelineBlock,
} from "@/components/wiki/blocks/WikiRpgBlocks";
import {
  WikiColumnsBlock,
  WikiSpoilerBlock,
  WikiTabsBlock,
} from "@/components/wiki/blocks/WikiLayoutBlocks";
import { WikiSubmapBlock } from "@/components/wiki/blocks/WikiSubmapBlock";
import { InteractiveWikiTable } from "@/components/wiki/blocks/InteractiveWikiTable";

interface MarkdownRendererProps {
  content: string;
  pages: WikiPage[];
}

const BADGE_TONES: Record<string, string> = {
  amber: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  rose: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  red: "border-red-500/40 bg-red-500/15 text-red-300",
  emerald: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  sky: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  purple: "border-purple-500/40 bg-purple-500/15 text-purple-300",
  slate: "border-slate-500/40 bg-slate-500/15 text-slate-300",
};

const BAR_COLORS: Record<string, string> = {
  amber: "#f59e0b",
  rose: "#f43f5e",
  red: "#ef4444",
  emerald: "#10b981",
  sky: "#38bdf8",
  purple: "#a855f7",
  slate: "#94a3b8",
};

function safeUrlTransform(url: string): string {
  const trimmed = url.trim();
  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("mailto:") ||
    trimmed.startsWith("tel:") ||
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("wiki://") ||
    trimmed.startsWith("wiki-kbd://") ||
    trimmed.startsWith("wiki-badge://") ||
    trimmed.startsWith("wiki-bar://") ||
    trimmed.startsWith("wiki-spoiler://")
  ) {
    return trimmed;
  }
  return "";
}

function preprocessObsidianMarkdown(raw: string): string {
  // Preserva blocos cercados (3 ou 4 crases) e código inline
  const segments = raw.split(/(`{3,4}[\s\S]*?\1|`[^`\n]+`)/g);
  return segments
    .map((segment) => {
      if (segment.startsWith("`")) {
        return segment;
      }

      return segment
        .replace(/\[\[([^[\]\n]+)\]\]/g, (_m, inner: string) => {
          const [rawTarget, rawAlias] = inner.split("|");
          const cleanTarget = rawTarget.split("#")[0].trim();
          const leafTitle = cleanTarget.includes("/")
            ? cleanTarget.split("/").pop()!.trim()
            : cleanTarget;
          const label = (rawAlias ?? leafTitle).trim();
          return `[${label}](wiki://${encodeURIComponent(leafTitle)})`;
        })
        .replace(/\[kbd:([^\]\n]+)\]/g, (_m, inner: string) => {
          const text = inner.trim();
          return `[${text}](wiki-kbd://${encodeURIComponent(text)})`;
        })
        .replace(/\[badge:([^\]\n]+)\]/g, (_m, inner: string) => {
          const clean = inner.trim();
          const [label] = clean.split("|").map((s) => s.trim());
          return `[${label || clean}](wiki-badge://${encodeURIComponent(clean)})`;
        })
        .replace(/\[bar:([^\]\n]+)\]/g, (_m, inner: string) => {
          const clean = inner.trim();
          const [val] = clean.split("|").map((s) => s.trim());
          return `[${val || clean}](wiki-bar://${encodeURIComponent(clean)})`;
        })
        .replace(/\|\|([^|\n]+)\|\|/g, (_m, inner: string) => {
          return `[${inner}](wiki-spoiler://${encodeURIComponent(inner)})`;
        });
    })
    .join("");
}

function InlineSpoilerSpan({ text }: { text: string }) {
  const [revealed, setRevealed] = useState(false);
  return (
    <button
      type="button"
      onClick={() => setRevealed((v) => !v)}
      title={revealed ? "Clique para ocultar" : "Clique para revelar spoiler"}
      className={`inline rounded px-1.5 py-0.5 text-xs transition ${
        revealed
          ? "bg-rose-500/15 text-rose-200"
          : "bg-slate-700/80 text-transparent select-none hover:bg-slate-600/80"
      }`}
    >
      {text}
    </button>
  );
}

function WikiInternalLink({
  targetTitle,
  children,
  pagesByLookup,
}: {
  targetTitle: string;
  children: React.ReactNode;
  pagesByLookup: Map<string, WikiPage>;
}) {
  const { getCategory } = useWiki();
  const [hovered, setHovered] = useState(false);
  const targetPage =
    pagesByLookup.get(targetTitle.toLowerCase()) ??
    pagesByLookup.get(slugify(targetTitle));

  if (!targetPage) {
    return (
      <Link
        href={`/wiki/new?title=${encodeURIComponent(targetTitle)}`}
        className="border-b border-dashed border-rose-400/70 text-rose-400 transition hover:text-rose-300"
        title={`Criar página "${targetTitle}"`}
      >
        {children}
      </Link>
    );
  }

  const cat = getCategory(targetPage.category);

  return (
    <span
      className="relative inline-block"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <Link
        href={`/wiki/${targetPage.slug}`}
        className="font-medium text-amber-400 underline decoration-amber-500/40 underline-offset-2 transition hover:text-amber-300"
      >
        {children}
      </Link>

      {hovered && (
        <span
          className="pointer-events-none absolute bottom-full left-0 z-40 mb-2 block w-72 rounded-xl border p-3 text-left shadow-2xl"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <span className="flex items-center justify-between gap-2">
            <span className="font-display text-sm font-bold text-[var(--text-primary)]">
              {targetPage.title}
            </span>
            <span
              className="rounded border px-1.5 py-0.5 text-[10px] font-semibold"
              style={getCategoryBadgeStyle(cat.color)}
            >
              {cat.label}
            </span>
          </span>
          {targetPage.summary && (
            <span className="mt-1.5 line-clamp-3 block text-xs leading-relaxed text-[var(--text-secondary)]">
              {targetPage.summary}
            </span>
          )}
        </span>
      )}
    </span>
  );
}

function CalloutBlockquote({ children }: { children: React.ReactNode }) {
  const extractText = (node: React.ReactNode): string => {
    if (typeof node === "string") return node;
    if (Array.isArray(node)) return node.map(extractText).join("");
    if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
      return extractText(node.props.children);
    }
    return "";
  };

  const fullText = extractText(children).trim();
  const match = /^\[!(note|tip|warning|important|info)\]\s*(.*)$/im.exec(fullText);

  if (!match) {
    return (
      <blockquote
        className="my-4 border-l-2 pl-4 italic text-[var(--text-muted)]"
        style={{ borderColor: "var(--accent)" }}
      >
        {children}
      </blockquote>
    );
  }

  const kind = match[1].toLowerCase();
  const styles: Record<string, { border: string; bg: string; icon: React.ReactNode }> = {
    note: {
      border: "border-sky-500/40",
      bg: "bg-sky-500/10",
      icon: <Info className="h-4 w-4 shrink-0 text-sky-400" />,
    },
    info: {
      border: "border-sky-500/40",
      bg: "bg-sky-500/10",
      icon: <Info className="h-4 w-4 shrink-0 text-sky-400" />,
    },
    tip: {
      border: "border-emerald-500/40",
      bg: "bg-emerald-500/10",
      icon: <Lightbulb className="h-4 w-4 shrink-0 text-emerald-400" />,
    },
    warning: {
      border: "border-amber-500/40",
      bg: "bg-amber-500/10",
      icon: <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />,
    },
    important: {
      border: "border-purple-500/40",
      bg: "bg-purple-500/10",
      icon: <Sparkles className="h-4 w-4 shrink-0 text-purple-400" />,
    },
  };

  const theme = styles[kind] ?? styles.note;

  return (
    <div className={`my-4 flex gap-3 rounded-xl border p-3.5 text-sm ${theme.border} ${theme.bg}`}>
      <div className="mt-0.5">{theme.icon}</div>
      <div className="min-w-0 flex-1 [&>p]:mb-1 [&>p:last-child]:mb-0">{children}</div>
    </div>
  );
}

function MarkdownImageFigure({
  src,
  alt,
  onZoom,
}: {
  src: string;
  alt?: string;
  onZoom: (url: string, caption: string) => void;
}) {
  const meta = useMemo(() => parseImageMeta(alt), [alt]);

  const alignClass =
    meta.align === "right"
      ? "my-2 block w-full md:float-right md:mb-3 md:ml-5 md:w-auto"
      : meta.align === "left"
      ? "my-2 block w-full md:float-left md:mb-3 md:mr-5 md:w-auto"
      : "my-4 mx-auto block w-fit max-w-full";

  return (
    <span
      className={`group overflow-hidden rounded-xl border shadow-sm ${alignClass}`}
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
        maxWidth: meta.width ? `${meta.width}px` : undefined,
      }}
    >
      <button
        type="button"
        onClick={() => onZoom(src, meta.caption)}
        className="relative block w-full overflow-hidden text-left"
        style={{ backgroundColor: "var(--bg-canvas)" }}
        title="Clique para ampliar"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={meta.caption || "Imagem"}
          className="mx-auto block max-h-[420px] w-full object-contain transition duration-200 group-hover:scale-[1.01]"
        />
        <span className="absolute right-2 top-2 rounded-md bg-black/60 p-1 text-white opacity-0 transition group-hover:opacity-100">
          <Maximize2 className="h-3 w-3" />
        </span>
      </button>

      {meta.caption && (
        <span
          className="block border-t px-3 py-1.5 text-center text-xs text-[var(--text-secondary)]"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          {meta.caption}
        </span>
      )}
    </span>
  );
}

function extractCodeText(node: React.ReactNode): string {
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(extractCodeText).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractCodeText(node.props.children);
  }
  return "";
}

export function MarkdownRenderer({ content, pages }: MarkdownRendererProps) {
  const [lightboxItem, setLightboxItem] = useState<{
    url: string;
    caption: string;
  } | null>(null);

  const pagesByLookup = useMemo(() => {
    const map = new Map<string, WikiPage>();
    for (const p of pages) {
      map.set(p.title.toLowerCase(), p);
      map.set(p.slug, p);
    }
    return map;
  }, [pages]);

  const processed = useMemo(() => preprocessObsidianMarkdown(content), [content]);

  const renderNestedMarkdown = (nestedMd: string) => (
    <MarkdownRenderer content={nestedMd} pages={pages} />
  );

  return (
    <div className="wiki-prose flow-root">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={safeUrlTransform}
        components={{
          h2: ({ children }) => {
            const text = extractCodeText(children);
            return (
              <h2 id={slugify(text)} className="clear-both">
                {children}
              </h2>
            );
          },
          h3: ({ children }) => {
            const text = extractCodeText(children);
            return <h3 id={slugify(text)}>{children}</h3>;
          },
          blockquote: ({ children }) => <CalloutBlockquote>{children}</CalloutBlockquote>,
          table: ({ children }) => (
            <InteractiveWikiTable>{children}</InteractiveWikiTable>
          ),
          img: ({ src, alt }) => {
            if (!src || typeof src !== "string") return null;
            return (
              <MarkdownImageFigure
                src={src}
                alt={alt}
                onZoom={(url, caption) => setLightboxItem({ url, caption })}
              />
            );
          },
          pre: ({ children }) => {
            const childArr = React.Children.toArray(children);
            const first = childArr[0];
            if (
              React.isValidElement<{
                className?: string;
                children?: React.ReactNode;
              }>(first)
            ) {
              const cls = first.props.className ?? "";
              const langMatch = /language-(wiki-[a-z0-9-]+)/i.exec(cls);
              if (langMatch) {
                const blockType = langMatch[1].toLowerCase();
                const rawBlock = extractCodeText(first.props.children).replace(
                  /\n$/,
                  ""
                );

                switch (blockType) {
                  case "wiki-gallery":
                    return <WikiGalleryBlock raw={rawBlock} pages={pages} />;
                  case "wiki-radar":
                    return <WikiRadarBlock raw={rawBlock} />;
                  case "wiki-chart":
                    return <WikiChartBlock raw={rawBlock} />;
                  case "wiki-meters":
                    return <WikiMetersBlock raw={rawBlock} />;
                  case "wiki-tree":
                    return <WikiTreeBlock raw={rawBlock} pages={pages} />;
                  case "wiki-statblock":
                    return <WikiStatblock raw={rawBlock} pages={pages} />;
                  case "wiki-timeline":
                    return <WikiTimelineBlock raw={rawBlock} pages={pages} />;
                  case "wiki-relations":
                    return <WikiRelationsBlock raw={rawBlock} pages={pages} />;
                  case "wiki-lore":
                    return <WikiLoreBlock raw={rawBlock} pages={pages} />;
                  case "wiki-tabs":
                    return (
                      <WikiTabsBlock
                        raw={rawBlock}
                        renderMarkdown={renderNestedMarkdown}
                      />
                    );
                  case "wiki-spoiler":
                    return (
                      <WikiSpoilerBlock
                        raw={rawBlock}
                        renderMarkdown={renderNestedMarkdown}
                      />
                    );
                  case "wiki-columns":
                    return (
                      <WikiColumnsBlock
                        raw={rawBlock}
                        renderMarkdown={renderNestedMarkdown}
                      />
                    );
                  case "wiki-submap":
                    return <WikiSubmapBlock raw={rawBlock} pages={pages} />;
                }
              }
            }
            return <pre>{children}</pre>;
          },
          a: ({ href, children }) => {
            if (href?.startsWith("wiki://")) {
              const targetTitle = decodeURIComponent(href.replace("wiki://", ""));
              return (
                <WikiInternalLink
                  targetTitle={targetTitle}
                  pagesByLookup={pagesByLookup}
                >
                  {children}
                </WikiInternalLink>
              );
            }

            if (href?.startsWith("wiki-kbd://")) {
              const label = decodeURIComponent(href.replace("wiki-kbd://", ""));
              return (
                <kbd
                  className="mx-0.5 inline-flex items-center rounded border border-b-2 px-1.5 py-0.5 font-mono text-[11px] font-semibold shadow-sm"
                  style={{
                    backgroundColor: "var(--bg-elevated)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  {label}
                </kbd>
              );
            }

            if (href?.startsWith("wiki-badge://")) {
              const inner = decodeURIComponent(href.replace("wiki-badge://", ""));
              const [rawLabel, rawTone = "amber"] = inner
                .split("|")
                .map((s) => s.trim());
              const toneClass =
                BADGE_TONES[rawTone.toLowerCase()] ?? BADGE_TONES.amber;
              return (
                <span
                  className={`mx-0.5 inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-none ${toneClass}`}
                >
                  {rawLabel}
                </span>
              );
            }

            if (href?.startsWith("wiki-bar://")) {
              const inner = decodeURIComponent(href.replace("wiki-bar://", ""));
              const [rawVal = "0", rawTone = "amber", rawCaption] = inner
                .split("|")
                .map((s) => s.trim());
              let pct = 0;
              if (rawVal.includes("/")) {
                const [num, den] = rawVal.split("/").map((n) => Number(n.trim()));
                pct = den > 0 ? (num / den) * 100 : 0;
              } else {
                pct = Number(rawVal.replace("%", ""));
              }
              const clamped = Number.isFinite(pct)
                ? Math.max(0, Math.min(100, pct))
                : 0;
              const fillColor = /^#[0-9a-fA-F]{3,8}$/.test(rawTone)
                ? rawTone
                : BAR_COLORS[rawTone.toLowerCase()] ?? BAR_COLORS.amber;

              return (
                <span className="mx-0.5 inline-flex min-w-[96px] max-w-[160px] flex-col gap-0.5 align-middle">
                  <span className="flex items-center justify-between gap-2 text-[10px] font-semibold text-[var(--text-secondary)]">
                    <span>{rawCaption || rawVal}</span>
                    {rawCaption && <span>{rawVal}</span>}
                  </span>
                  <span
                    className="block h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: "var(--bg-canvas)" }}
                  >
                    <span
                      className="block h-full rounded-full transition-all"
                      style={{ width: `${clamped}%`, backgroundColor: fillColor }}
                    />
                  </span>
                </span>
              );
            }

            if (href?.startsWith("wiki-spoiler://")) {
              const text = decodeURIComponent(
                href.replace("wiki-spoiler://", "")
              );
              return <InlineSpoilerSpan text={text} />;
            }

            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-400 underline underline-offset-2 hover:text-sky-300"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {processed}
      </ReactMarkdown>

      <LightboxModal
        items={lightboxItem ? [lightboxItem] : []}
        activeIndex={lightboxItem ? 0 : null}
        pages={pages}
        onClose={() => setLightboxItem(null)}
        onChangeIndex={() => {}}
      />
    </div>
  );
}
