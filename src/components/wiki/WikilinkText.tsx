"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import type { WikiPage } from "@/lib/data/types";
import { slugify } from "@/lib/markdown/wikilinks";

interface WikilinkTextProps {
  text: string;
  pages: WikiPage[];
  /** Se false, renderiza apenas o texto/apelido sem tags <a> (útil dentro de cards que já são <Link>). */
  interactive?: boolean;
  className?: string;
}

const WIKILINK_SPLIT_REGEX = /(\[\[[^[\]\n]+\]\])/g;

export function WikilinkText({
  text,
  pages,
  interactive = true,
  className,
}: WikilinkTextProps) {
  const { byTitle, bySlug } = useMemo(() => {
    const tMap = new Map<string, WikiPage>();
    const sMap = new Map<string, WikiPage>();
    for (const p of pages) {
      tMap.set(p.title.toLowerCase(), p);
      sMap.set(p.slug, p);
    }
    return { byTitle: tMap, bySlug: sMap };
  }, [pages]);

  if (!text.includes("[[")) {
    return <span className={className}>{text}</span>;
  }

  const segments = text.split(WIKILINK_SPLIT_REGEX);

  return (
    <span className={className}>
      {segments.map((segment, idx) => {
        if (!segment.startsWith("[[") || !segment.endsWith("]]")) {
          return <React.Fragment key={idx}>{segment}</React.Fragment>;
        }

        const inner = segment.slice(2, -2).trim();
        if (!inner) return <React.Fragment key={idx}>{segment}</React.Fragment>;

        const [rawTarget, rawAlias] = inner.split("|");
        const withoutAnchor = rawTarget.split("#")[0].trim();
        const targetTitle = withoutAnchor.includes("/")
          ? withoutAnchor.split("/").pop()!.trim()
          : withoutAnchor;
        const alias = (rawAlias ?? targetTitle).trim();
        const targetSlug = slugify(targetTitle);

        const targetPage =
          byTitle.get(targetTitle.toLowerCase()) ?? bySlug.get(targetSlug) ?? null;

        if (!interactive) {
          return (
            <span
              key={idx}
              className={
                targetPage
                  ? "font-medium text-amber-400"
                  : "text-amber-400/75 underline decoration-dashed underline-offset-2"
              }
            >
              {alias}
            </span>
          );
        }

        if (targetPage) {
          return (
            <Link
              key={idx}
              href={`/wiki/${targetPage.slug}`}
              title={targetPage.summary || targetPage.title}
              className="font-medium text-amber-400 underline decoration-amber-500/40 underline-offset-2 transition hover:text-amber-300 hover:decoration-amber-400"
            >
              {alias}
            </Link>
          );
        }

        return (
          <Link
            key={idx}
            href={`/wiki/new?title=${encodeURIComponent(targetTitle)}`}
            title={`Página "${targetTitle}" ainda não existe — clique para criar`}
            className="text-amber-400/75 underline decoration-dashed decoration-amber-500/40 underline-offset-2 transition hover:text-amber-300"
          >
            {alias}
          </Link>
        );
      })}
    </span>
  );
}
