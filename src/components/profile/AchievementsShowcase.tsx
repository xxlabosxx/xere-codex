"use client";

import React, { useMemo, useState } from "react";
import {
  Award,
  BarChart3,
  BookMarked,
  BookOpen,
  BookOpenText,
  Calendar,
  Castle,
  Clock,
  Coins,
  Compass,
  Crown,
  Drama,
  Edit3,
  Feather,
  FileCheck2,
  Flag,
  Flame,
  Gem,
  GitBranch,
  GitFork,
  Globe,
  Hammer,
  Hash,
  Heart,
  HeartHandshake,
  History,
  Image as ImageIcon,
  Landmark,
  Layers,
  Library,
  Link2,
  Lock,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  Mountain,
  Navigation,
  Network,
  Orbit,
  Package,
  Palette,
  PenLine,
  Scroll,
  ScrollText,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Skull,
  Sparkle,
  Sparkles,
  Star,
  Sun,
  Swords,
  Target,
  Trophy,
  UserCheck,
  Users,
  UsersRound,
  Wand2,
  X,
} from "lucide-react";
import {
  ACHIEVEMENT_GROUP_LABELS,
  ACHIEVEMENT_TIER_META,
  type AchievementGroup,
  type AchievementTier,
  type EvaluatedAchievement,
  type UserAchievementsReport,
} from "@/lib/profile/achievements";
import {
  ensureReadableTextColor,
  hexWithAlpha,
} from "@/lib/profile/profile-theme";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Award,
  BarChart3,
  BookMarked,
  BookOpen,
  BookOpenText,
  Calendar,
  Castle,
  Clock,
  Coins,
  Compass,
  Crown,
  Drama,
  Edit3,
  Feather,
  FileCheck2,
  Flag,
  Flame,
  Gem,
  GitBranch,
  GitFork,
  Globe,
  Hammer,
  Hash,
  Heart,
  HeartHandshake,
  History,
  Image: ImageIcon,
  Landmark,
  Layers,
  Library,
  Link2,
  Map: MapIcon,
  MapPin,
  MessageSquare,
  Mountain,
  Navigation,
  Network,
  Orbit,
  Package,
  Palette,
  PenLine,
  Scroll,
  ScrollText,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Skull,
  Sparkle,
  Sparkles,
  Star,
  Sun,
  Swords,
  Target,
  Trophy,
  UserCheck,
  Users,
  UsersRound,
  Wand2,
};

export function AchievementIcon({
  name,
  className = "h-4 w-4",
}: {
  name: string;
  className?: string;
}) {
  const Icon = ICON_MAP[name] ?? Award;
  return <Icon className={className} />;
}

interface AchievementsShowcaseProps {
  report: UserAchievementsReport;
  featuredIds?: string[];
  cardBgHex: string;
  accentHex: string;
  accentTextHex: string;
  onAccentTextHex: string;
  cardScopeStyle: React.CSSProperties;
}

