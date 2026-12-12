"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowBigDown,
  ArrowBigUp,
  Check,
  Clock,
  Copy,
  Dices,
  ExternalLink,
  Flame,
  History,
  RotateCcw,
  Search,
  Sparkles,
  Trophy,
  User,
} from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import { getCategoryBadgeStyle } from "@/lib/data/infobox-templates";
import type { WikiPage } from "@/lib/data/types";
import {
  matchesIdentityQuery,
  normalizeTagSearch,
} from "@/lib/tags/tag-autocomplete";
import {
  buildCodexdleShareText,
  CODEXDLE_MODE_META,
  computeCodexdleStats,
  evaluateCodexdleGuess,
  formatDateKeyBR,
  getBrazilDateKey,
  getDailyEditionNumber,
  getEligiblePagesForMode,
  getPagePortraitUrl,
  getRecentCodexdleHistory,
  MAX_CODEXDLE_ATTEMPTS,
  NOT_INFORMED,
  pickDailyPageForMode,
  type ClueDirection,
  type ClueMatchStatus,
  type CodexdleModeId,
  type StoredCodexdleRun,
} from "@/lib/games/codexdle";

const STORAGE_KEY = "codex_daily_codexdle_runs_v1";

function runStorageKey(modeId: CodexdleModeId, dateKey: string): string {
  return `${modeId}:${dateKey}`;
}

function loadStoredRuns(): Record<string, StoredCodexdleRun> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as Record<string, StoredCodexdleRun>;
  } catch {
    return {};
  }
}

function saveStoredRuns(runs: Record<string, StoredCodexdleRun>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(runs));
  } catch {
    // ignore storage quota errors
  }
}

