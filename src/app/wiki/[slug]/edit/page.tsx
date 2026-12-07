"use client";

import React, { use, useMemo } from "react";
import Link from "next/link";
import { useWiki } from "@/components/providers/WikiProvider";
import { PageEditor } from "@/components/wiki/PageEditor";

export default function EditWikiPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { pages } = useWiki();

  const page = useMemo(
    () => pages.find((p) => p.slug === slug),
    [pages, slug]
  );

  if (!page) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm text-[var(--text-muted)]">Página não encontrada para edição.</p>
        <Link href="/" className="mt-3 inline-block text-xs text-amber-400 hover:underline">
          Voltar ao Início
        </Link>
      </div>
    );
  }

  return <PageEditor existingPage={page} />;
}
