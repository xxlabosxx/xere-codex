"use client";

import React, { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Clock,
  Edit3,
  FileText,
  History,
  MapPin,
  Quote,
  Sparkles,
  Swords,
  Trophy,
} from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import type { ProfileWallPost, RevisionSummaryMeta } from "@/lib/data/types";
import { getCategoryBadgeStyle } from "@/lib/data/infobox-templates";
import { formatDateTime } from "@/lib/utils";
import { MarkdownRenderer } from "@/components/wiki/MarkdownRenderer";
import { WikilinkText } from "@/components/wiki/WikilinkText";
import { AvatarWithFrame } from "@/components/profile/AvatarWithFrame";
import {
  ACHIEVEMENT_TIER_META,
  evaluateUserAchievements,
  type EvaluatedAchievement,
} from "@/lib/profile/achievements";
import {
  ensureReadableTextColor,
  hexWithAlpha,
  resolveProfileTheme,
} from "@/lib/profile/profile-theme";
import {
  AchievementIcon,
  AchievementsShowcase,
} from "@/components/profile/AchievementsShowcase";
import { ProfileWall } from "@/components/profile/ProfileWall";
import { ProfileEditorModal } from "@/components/profile/ProfileEditorModal";

const ROLE_LABELS: Record<string, string> = {
  admin: "Administrador",
  gm: "Mestre",
  player: "Jogador",
};