function getCountdownToNextBrazilMidnight(): string {
  const now = new Date();
  const brMs = now.getTime() - 3 * 60 * 60 * 1000;
  const brDate = new Date(brMs);
  const nextMidnightUtcMs = Date.UTC(
    brDate.getUTCFullYear(),
    brDate.getUTCMonth(),
    brDate.getUTCDate() + 1,
    0,
    0,
    0
  );
  const diffSec = Math.max(0, Math.floor((nextMidnightUtcMs - brMs) / 1000));
  const h = String(Math.floor(diffSec / 3600)).padStart(2, "0");
  const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
  const s = String(diffSec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function getCellClass(
  status: ClueMatchStatus,
  direction?: ClueDirection
): string {
  if (status === "match") {
    return "border-emerald-500/60 bg-emerald-600/25 text-emerald-200";
  }
  if (status === "partial") {
    return "border-amber-500/60 bg-amber-500/25 text-amber-200";
  }
  if (direction) {
    return "border-rose-500/50 bg-rose-600/20 text-rose-100";
  }
  return "border-rose-500/30 bg-rose-950/30 text-[var(--text-secondary)]";
}

interface CodexdleGameProps {
  modeId: CodexdleModeId;
}

export function CodexdleGame({ modeId }: CodexdleGameProps) {
  const { pages, links, pins, getCategory } = useWiki();

  const [todayKey, setTodayKey] = useState<string>(() => getBrazilDateKey());
  const [countdown, setCountdown] = useState<string>(() =>
    getCountdownToNextBrazilMidnight()
  );
  const [playType, setPlayType] = useState<"daily" | "practice">("daily");
  const [runsByKey, setRunsByKey] = useState<Record<string, StoredCodexdleRun>>(
    {}
  );
  const [hydrated, setHydrated] = useState(false);

  // Estado do autocomplete e última linha animada
  const [query, setQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [copiedShare, setCopiedShare] = useState(false);
  const [lastRevealedPageId, setLastRevealedPageId] = useState<string | null>(
    null
  );
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Estado do modo treino livre
  const [practicePageId, setPracticePageId] = useState<string | null>(null);
  const [practiceGuessIds, setPracticeGuessIds] = useState<string[]>([]);
  const [practiceStatus, setPracticeStatus] = useState<"playing" | "won" | "lost">(
    "playing"
  );

  useEffect(() => {
    setRunsByKey(loadStoredRuns());
    setHydrated(true);
  }, []);

  useEffect(() => {
    setQuery("");
    setDropdownOpen(false);
    setActiveIndex(0);
    setCopiedShare(false);
    setLastRevealedPageId(null);
    setPracticePageId(null);
    setPracticeGuessIds([]);
    setPracticeStatus("playing");
    setPlayType("daily");
  }, [modeId]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const nextKey = getBrazilDateKey();
      setTodayKey((prev) => (prev !== nextKey ? nextKey : prev));
      setCountdown(getCountdownToNextBrazilMidnight());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const modeMeta = CODEXDLE_MODE_META[modeId];

  const eligiblePages = useMemo(
    () => getEligiblePagesForMode(pages, modeId),
    [pages, modeId]
  );

  const pagesById = useMemo(
    () => new Map(pages.map((p) => [p.id, p])),
    [pages]
  );

  const dailyPage = useMemo(
    () => pickDailyPageForMode(eligiblePages, todayKey, modeId),
    [eligiblePages, todayKey, modeId]
  );

  const practicePage = useMemo<WikiPage | null>(() => {
    if (eligiblePages.length === 0) return null;
    if (practicePageId) {
      const found = eligiblePages.find((p) => p.id === practicePageId);
      if (found) return found;
    }
    return eligiblePages[0];
  }, [eligiblePages, practicePageId]);

  const activeTarget = playType === "daily" ? dailyPage : practicePage;

  const todayRunKey = runStorageKey(modeId, todayKey);
  const todayRun = runsByKey[todayRunKey] ?? null;

  const guessedIds =
    playType === "daily" ? todayRun?.guessedPageIds ?? [] : practiceGuessIds;
  const gameStatus =
    playType === "daily" ? todayRun?.status ?? "playing" : practiceStatus;

  const guessedSet = useMemo(() => new Set(guessedIds), [guessedIds]);

  const worldCtx = useMemo(
    () => ({ pages, links, pins, getCategory }),
    [pages, links, pins, getCategory]
  );

  const evaluations = useMemo(() => {
    if (!activeTarget) return [];
    return guessedIds
      .map((id) => pagesById.get(id))
      .filter((p): p is WikiPage => Boolean(p))
      .map((guessed) =>
        evaluateCodexdleGuess(guessed, activeTarget, modeId, worldCtx)
      );
  }, [activeTarget, guessedIds, pagesById, modeId, worldCtx]);

  const suggestions = useMemo(() => {
    const normQ = normalizeTagSearch(query);
    return eligiblePages
      .filter((p) => !guessedSet.has(p.id))
      .filter((p) => {
        if (!normQ) return true;
        return matchesIdentityQuery(p.title, query);
      })
      .sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
  }, [eligiblePages, guessedSet, query]);

  const persistDailyRun = useCallback((nextRun: StoredCodexdleRun) => {
    setRunsByKey((prev) => {
      const next = {
        ...prev,
        [runStorageKey(nextRun.modeId, nextRun.dateKey)]: nextRun,
      };
      saveStoredRuns(next);
      return next;
    });
  }, []);

  const startNewPractice = useCallback(() => {
    if (eligiblePages.length === 0) return;
    const candidates =
      eligiblePages.length > 1
        ? eligiblePages.filter(
            (p) => p.id !== practicePageId && p.id !== dailyPage?.id
          )
        : eligiblePages;
    const pool = candidates.length > 0 ? candidates : eligiblePages;
    const randomPage = pool[Math.floor(Math.random() * pool.length)];
    setPracticePageId(randomPage.id);
    setPracticeGuessIds([]);
    setPracticeStatus("playing");
    setLastRevealedPageId(null);
    setQuery("");
    setDropdownOpen(false);
    setActiveIndex(0);
  }, [eligiblePages, practicePageId, dailyPage?.id]);

  const handleSwitchPlayType = (nextType: "daily" | "practice") => {
    setPlayType(nextType);
    setLastRevealedPageId(null);
    setQuery("");
    setDropdownOpen(false);
    setActiveIndex(0);
    if (nextType === "practice" && !practicePageId && eligiblePages.length > 0) {
      startNewPractice();
    }
  };

  const handleSelectGuess = (chosenPage: WikiPage) => {
    if (!activeTarget || gameStatus !== "playing") return;
    if (guessedSet.has(chosenPage.id)) return;

    const nextIds = [...guessedIds, chosenPage.id];
    const won = chosenPage.id === activeTarget.id;
    const lost = !won && nextIds.length >= MAX_CODEXDLE_ATTEMPTS;
    const nextStatus: "playing" | "won" | "lost" = won
      ? "won"
      : lost
        ? "lost"
        : "playing";

    setLastRevealedPageId(chosenPage.id);

    if (playType === "daily" && dailyPage) {
      persistDailyRun({
        dateKey: todayKey,
        modeId,
        targetPageId: dailyPage.id,
        guessedPageIds: nextIds,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      });
    } else {
      setPracticeGuessIds(nextIds);
      setPracticeStatus(nextStatus);
    }

    setQuery("");
    setDropdownOpen(false);
    setActiveIndex(0);
  };

  const handleCopyShare = async () => {
    if (!activeTarget || playType !== "daily" || gameStatus === "playing") return;
    const text = buildCodexdleShareText({
      dateKey: todayKey,
      modeId,
      evaluations,
      won: gameStatus === "won",
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const historyEntries = useMemo(
    () => getRecentCodexdleHistory(eligiblePages, todayKey, modeId, 10),
    [eligiblePages, todayKey, modeId]
  );

  const stats = useMemo(
    () => computeCodexdleStats(runsByKey, modeId),
    [runsByKey, modeId]
  );

  if (!hydrated) {
    return (
      <div className="flex min-h-[360px] items-center justify-center text-sm text-[var(--text-muted)]">
        Carregando desafio do dia...
      </div>
    );
  }

  if (!activeTarget) {
    return (
      <div
        className="rounded-2xl border p-8 text-center"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <Sparkles className="mx-auto mb-3 h-8 w-8 text-amber-500" />
        <h2 className="font-display text-lg font-bold">
          Nenhuma página elegível em {modeMeta.label}
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Cadastre pelo menos uma página pública (sem marcação de spoiler) nesta categoria para liberar este minigame.
        </p>
      </div>
    );
  }

  const editionNumber = getDailyEditionNumber(todayKey);
  const targetPortrait = getPagePortraitUrl(activeTarget);
  const targetCategory = getCategory(activeTarget.category);
  const totalGridCols = modeMeta.headers.length + 1;
  const gridColsStyle: React.CSSProperties = {
    gridTemplateColumns: `minmax(125px, 1.2fr) repeat(${modeMeta.headers.length}, minmax(82px, 1fr))`,
  };
  const gridMinWidthClass =
    totalGridCols >= 8 ? "min-w-[740px]" : "min-w-[650px]";

  const reversedEvaluations = [...evaluations].reverse();

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Coluna Principal */}
      <div className="space-y-4 lg:col-span-8">
        <div
          className="rounded-2xl border p-4 sm:p-6"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          {/* Barra superior do jogo */}
          <div
            className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b pb-3"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <div
              className="flex items-center gap-1.5 rounded-lg border p-1"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <button
                type="button"
                onClick={() => handleSwitchPlayType("daily")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition ${
                  playType === "daily"
                    ? "bg-amber-600 text-white shadow-sm"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                Diário #{editionNumber}
              </button>
              <button
                type="button"
                onClick={() => handleSwitchPlayType("practice")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition ${
                  playType === "practice"
                    ? "bg-amber-600 text-white shadow-sm"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Dices className="h-3.5 w-3.5" />
                Treino Livre
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              {playType === "daily" ? (
                <span
                  className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-canvas)",
                  }}
                >
                  <Clock className="h-3.5 w-3.5 text-amber-500" />
                  <span>{formatDateKeyBR(todayKey)}</span>
                  <span className="opacity-50">·</span>
                  <span className="font-mono-code text-[11px]">{countdown}</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={startNewPractice}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition hover:border-amber-500/40 hover:bg-[var(--bg-hover)] hover:text-amber-400"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Sortear outra
                </button>
              )}
            </div>
          </div>

          {/* Campo de palpite com Autocomplete */}
          {gameStatus === "playing" && (
            <div className="relative mb-4">
              <div
                className="flex items-center gap-2 rounded-xl border px-3 py-2.5 transition focus-within:border-amber-500/60"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onFocus={() => setDropdownOpen(true)}
                  onBlur={() => setDropdownOpen(false)}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setDropdownOpen(true);
                    setActiveIndex(0);
                  }}
                  onKeyDown={(e) => {
                    if (!dropdownOpen || suggestions.length === 0) return;
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setActiveIndex((prev) => (prev + 1) % suggestions.length);
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setActiveIndex((prev) =>
                        prev <= 0 ? suggestions.length - 1 : prev - 1
                      );
                    } else if (e.key === "Enter") {
                      e.preventDefault();
                      const chosen = suggestions[activeIndex] ?? suggestions[0];
                      if (chosen) handleSelectGuess(chosen);
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      setDropdownOpen(false);
                    }
                  }}
                  placeholder={`${modeMeta.placeholder} (${guessedIds.length}/${MAX_CODEXDLE_ATTEMPTS})`}
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--text-muted)]"
                />
                <span className="shrink-0 text-[11px] font-medium text-[var(--text-muted)]">
                  {guessedIds.length}/{MAX_CODEXDLE_ATTEMPTS}
                </span>
              </div>

              {dropdownOpen && suggestions.length > 0 && (
                <div
                  role="listbox"
                  onMouseDown={(e) => e.preventDefault()}
                  className="absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border shadow-2xl backdrop-blur-md"
                  style={{
                    backgroundColor: "var(--bg-elevated)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <div className="max-h-60 overflow-y-auto p-1">
                    {suggestions.map((page, idx) => {
                      const cat = getCategory(page.category);
                      const portrait = getPagePortraitUrl(page);
                      const isHighlighted = idx === activeIndex;
                      return (
                        <button
                          key={page.id}
                          type="button"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectGuess(page);
                          }}
                          className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                            isHighlighted
                              ? "bg-[var(--accent-soft)] text-amber-400"
                              : "text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            {portrait ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={portrait}
                                alt=""
                                className="h-6 w-6 shrink-0 rounded-md object-cover"
                              />
                            ) : (
                              <span
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[10px] font-bold text-[var(--text-muted)]"
                                style={{
                                  backgroundColor: "var(--bg-canvas)",
                                  borderColor: "var(--border-subtle)",
                                }}
                              >
                                {modeId === "character" ? (
                                  <User className="h-3 w-3" />
                                ) : (
                                  page.title.charAt(0).toUpperCase()
                                )}
                              </span>
                            )}
                            <span className="truncate font-semibold">
                              {page.title}
                            </span>
                          </span>

                          <span
                            className="shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                            style={getCategoryBadgeStyle(cat.color)}
                          >
                            {cat.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {dropdownOpen && query.trim() && suggestions.length === 0 && (
                <div
                  className="absolute left-0 right-0 top-full z-30 mt-1.5 rounded-xl border px-3 py-2.5 text-xs text-[var(--text-muted)] shadow-xl"
                  style={{
                    backgroundColor: "var(--bg-elevated)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  Nenhuma página restante encontrada com &quot;{query}&quot;.
                </div>
              )}
            </div>
          )}

          {/* Legenda estilo Pokedle */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                Igual
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
                Parcial
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-500/70" />
                Diferente
              </span>
              <span className="inline-flex items-center gap-1 text-rose-300/90">
                <ArrowBigUp className="h-3.5 w-3.5" />
                <ArrowBigDown className="h-3.5 w-3.5" />
                Resposta maior / menor
              </span>
            </div>
          </div>

          {/* Banner de conclusão */}
          {gameStatus !== "playing" && (
            <div
              className={`mb-4 rounded-xl border p-4 ${
                gameStatus === "won"
                  ? "border-emerald-500/40 bg-emerald-500/10"
                  : "border-rose-500/40 bg-rose-500/10"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {targetPortrait && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={targetPortrait}
                      alt={activeTarget.title}
                      className="h-12 w-12 shrink-0 rounded-xl border object-cover"
                      style={{ borderColor: "var(--border-subtle)" }}
                    />
                  )}
                  <div>
                    <p
                      className={`text-sm font-bold ${
                        gameStatus === "won"
                          ? "text-emerald-400"
                          : "text-rose-400"
                      }`}
                    >
                      {gameStatus === "won"
                        ? `Acertou em ${evaluations.length}/${MAX_CODEXDLE_ATTEMPTS} tentativas!`
                        : "Tentativas esgotadas!"}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      Resposta:{" "}
                      <strong className="text-[var(--text-primary)]">
                        {activeTarget.title}
                      </strong>{" "}
                      <span className="text-[var(--text-muted)]">
                        ({targetCategory.label})
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/wiki/${activeTarget.slug}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-amber-500/50 hover:bg-[var(--bg-hover)]"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <ExternalLink className="h-3.5 w-3.5 text-amber-500" />
                    Abrir Página
                  </Link>

                  {playType === "daily" ? (
                    <button
                      type="button"
                      onClick={() => void handleCopyShare()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-500"
                    >
                      {copiedShare ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Copiado!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copiar Resultado
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startNewPractice}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-500"
                    >
                      <Dices className="h-3.5 w-3.5" />
                      Nova Rodada
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Tabela de Palpites estilo Pokedle */}
          {reversedEvaluations.length === 0 ? (
            <div
              className="rounded-xl border border-dashed px-4 py-10 text-center text-xs text-[var(--text-muted)]"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              {modeMeta.emptyHint}
            </div>
          ) : (
            <div className="overflow-x-auto pb-1">
              <div className={`${gridMinWidthClass} space-y-2`}>
                {/* Cabeçalho das colunas */}
                <div
                  className="grid gap-2 px-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]"
                  style={gridColsStyle}
                >
                  <div>{modeMeta.entityNoun}</div>
                  {modeMeta.headers.map((header) => (
                    <div key={header} className="text-center">
                      {header}
                    </div>
                  ))}
                </div>

                {/* Linhas (mais recente no topo) */}
                {reversedEvaluations.map((ev) => {
                  const portrait = getPagePortraitUrl(ev.guessedPage);
                  const shouldAnimate = ev.guessedPage.id === lastRevealedPageId;
                  return (
                    <div
                      key={ev.guessedPage.id}
                      className="grid gap-2"
                      style={gridColsStyle}
                    >
                      {/* Carta do palpite */}
                      <div
                        className={`flex min-h-[64px] items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-semibold ${
                          ev.isExactWin
                            ? "border-emerald-500/60 bg-emerald-600/25 text-emerald-200"
                            : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                        }`}
                      >
                        {portrait && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={portrait}
                            alt=""
                            className="h-8 w-8 shrink-0 rounded-lg object-cover"
                          />
                        )}
                        <span className="line-clamp-2 leading-tight">
                          {ev.guessedPage.title}
                        </span>
                      </div>

                      {/* Cartas das colunas comparadas */}
                      {ev.columns.map((col, colIdx) => {
                        const chipItems =
                          col.items && col.items.length > 0 && col.displayValue !== NOT_INFORMED
                            ? col.items
                            : null;
                        const directionTitle =
                          col.direction === "higher"
                            ? " (a resposta é maior)"
                            : col.direction === "lower"
                              ? " (a resposta é menor)"
                              : "";

                        return (
                          <div
                            key={col.key}
                            style={
                              shouldAnimate
                                ? { animationDelay: `${colIdx * 85}ms` }
                                : undefined
                            }
                            className={`relative flex min-h-[64px] items-center justify-center overflow-hidden rounded-xl border px-2 py-1.5 text-center text-[11px] font-semibold leading-tight ${
                              shouldAnimate ? "codexdle-card-reveal" : ""
                            } ${getCellClass(col.status, col.direction)}`}
                            title={`${col.label}: ${col.displayValue}${directionTitle}`}
                          >
                            {/* Seta grande translúcida ao fundo (estilo Pokedle) */}
                            {col.direction === "higher" && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 flex items-center justify-center text-rose-300/30"
                              >
                                <ArrowBigUp className="h-11 w-11 fill-current" />
                              </span>
                            )}
                            {col.direction === "lower" && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 flex items-center justify-center text-rose-300/30"
                              >
                                <ArrowBigDown className="h-11 w-11 fill-current" />
                              </span>
                            )}

                            {chipItems ? (
                              <div className="relative z-10 flex flex-wrap items-center justify-center gap-1">
                                {(() => {
                                  const matchedSet = new Set(
                                    col.status === "partial"
                                      ? col.matchedItems ?? []
                                      : []
                                  );
                                  return chipItems.map((item, itemIdx) => {
                                    const isMatched = matchedSet.has(item);
                                    return (
                                      <span
                                        key={`${item}-${itemIdx}`}
                                        className={`rounded px-1.5 py-0.5 text-[10px] leading-tight ${
                                          isMatched
                                            ? "border border-emerald-400/70 bg-emerald-500/30 font-bold text-emerald-100"
                                            : "bg-black/25"
                                        }`}
                                      >
                                        {item}
                                      </span>
                                    );
                                  });
                                })()}
                              </div>
                            ) : (
                              <span
                                className={`relative z-10 line-clamp-3 drop-shadow-sm ${
                                  col.displayValue === NOT_INFORMED
                                    ? "font-normal italic opacity-75"
                                    : ""
                                }`}
                              >
                                {col.displayValue}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Coluna Lateral: Estatísticas + Histórico */}
      <div className="space-y-4 lg:col-span-4">
        <div
          className="rounded-2xl border p-4"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <h2 className="font-display mb-3 flex items-center gap-2 text-sm font-bold">
            <Flame className="h-4 w-4 text-amber-500" />
            Desempenho ({modeMeta.shortLabel})
          </h2>

          <div className="grid grid-cols-4 gap-2 text-center">
            <div
              className="rounded-lg border p-2"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="text-base font-bold">{stats.played}</div>
              <div className="text-[10px] text-[var(--text-muted)]">Jogos</div>
            </div>
            <div
              className="rounded-lg border p-2"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="text-base font-bold">{stats.winRate}%</div>
              <div className="text-[10px] text-[var(--text-muted)]">Vitórias</div>
            </div>
            <div
              className="rounded-lg border p-2"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="text-base font-bold text-amber-400">
                {stats.currentStreak}
              </div>
              <div className="text-[10px] text-[var(--text-muted)]">Sequência</div>
            </div>
            <div
              className="rounded-lg border p-2"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="text-base font-bold">{stats.maxStreak}</div>
              <div className="text-[10px] text-[var(--text-muted)]">Recorde</div>
            </div>
          </div>
        </div>

        {/* Histórico das Últimas Respostas do Dia */}
        <div
          className="rounded-2xl border p-4"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display flex items-center gap-2 text-sm font-bold">
              <History className="h-4 w-4 text-amber-500" />
              Últimas Respostas
            </h2>
            <span className="text-[10px] text-[var(--text-muted)]">
              {historyEntries.length > 0
                ? `Últimos ${historyEntries.length} ${
                    historyEntries.length === 1 ? "dia" : "dias"
                  }`
                : "Dia #1"}
            </span>
          </div>

          <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {dailyPage && (
              <div
                className="rounded-xl border p-2.5 text-xs"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "rgba(245, 158, 11, 0.35)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-amber-400">
                    Hoje · #{editionNumber} ({formatDateKeyBR(todayKey)})
                  </span>
                  {todayRun?.status === "won" ? (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                      {todayRun.guessedPageIds.length}/{MAX_CODEXDLE_ATTEMPTS}
                    </span>
                  ) : todayRun?.status === "lost" ? (
                    <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-400">
                      X/{MAX_CODEXDLE_ATTEMPTS}
                    </span>
                  ) : (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-400">
                      Em aberto
                    </span>
                  )}
                </div>

                {todayRun && todayRun.status !== "playing" ? (
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <Link
                      href={`/wiki/${dailyPage.slug}`}
                      className="truncate font-semibold text-[var(--text-primary)] hover:text-amber-400 hover:underline"
                    >
                      {dailyPage.title}
                    </Link>
                    <span
                      className="shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-semibold"
                      style={getCategoryBadgeStyle(
                        getCategory(dailyPage.category).color
                      )}
                    >
                      {getCategory(dailyPage.category).label}
                    </span>
                  </div>
                ) : (
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                    Conclua o desafio de hoje para revelar a resposta aqui.
                  </p>
                )}
              </div>
            )}

            {historyEntries.length === 0 ? (
              <p className="px-1 py-2 text-center text-[11px] text-[var(--text-muted)]">
                O histórico dos dias anteriores começará a aparecer a partir de amanhã.
              </p>
            ) : (
              historyEntries.map((entry) => {
                const cat = getCategory(entry.page.category);
                const pastRun = runsByKey[runStorageKey(modeId, entry.dateKey)];
                return (
                  <div
                    key={entry.dateKey}
                    className="rounded-xl border p-2.5 text-xs transition hover:border-amber-500/30"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                      <span>
                        #{entry.dayNumber} · {formatDateKeyBR(entry.dateKey)}
                      </span>
                      {pastRun?.status === "won" ? (
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                          {pastRun.guessedPageIds.length}/{MAX_CODEXDLE_ATTEMPTS}
                        </span>
                      ) : pastRun?.status === "lost" ? (
                        <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-400">
                          X/{MAX_CODEXDLE_ATTEMPTS}
                        </span>
                      ) : (
                        <span className="text-[10px] opacity-60">—</span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <Link
                        href={`/wiki/${entry.page.slug}`}
                        className="truncate font-semibold text-[var(--text-primary)] hover:text-amber-400 hover:underline"
                      >
                        {entry.page.title}
                      </Link>
                      <span
                        className="shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-semibold"
                        style={getCategoryBadgeStyle(cat.color)}
                      >
                        {cat.label}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