export function AchievementsShowcase({
  report,
  featuredIds = [],
  cardBgHex,
  accentHex,
  accentTextHex,
  onAccentTextHex,
  cardScopeStyle,
}: AchievementsShowcaseProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | "unlocked" | "locked">("all");
  const [groupFilter, setGroupFilter] = useState<AchievementGroup | "all">("all");

  const highlighted = useMemo(() => {
    const featured = featuredIds
      .map((id) => report.unlocked.find((a) => a.id === id))
      .filter((a): a is EvaluatedAchievement => Boolean(a));
    if (featured.length >= 6) return featured.slice(0, 6);
    const seen = new Set(featured.map((a) => a.id));
    const tierRank: Record<AchievementTier, number> = {
      mythic: 6,
      legendary: 5,
      epic: 4,
      rare: 3,
      uncommon: 2,
      common: 1,
    };
    const rest = [...report.unlocked]
      .filter((a) => !seen.has(a.id))
      .sort((a, b) => tierRank[b.tier] - tierRank[a.tier]);
    return [...featured, ...rest].slice(0, 6);
  }, [featuredIds, report.unlocked]);

  const filteredModalList = useMemo(() => {
    return report.all.filter((a) => {
      if (statusFilter === "unlocked" && !a.unlocked) return false;
      if (statusFilter === "locked" && a.unlocked) return false;
      if (groupFilter !== "all" && a.group !== groupFilter) return false;
      return true;
    });
  }, [groupFilter, report.all, statusFilter]);

  const tierList: AchievementTier[] = [
    "mythic",
    "legendary",
    "epic",
    "rare",
    "uncommon",
    "common",
  ];

  return (
    <>
      <section className="rounded-2xl border p-4 shadow-sm" style={cardScopeStyle}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display flex items-center gap-2 text-base font-bold">
            <Trophy className="h-4 w-4" style={{ color: accentTextHex }} />
            Insígnias & Conquistas
          </h2>
          <span
            className="rounded-full px-2 py-0.5 text-[11px] font-bold"
            style={{
              backgroundColor: hexWithAlpha(accentHex, 0.18),
              color: accentTextHex,
            }}
          >
            {report.unlockedCount}/{report.totalCount}
          </span>
        </div>

        {/* Barra de progresso total */}
        <div className="mb-3 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>{report.earnedPoints} pts acumulados</span>
            <span>{report.completionPct}%</span>
          </div>
          <div
            className="h-2 overflow-hidden rounded-full"
            style={{ backgroundColor: "var(--bg-elevated)" }}
          >
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${report.completionPct}%`,
                backgroundColor: accentHex,
              }}
            />
          </div>
        </div>

        {/* Contadores por raridade */}
        <div className="mb-3 grid grid-cols-3 gap-1.5">
          {tierList.map((tier) => {
            const meta = ACHIEVEMENT_TIER_META[tier];
            const stat = report.countsByTier[tier];
            const readable = ensureReadableTextColor(meta.hex, cardBgHex, 4.5);
            return (
              <div
                key={tier}
                className="rounded-lg border px-2 py-1 text-center"
                style={{
                  backgroundColor: hexWithAlpha(meta.hex, 0.08),
                  borderColor: hexWithAlpha(meta.hex, 0.25),
                }}
              >
                <div className="text-[10px] font-semibold" style={{ color: readable }}>
                  {meta.label}
                </div>
                <div className="text-[11px] font-bold text-[var(--text-primary)]">
                  {stat.unlocked}/{stat.total}
                </div>
              </div>
            );
          })}
        </div>

        {/* Destaques */}
        {highlighted.length > 0 ? (
          <div className="mb-3 grid grid-cols-2 gap-1.5">
            {highlighted.map((ach) => {
              const meta = ACHIEVEMENT_TIER_META[ach.tier];
              const readable = ensureReadableTextColor(meta.hex, cardBgHex, 4.5);
              return (
                <div
                  key={ach.id}
                  title={ach.description}
                  className="flex items-center gap-2 rounded-lg border px-2 py-1.5"
                  style={{
                    backgroundColor: hexWithAlpha(meta.hex, 0.1),
                    borderColor: hexWithAlpha(meta.hex, 0.35),
                  }}
                >
                  <span style={{ color: readable }}>
                    <AchievementIcon name={ach.icon} className="h-3.5 w-3.5 shrink-0" />
                  </span>
                  <span className="truncate text-[11px] font-semibold text-[var(--text-primary)]">
                    {ach.title}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mb-3 text-xs italic text-[var(--text-muted)]">
            Nenhuma conquista desbloqueada ainda. Crie páginas ou vincule personagens!
          </p>
        )}

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="w-full rounded-lg px-3 py-2 text-xs font-semibold transition hover:opacity-90"
          style={{
            backgroundColor: accentHex,
            color: onAccentTextHex,
          }}
        >
          Ver todas as {report.totalCount} conquistas
        </button>
      </section>

      {modalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
            style={cardScopeStyle}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div>
                <h3 className="font-display flex items-center gap-2 text-lg font-bold">
                  <Trophy className="h-5 w-5" style={{ color: accentTextHex }} />
                  Galeria de Conquistas ({report.unlockedCount}/{report.totalCount})
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {report.earnedPoints} / {report.totalPoints} pontos • {report.completionPct}% concluído
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 hover:bg-[var(--bg-hover)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Filtros */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["all", `Todas (${report.totalCount})`],
                    ["unlocked", `Desbloqueadas (${report.unlockedCount})`],
                    ["locked", `Em progresso (${report.locked.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className="rounded-lg border px-2.5 py-1 text-xs font-medium transition"
                    style={
                      statusFilter === key
                        ? {
                            backgroundColor: accentHex,
                            borderColor: accentHex,
                            color: onAccentTextHex,
                          }
                        : {
                            borderColor: "var(--border-subtle)",
                            color: "var(--text-secondary)",
                          }
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>

              <select
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value as AchievementGroup | "all")}
                className="rounded-lg border px-2.5 py-1 text-xs outline-none"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">Todas as categorias</option>
                {(Object.keys(ACHIEVEMENT_GROUP_LABELS) as AchievementGroup[]).map((g) => (
                  <option key={g} value={g}>
                    {ACHIEVEMENT_GROUP_LABELS[g]}
                  </option>
                ))}
              </select>
            </div>

            {/* Grade */}
            <div className="grid flex-1 grid-cols-1 gap-2.5 overflow-y-auto p-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredModalList.map((ach) => {
                const meta = ACHIEVEMENT_TIER_META[ach.tier];
                const readable = ensureReadableTextColor(meta.hex, cardBgHex, 4.5);
                return (
                  <div
                    key={ach.id}
                    className={`flex flex-col justify-between rounded-xl border p-3 transition ${
                      ach.unlocked ? "" : "opacity-75"
                    }`}
                    style={{
                      backgroundColor: ach.unlocked
                        ? hexWithAlpha(meta.hex, 0.1)
                        : "var(--bg-elevated)",
                      borderColor: ach.unlocked
                        ? hexWithAlpha(meta.hex, 0.45)
                        : "var(--border-subtle)",
                    }}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                            style={{
                              backgroundColor: ach.unlocked
                                ? hexWithAlpha(meta.hex, 0.18)
                                : "var(--bg-surface)",
                              borderColor: ach.unlocked
                                ? hexWithAlpha(meta.hex, 0.5)
                                : "var(--border-subtle)",
                              color: ach.unlocked ? readable : "var(--text-muted)",
                            }}
                          >
                            {ach.unlocked ? (
                              <AchievementIcon name={ach.icon} className="h-4 w-4" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div>
                            <div className="text-xs font-bold leading-tight text-[var(--text-primary)]">
                              {ach.title}
                            </div>
                            <span
                              className="text-[10px] font-semibold uppercase tracking-wide"
                              style={{ color: readable }}
                            >
                              {meta.label} • {ach.points} pts
                            </span>
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                        {ach.description}
                      </p>
                    </div>

                    <div className="mt-2.5 space-y-1">
                      <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                        <span>{ACHIEVEMENT_GROUP_LABELS[ach.group]}</span>
                        <span className="font-semibold">
                          {ach.current}/{ach.target}
                        </span>
                      </div>
                      <div
                        className="h-1.5 overflow-hidden rounded-full"
                        style={{ backgroundColor: "var(--bg-surface)" }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${ach.progressPct}%`,
                            backgroundColor: ach.unlocked ? meta.hex : accentHex,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
