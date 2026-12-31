"use client";

import React, { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, History, RotateCcw } from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import type { PageRevision } from "@/lib/data/types";
import { formatDateTime } from "@/lib/utils";

export default function PageHistoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const { pages, profiles, loadRevisions, revertPageToRevision } = useWiki();

  const page = useMemo(
    () => pages.find((p) => p.slug === slug),
    [pages, slug]
  );

  const profilesById = useMemo(
    () => new Map(profiles.map((u) => [u.id, u])),
    [profiles]
  );

  const [revisions, setRevisions] = useState<PageRevision[]>([]);
  const [selectedRev, setSelectedRev] = useState<PageRevision | null>(null);
  const [loading, setLoading] = useState(true);
  const [reverting, setReverting] = useState(false);

  useEffect(() => {
    if (!page) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void loadRevisions(page.id)
      .then((list) => {
        setRevisions(list);
        setSelectedRev(list[0] ?? null);
      })
      .finally(() => setLoading(false));
  }, [loadRevisions, page]);

  if (!page) {
    return (
      <div className="p-8 text-center text-sm text-[var(--text-muted)]">
        Página não encontrada.
      </div>
    );
  }

  const handleRevert = async (rev: PageRevision) => {
    if (
      !confirm(
        `Reverter "${page.title}" para a versão v${rev.version_number}? Isso criará uma nova revisão no histórico.`
      )
    ) {
      return;
    }
    setReverting(true);
    try {
      await revertPageToRevision(page.id, rev);
      router.push(`/wiki/${page.slug}`);
    } finally {
      setReverting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href={`/wiki/${page.slug}`}
            className="inline-flex items-center gap-1.5 text-xs text-amber-400 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para {page.title}
          </Link>
          <h1 className="font-display mt-1 flex items-center gap-2 text-2xl font-bold">
            <History className="h-5 w-5 text-amber-500" />
            Histórico de Revisões — {page.title}
          </h1>
        </div>
      </div>

      {loading ? (
        <div className="text-sm text-[var(--text-muted)]">Carregando histórico...</div>
      ) : revisions.length === 0 ? (
        <div className="text-sm text-[var(--text-muted)]">Nenhuma revisão registrada.</div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div
            className="space-y-2 rounded-xl border p-3 lg:col-span-4"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            {revisions.map((rev, idx) => {
              const author = rev.author_id ? profilesById.get(rev.author_id) : null;
              const isSelected = selectedRev?.id === rev.id;
              return (
                <div
                  key={rev.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedRev(rev)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedRev(rev);
                    }
                  }}
                  className={`w-full cursor-pointer rounded-lg border p-3 text-left transition ${
                    isSelected
                      ? "border-amber-500 bg-[var(--accent-soft)]"
                      : "border-transparent hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>
                      Versão v{rev.version_number} {idx === 0 && "(Atual)"}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {formatDateTime(rev.created_at)}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-[var(--text-secondary)]">
                    Autor:{" "}
                    {author ? (
                      <Link
                        href={`/profile/${author.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-semibold text-amber-400 hover:underline"
                      >
                        {author.display_name}
                      </Link>
                    ) : (
                      "Membro"
                    )}
                  </div>
                  {rev.change_note && (
                    <div className="mt-1 text-[11px] italic text-[var(--text-muted)]">
                      &ldquo;{rev.change_note}&rdquo;
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div
            className="rounded-xl border p-5 lg:col-span-8"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            {selectedRev && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
                  <div>
                    <h2 className="font-display text-lg font-bold">
                      v{selectedRev.version_number} — {selectedRev.title}
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatDateTime(selectedRev.created_at)}
                    </p>
                  </div>

                  {revisions[0]?.id !== selectedRev.id && (
                    <button
                      onClick={() => void handleRevert(selectedRev)}
                      disabled={reverting}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {reverting ? "Revertendo..." : "Reverter para esta versão"}
                    </button>
                  )}
                </div>

                <pre
                  className="font-mono-code max-h-[500px] overflow-auto whitespace-pre-wrap rounded-lg border p-4 text-xs leading-relaxed"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  {selectedRev.content_md}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