export default function MemberProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const {
    currentUser,
    profiles,
    pages,
    links,
    pins,
    categories,
    getCategory,
    theme: globalTheme,
    loadUserRevisionSummaries,
    loadProfileWallPosts,
  } = useWiki();

  const profile = useMemo(
    () => profiles.find((u) => u.id === id) ?? null,
    [id, profiles]
  );

  const profilesById = useMemo(
    () => new Map(profiles.map((u) => [u.id, u])),
    [profiles]
  );

  const pagesById = useMemo(
    () => new Map(pages.map((p) => [p.id, p])),
    [pages]
  );

  const [revisions, setRevisions] = useState<RevisionSummaryMeta[]>([]);
  const [wallPosts, setWallPosts] = useState<ProfileWallPost[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);

  useEffect(() => {
    if (!profile) return;
    let active = true;
    void Promise.all([
      loadUserRevisionSummaries(profile.id),
      loadProfileWallPosts(profile.id),
    ]).then(([revs, posts]) => {
      if (!active) return;
      setRevisions(revs);
      setWallPosts(posts);
    });
    return () => {
      active = false;
    };
  }, [loadProfileWallPosts, loadUserRevisionSummaries, profile]);

  const pdata = profile?.profile_data ?? {};
  const resolvedTheme = useMemo(
    () => resolveProfileTheme(pdata.theme_colors, globalTheme),
    [globalTheme, pdata.theme_colors]
  );

  const achievementsReport = useMemo(() => {
    if (!profile) return null;
    return evaluateUserAchievements({
      profile,
      pages,
      links,
      pins,
      categories,
      userRevisions: revisions,
      receivedWallPosts: wallPosts,
    });
  }, [categories, links, pages, pins, profile, revisions, wallPosts]);

  // Personagens vinculados (apenas páginas legíveis — zero spoiler leak)
  const linkedCharacters = useMemo(() => {
    const ids = pdata.character_page_ids ?? [];
    return ids
      .map((cid) => pagesById.get(cid))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [pagesById, pdata.character_page_ids]);

  // Vitrine de favoritas (apenas páginas legíveis)
  const favoritePages = useMemo(() => {
    const ids = pdata.favorite_page_ids ?? [];
    return ids
      .map((fid) => pagesById.get(fid))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [pagesById, pdata.favorite_page_ids]);

  // Últimas 8 contribuições (revisões filtradas ou fallback de páginas criadas/editadas)
  const recentContributions = useMemo(() => {
    if (!profile) return [];
    const seen = new Set<string>();
    const items: Array<{
      key: string;
      slug: string;
      title: string;
      action: string;
      date: string;
      version?: number;
    }> = [];

    for (const rev of revisions) {
      const pg = pagesById.get(rev.page_id);
      if (!pg) continue;
      if (seen.has(pg.id)) continue;
      seen.add(pg.id);
      items.push({
        key: rev.id,
        slug: pg.slug,
        title: pg.title,
        action: rev.version_number === 1 ? "Criou" : "Editou",
        date: rev.created_at,
        version: rev.version_number,
      });
      if (items.length >= 8) break;
    }

    if (items.length < 8) {
      const touched = pages
        .filter((p) => p.updated_by === profile.id || p.created_by === profile.id)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
      for (const pg of touched) {
        if (seen.has(pg.id)) continue;
        seen.add(pg.id);
        items.push({
          key: pg.id,
          slug: pg.slug,
          title: pg.title,
          action: pg.created_by === profile.id ? "Criou" : "Editou",
          date: pg.updated_at,
        });
        if (items.length >= 8) break;
      }
    }

    return items;
  }, [pages, pagesById, profile, revisions]);

  const createdPagesCount = useMemo(
    () => (profile ? pages.filter((p) => p.created_by === profile.id).length : 0),
    [pages, profile]
  );

  const pinsCount = useMemo(
    () => (profile ? pins.filter((pin) => pin.created_by === profile.id).length : 0),
    [pins, profile]
  );

  const pinnedAchievements = useMemo(() => {
    if (!achievementsReport) return [];
    const chosen = (pdata.featured_achievement_ids ?? [])
      .map((aid) => achievementsReport.unlocked.find((a) => a.id === aid))
      .filter((a): a is EvaluatedAchievement => Boolean(a));
    return chosen.slice(0, 5);
  }, [achievementsReport, pdata.featured_achievement_ids]);

  if (!profile || !achievementsReport) {
    return (
      <div className="mx-auto max-w-3xl p-8 text-center">
        <h1 className="font-display text-2xl font-bold">Membro não encontrado</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Este perfil não existe ou ainda não está ativo.
        </p>
        <Link
          href="/members"
          className="mt-5 inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-xs hover:bg-[var(--bg-hover)]"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar para Membros
        </Link>
      </div>
    );
  }

  const isOwner = currentUser?.id === profile.id;
  const bannerPosY =
    typeof pdata.banner_position_y === "number" ? pdata.banner_position_y : 50;
  const bannerDim = typeof pdata.banner_dim === "number" ? pdata.banner_dim : 35;
  const bannerBlur = typeof pdata.banner_blur === "number" ? pdata.banner_blur : 0;

  return (
    <div
      className="min-h-[calc(100vh-3.5rem)] transition-colors"
      style={resolvedTheme.pageScopeStyle}
    >
      <div className="mx-auto max-w-6xl space-y-6 p-4 lg:p-8">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/members"
            className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline"
            style={{ color: resolvedTheme.pageAccentTextHex }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Todos os Membros
          </Link>
          {isOwner && (
            <button
              type="button"
              onClick={() => setEditorOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold shadow-sm transition hover:opacity-90"
              style={{
                backgroundColor: resolvedTheme.accentHex,
                color: resolvedTheme.onAccentTextHex,
              }}
            >
              <Edit3 className="h-3.5 w-3.5" />
              Editar Meu Perfil
            </button>
          )}
        </div>

        {/* HERO BANNER + AVATAR COM MOLDURA */}
        <section
          className="overflow-hidden rounded-3xl border shadow-xl"
          style={resolvedTheme.cardScopeStyle}
        >
          <div className="relative h-48 overflow-hidden sm:h-60">
            {pdata.banner_url ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={pdata.banner_url}
                  alt={`Wallpaper de ${profile.display_name}`}
                  className="h-full w-full object-cover"
                  style={{
                    objectPosition: `50% ${bannerPosY}%`,
                    filter: bannerBlur > 0 ? `blur(${bannerBlur}px)` : undefined,
                    transform: bannerBlur > 0 ? "scale(1.06)" : undefined,
                  }}
                />
                <div
                  className="absolute inset-0"
                  style={{ backgroundColor: `rgba(0,0,0,${bannerDim / 100})` }}
                />
              </>
            ) : (
              <div
                className="h-full w-full"
                style={{
                  background: `radial-gradient(circle at 20% 25%, ${hexWithAlpha(
                    resolvedTheme.accentHex,
                    0.35
                  )}, transparent 55%), radial-gradient(circle at 80% 70%, ${hexWithAlpha(
                    resolvedTheme.accentHex,
                    0.2
                  )}, transparent 50%), ${resolvedTheme.pageBgHex}`,
                }}
              />
            )}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-20"
              style={{
                background: `linear-gradient(to top, ${resolvedTheme.cardBgHex}, transparent)`,
              }}
            />
          </div>

          <div className="relative px-5 pb-6 sm:px-8">
            <div className="-mt-16 flex flex-col gap-4 sm:-mt-20 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-5">
                <AvatarWithFrame
                  src={profile.avatar_url}
                  name={profile.display_name}
                  frame={pdata.avatar_frame ?? "none"}
                  frameUseAccent={pdata.frame_use_accent}
                  accentColor={resolvedTheme.accentHex}
                  size="xl"
                />

                <div className="space-y-2 pb-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
                      {profile.display_name}
                    </h1>
                    <span
                      className="rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                      style={{
                        backgroundColor: hexWithAlpha(resolvedTheme.accentHex, 0.16),
                        borderColor: hexWithAlpha(resolvedTheme.accentHex, 0.4),
                        color: resolvedTheme.cardAccentTextHex,
                      }}
                    >
                      {ROLE_LABELS[profile.role] ?? profile.role}
                    </span>
                  </div>

                  {/* Conquistas em destaque fixadas no topo */}
                  {pinnedAchievements.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {pinnedAchievements.map((ach) => {
                        const meta = ACHIEVEMENT_TIER_META[ach.tier];
                        const readable = ensureReadableTextColor(
                          meta.hex,
                          resolvedTheme.cardBgHex,
                          4.5
                        );
                        return (
                          <span
                            key={ach.id}
                            title={ach.description}
                            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: hexWithAlpha(meta.hex, 0.12),
                              borderColor: hexWithAlpha(meta.hex, 0.45),
                              color: readable,
                            }}
                          >
                            <AchievementIcon name={ach.icon} className="h-3 w-3" />
                            {ach.title}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Citação / Epígrafe */}
            {pdata.quote_text?.trim() && (
              <blockquote
                className="profile-themed-prose mt-5 rounded-2xl border p-4"
                style={{
                  ...resolvedTheme.quoteScopeStyle,
                  borderLeftWidth: "4px",
                  borderLeftColor: resolvedTheme.accentHex,
                }}
              >
                <div className="flex gap-3">
                  <Quote
                    className="mt-0.5 h-5 w-5 shrink-0 opacity-80"
                    style={{ color: resolvedTheme.quoteAccentTextHex }}
                  />
                  <div className="space-y-1 text-sm italic leading-relaxed text-[var(--text-primary)]">
                    <WikilinkText text={pdata.quote_text} pages={pages} />
                    {pdata.quote_author?.trim() && (
                      <div
                        className="pt-1 text-xs font-semibold not-italic"
                        style={{ color: resolvedTheme.quoteAccentTextHex }}
                      >
                        — <WikilinkText text={pdata.quote_author} pages={pages} />
                      </div>
                    )}
                  </div>
                </div>
              </blockquote>
            )}

            {/* Contadores automáticos */}
            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {[
                {
                  label: "Páginas Criadas",
                  value: createdPagesCount,
                  Icon: FileText,
                },
                {
                  label: "Revisões",
                  value: Math.max(revisions.length, createdPagesCount),
                  Icon: History,
                },
                {
                  label: "Personagens",
                  value: linkedCharacters.length,
                  Icon: Swords,
                },
                {
                  label: "Pins no Mapa",
                  value: pinsCount,
                  Icon: MapPin,
                },
                {
                  label: "Conquistas",
                  value: `${achievementsReport.unlockedCount}/${achievementsReport.totalCount}`,
                  Icon: Trophy,
                },
                {
                  label: "Membro desde",
                  value: new Date(profile.created_at).toLocaleDateString("pt-BR", {
                    month: "short",
                    year: "numeric",
                  }),
                  Icon: Calendar,
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border px-3 py-2.5"
                  style={{
                    backgroundColor: "var(--bg-elevated)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    <stat.Icon
                      className="h-3 w-3 shrink-0"
                      style={{ color: resolvedTheme.cardAccentTextHex }}
                    />
                    <span className="truncate">{stat.label}</span>
                  </div>
                  <div className="mt-1 text-base font-bold text-[var(--text-primary)]">
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CONTEÚDO PRINCIPAL */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Coluna Esquerda */}
          <div className="space-y-6 lg:col-span-8">
            {/* Bio / Grimório Rico */}
            <section
              className="rounded-2xl border p-5 shadow-sm"
              style={resolvedTheme.cardScopeStyle}
            >
              <h2 className="font-display mb-3 flex items-center gap-2 text-lg font-bold">
                <Sparkles
                  className="h-4 w-4"
                  style={{ color: resolvedTheme.cardAccentTextHex }}
                />
                Sobre & Grimório
              </h2>
              {pdata.bio_md?.trim() ? (
                <div className="profile-themed-prose">
                  <MarkdownRenderer content={pdata.bio_md} pages={pages} />
                </div>
              ) : (
                <p className="text-xs italic text-[var(--text-muted)]">
                  {isOwner
                    ? "Você ainda não escreveu sua bio. Clique em \"Editar Meu Perfil\" para usar [[Wikilinks]], tabelas, gráficos e blocos ricos!"
                    : "Este membro ainda não escreveu uma bio."}
                </p>
              )}
            </section>

            {/* Personagens (Campanhas & One-Shots) */}
            {(linkedCharacters.length > 0 || isOwner) && (
              <section
                className="rounded-2xl border p-5 shadow-sm"
                style={resolvedTheme.cardScopeStyle}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="font-display flex items-center gap-2 text-lg font-bold">
                    <Swords
                      className="h-4 w-4"
                      style={{ color: resolvedTheme.cardAccentTextHex }}
                    />
                    Personagens ({linkedCharacters.length})
                  </h2>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setEditorOpen(true)}
                      className="text-xs font-medium hover:underline"
                      style={{ color: resolvedTheme.cardAccentTextHex }}
                    >
                      Gerenciar
                    </button>
                  )}
                </div>

                {linkedCharacters.length === 0 ? (
                  <p className="text-xs italic text-[var(--text-muted)]">
                    Vincule todos os seus personagens de campanhas e one-shots aqui!
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {linkedCharacters.map((char) => (
                      <Link
                        key={char.id}
                        href={`/wiki/${char.slug}`}
                        className="group flex overflow-hidden rounded-xl border transition hover:scale-[1.01]"
                        style={{
                          backgroundColor: "var(--bg-elevated)",
                          borderColor: "var(--border-subtle)",
                        }}
                      >
                        <div className="relative h-24 w-20 shrink-0 overflow-hidden bg-black/30">
                          {char.cover_image_url ? (
                            <>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={char.cover_image_url}
                                alt=""
                                aria-hidden="true"
                                className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-sm"
                              />
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={char.cover_image_url}
                                alt={char.title}
                                className="relative h-full w-full object-contain"
                              />
                            </>
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[var(--text-muted)]">
                              <Swords className="h-5 w-5" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1 p-3">
                          <div
                            className="truncate text-sm font-bold group-hover:underline"
                            style={{ color: resolvedTheme.cardAccentTextHex }}
                          >
                            {char.title}
                          </div>
                          <div className="truncate text-[11px] text-[var(--text-secondary)]">
                            {[char.infobox_data?.race, char.infobox_data?.class_or_role]
                              .filter(Boolean)
                              .join(" • ") || "Personagem"}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
                            {char.infobox_data?.status && (
                              <span
                                className="rounded border px-1.5 py-0.5 font-semibold"
                                style={{ borderColor: "var(--border-subtle)" }}
                              >
                                {char.infobox_data.status}
                              </span>
                            )}
                            {char.infobox_data?.first_appearance && (
                              <span className="truncate">
                                {char.infobox_data.first_appearance}
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Vitrine de Páginas Favoritas */}
            {(favoritePages.length > 0 || isOwner) && (
              <section
                className="rounded-2xl border p-5 shadow-sm"
                style={resolvedTheme.cardScopeStyle}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="font-display flex items-center gap-2 text-lg font-bold">
                    <BookOpen
                      className="h-4 w-4"
                      style={{ color: resolvedTheme.cardAccentTextHex }}
                    />
                    Vitrine de Favoritas ({favoritePages.length})
                  </h2>
                </div>

                {favoritePages.length === 0 ? (
                  <p className="text-xs italic text-[var(--text-muted)]">
                    Fixe até 8 páginas favoritas da wiki para destacar no seu perfil.
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {favoritePages.map((pg) => {
                      const cat = getCategory(pg.category);
                      return (
                        <Link
                          key={pg.id}
                          href={`/wiki/${pg.slug}`}
                          className="rounded-xl border p-3 transition hover:opacity-90"
                          style={{
                            backgroundColor: "var(--bg-elevated)",
                            borderColor: "var(--border-subtle)",
                          }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className="truncate text-sm font-bold"
                              style={{ color: resolvedTheme.cardAccentTextHex }}
                            >
                              {pg.title}
                            </span>
                            <span
                              className="shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-semibold"
                              style={getCategoryBadgeStyle(cat.color)}
                            >
                              {cat.label}
                            </span>
                          </div>
                          {pg.summary && (
                            <p className="mt-1 line-clamp-2 text-[11px] text-[var(--text-secondary)]">
                              <WikilinkText text={pg.summary} pages={pages} interactive={false} />
                            </p>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Mural de Recados (estilo Steam) */}
            <ProfileWall
              profileId={profile.id}
              posts={wallPosts}
              profilesById={profilesById}
              pages={pages}
              accentHex={resolvedTheme.accentHex}
              accentTextHex={resolvedTheme.cardAccentTextHex}
              onAccentTextHex={resolvedTheme.onAccentTextHex}
              cardScopeStyle={resolvedTheme.cardScopeStyle}
              onPostsChange={setWallPosts}
            />
          </div>

          {/* Coluna Direita */}
          <div className="space-y-6 lg:col-span-4">
            <AchievementsShowcase
              report={achievementsReport}
              featuredIds={pdata.featured_achievement_ids}
              cardBgHex={resolvedTheme.cardBgHex}
              accentHex={resolvedTheme.accentHex}
              accentTextHex={resolvedTheme.cardAccentTextHex}
              onAccentTextHex={resolvedTheme.onAccentTextHex}
              cardScopeStyle={resolvedTheme.cardScopeStyle}
            />

            {/* Últimas 8 Contribuições */}
            <section
              className="rounded-2xl border p-4 shadow-sm"
              style={resolvedTheme.cardScopeStyle}
            >
              <h2 className="font-display mb-3 flex items-center gap-2 text-base font-bold">
                <Clock
                  className="h-4 w-4"
                  style={{ color: resolvedTheme.cardAccentTextHex }}
                />
                Últimas Contribuições (8)
              </h2>

              {recentContributions.length === 0 ? (
                <p className="text-xs italic text-[var(--text-muted)]">
                  Nenhuma contribuição registrada ainda.
                </p>
              ) : (
                <ul className="space-y-2">
                  {recentContributions.map((item) => (
                    <li
                      key={item.key}
                      className="rounded-lg border px-3 py-2 text-xs transition hover:opacity-90"
                      style={{
                        backgroundColor: "var(--bg-elevated)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/wiki/${item.slug}`}
                          className="truncate font-semibold hover:underline"
                          style={{ color: resolvedTheme.cardAccentTextHex }}
                        >
                          {item.title}
                        </Link>
                        <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                          {item.action}
                          {item.version ? ` v${item.version}` : ""}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                        {formatDateTime(item.date)}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>

      {isOwner && (
        <ProfileEditorModal
          open={editorOpen}
          profile={profile}
          pages={pages}
          achievementsReport={achievementsReport}
          onClose={() => setEditorOpen(false)}
          onSaved={() => {
            void loadUserRevisionSummaries(profile.id).then(setRevisions);
          }}
        />
      )}
    </div>
  );
}
