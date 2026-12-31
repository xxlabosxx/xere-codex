"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { Edit3, FileText, Swords, Users } from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import { AvatarWithFrame } from "@/components/profile/AvatarWithFrame";
import {
  hexWithAlpha,
  resolveProfileTheme,
} from "@/lib/profile/profile-theme";
import { WikilinkText } from "@/components/wiki/WikilinkText";

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  gm: "Mestre",
  player: "Jogador",
};

export default function MembersDirectoryPage() {
  const { profiles, pages, currentUser, theme: globalTheme } = useWiki();

  const activeMembers = useMemo(
    () =>
      profiles
        .filter((u) => u.status === "active")
        .sort((a, b) => {
          const rank: Record<string, number> = { admin: 0, gm: 1, player: 2 };
          const diff = (rank[a.role] ?? 9) - (rank[b.role] ?? 9);
          return diff !== 0 ? diff : a.display_name.localeCompare(b.display_name);
        }),
    [profiles]
  );

  const pageIds = useMemo(() => new Set(pages.map((p) => p.id)), [pages]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-bold lg:text-3xl">
            <Users className="h-6 w-6 text-amber-500" />
            Membros do Codex ({activeMembers.length})
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Conheça os cronistas, mestres e aventureiros da mesa — clique em um card para abrir o perfil completo.
          </p>
        </div>

        {currentUser && (
          <Link
            href={`/profile/${currentUser.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-500"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Meu Perfil
          </Link>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {activeMembers.map((member) => {
          const pdata = member.profile_data ?? {};
          const resolved = resolveProfileTheme(pdata.theme_colors, globalTheme);
          const createdCount = pages.filter((p) => p.created_by === member.id).length;
          const charCount = (pdata.character_page_ids ?? []).filter((id) =>
            pageIds.has(id)
          ).length;

          return (
            <Link
              key={member.id}
              href={`/profile/${member.id}`}
              className="group flex flex-col overflow-hidden rounded-2xl border shadow-sm transition hover:-translate-y-0.5 hover:shadow-xl"
              style={resolved.cardScopeStyle}
            >
              {/* Banner */}
              <div className="relative h-24 overflow-hidden">
                {pdata.banner_url ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pdata.banner_url}
                      alt=""
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      style={{
                        objectPosition: `50% ${pdata.banner_position_y ?? 50}%`,
                        filter:
                          (pdata.banner_blur ?? 0) > 0
                            ? `blur(${pdata.banner_blur}px)`
                            : undefined,
                      }}
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        backgroundColor: `rgba(0,0,0,${(pdata.banner_dim ?? 35) / 100})`,
                      }}
                    />
                  </>
                ) : (
                  <div
                    className="h-full w-full"
                    style={{
                      background: `radial-gradient(circle at 25% 30%, ${hexWithAlpha(
                        resolved.accentHex,
                        0.4
                      )}, transparent 60%), ${resolved.pageBgHex}`,
                    }}
                  />
                )}
              </div>

              <div className="flex flex-1 flex-col px-4 pb-4">
                <div className="-mt-10 flex items-end justify-between gap-2">
                  <AvatarWithFrame
                    src={member.avatar_url}
                    name={member.display_name}
                    frame={pdata.avatar_frame ?? "none"}
                    frameUseAccent={pdata.frame_use_accent}
                    accentColor={resolved.accentHex}
                    size="lg"
                  />
                  <span
                    className="mb-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                    style={{
                      backgroundColor: hexWithAlpha(resolved.accentHex, 0.16),
                      borderColor: hexWithAlpha(resolved.accentHex, 0.4),
                      color: resolved.cardAccentTextHex,
                    }}
                  >
                    {ROLE_LABELS[member.role] ?? member.role}
                  </span>
                </div>

                <h2 className="font-display mt-2 truncate text-lg font-bold text-[var(--text-primary)] group-hover:underline">
                  {member.display_name}
                </h2>

                {pdata.quote_text?.trim() ? (
                  <p className="mt-1.5 line-clamp-2 text-xs italic text-[var(--text-secondary)]">
                    &ldquo;
                    <WikilinkText
                      text={pdata.quote_text}
                      pages={pages}
                      interactive={false}
                    />
                    &rdquo;
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs italic text-[var(--text-muted)]">
                    Ver perfil completo e conquistas
                  </p>
                )}

                <div
                  className="mt-auto flex items-center gap-4 border-t pt-3 text-[11px] text-[var(--text-muted)]"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <span className="inline-flex items-center gap-1">
                    <FileText
                      className="h-3.5 w-3.5"
                      style={{ color: resolved.cardAccentTextHex }}
                    />
                    {createdCount} págs.
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Swords
                      className="h-3.5 w-3.5"
                      style={{ color: resolved.cardAccentTextHex }}
                    />
                    {charCount} pers.
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
