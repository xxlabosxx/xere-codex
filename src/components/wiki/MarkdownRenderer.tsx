"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { WikiPage } from "@/lib/data/types";
import { getCategoryBadgeStyle } from "@/lib/data/infobox-templates";
import { useWiki } from "@/components/providers/WikiProvider";
import { slugify } from "@/lib/markdown/wikilinks";
import { AlertTriangle, Info, Lightbulb, Sparkles } from "lucide-react";

interface MarkdownRendererProps {
  content: string;
  pages: WikiPage[];
}

function preprocessObsidianMarkdown(raw: string): string {
  // Replace [[Target|Alias]] or [[Target]] with internal wiki:// URLs outside code blocks
  const segments = raw.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return segments
    .map((segment) => {
      if (segment.startsWith("```") || segment.startsWith("`")) {
        return segment;
      }
      return segment.replace(/\[\[([^[\]\n]+)\]\]/g, (_m, inner: string) => {
        const [rawTarget, rawAlias] = inner.split("|");
        const cleanTarget = rawTarget.split("#")[0].trim();
        const leafTitle = cleanTarget.includes("/")
          ? cleanTarget.split("/").pop()!.trim()
          : cleanTarget;
        const label = (rawAlias ?? leafTitle).trim();
        return `[${label}](wiki://${encodeURIComponent(leafTitle)})`;
      });
    })
    .join("");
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
    // Link vermelho estilo Wikipedia/Fandom (também garante zero vazamento para Spoilers ocultos)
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

export function MarkdownRenderer({ content, pages }: MarkdownRendererProps) {
  const pagesByLookup = useMemo(() => {
    const map = new Map<string, WikiPage>();
    for (const p of pages) {
      map.set(p.title.toLowerCase(), p);
      map.set(p.slug, p);
    }
    return map;
  }, [pages]);

  const processed = useMemo(() => preprocessObsidianMarkdown(content), [content]);

  return (
    <div className="wiki-prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h2: ({ children }) => {
            const text = String(children);
            return <h2 id={slugify(text)}>{children}</h2>;
          },
          h3: ({ children }) => {
            const text = String(children);
            return <h3 id={slugify(text)}>{children}</h3>;
          },
          blockquote: ({ children }) => <CalloutBlockquote>{children}</CalloutBlockquote>,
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
    </div>
  );
}
