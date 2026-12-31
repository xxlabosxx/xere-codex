"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ImagePlus,
  Moon,
  Palette,
  Quote,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  User,
  Users,
  X,
} from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import type {
  AvatarFrameId,
  ProfileThemeColors,
  UserProfile,
  UserProfileData,
  WikiPage,
} from "@/lib/data/types";
import {
  MAX_ARTICLE_IMAGE_SIZE_BYTES,
  validateImageFile,
} from "@/lib/media/image-optimizer";
import {
  AVATAR_FRAMES,
  AvatarWithFrame,
} from "@/components/profile/AvatarWithFrame";
import { ProfileRichEditor } from "@/components/profile/ProfileRichEditor";
import {
  ACHIEVEMENT_TIER_META,
  type UserAchievementsReport,
} from "@/lib/profile/achievements";
import {
  normalizeHexColor,
  PROFILE_THEME_DEFAULTS,
  resolveProfileTheme,
} from "@/lib/profile/profile-theme";
import { AchievementIcon } from "@/components/profile/AchievementsShowcase";
import { SmartSuggestInput } from "@/components/ui/SmartSuggestInput";

interface ProfileEditorModalProps {
  open: boolean;
  profile: UserProfile;
  pages: WikiPage[];
  achievementsReport: UserAchievementsReport;
  onClose: () => void;
  onSaved: () => void;
}

type EditorTab = "visual" | "theme" | "lore" | "showcase";

function norm(s: string | null | undefined): string {
  return (s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function ProfileEditorModal({
  open,
  profile,
  pages,
  achievementsReport,
  onClose,
  onSaved,
}: ProfileEditorModalProps) {
  const { updateMyProfile, uploadImageAsset, theme: globalTheme } = useWiki();
  const initialData = profile.profile_data ?? {};

  const [activeTab, setActiveTab] = useState<EditorTab>("visual");
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url ?? "");
  const [avatarFrame, setAvatarFrame] = useState<AvatarFrameId>(
    initialData.avatar_frame ?? "none"
  );
  const [frameUseAccent, setFrameUseAccent] = useState<boolean>(
    Boolean(initialData.frame_use_accent)
  );
  const [bannerUrl, setBannerUrl] = useState(initialData.banner_url ?? "");
  const [bannerPosY, setBannerPosY] = useState<number>(
    typeof initialData.banner_position_y === "number"
      ? initialData.banner_position_y
      : 50
  );
  const [bannerDim, setBannerDim] = useState<number>(
    typeof initialData.banner_dim === "number" ? initialData.banner_dim : 35
  );
  const [bannerBlur, setBannerBlur] = useState<number>(
    typeof initialData.banner_blur === "number" ? initialData.banner_blur : 0
  );

  const [colors, setColors] = useState<ProfileThemeColors>({
    accentHex: initialData.theme_colors?.accentHex ?? "",
    pageBgHex: initialData.theme_colors?.pageBgHex ?? "",
    cardBgHex: initialData.theme_colors?.cardBgHex ?? "",
    borderHex: initialData.theme_colors?.borderHex ?? "",
    quoteBgHex: initialData.theme_colors?.quoteBgHex ?? "",
  });
  const [previewMode, setPreviewMode] = useState<"dark" | "light">(globalTheme);

  const [quoteText, setQuoteText] = useState(initialData.quote_text ?? "");
  const [quoteAuthor, setQuoteAuthor] = useState(initialData.quote_author ?? "");
  const [bioMd, setBioMd] = useState(initialData.bio_md ?? "");

  const [characterIds, setCharacterIds] = useState<string[]>(
    initialData.character_page_ids ?? []
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>(
    initialData.favorite_page_ids ?? []
  );
  const [featuredAchIds, setFeaturedAchIds] = useState<string[]>(
    initialData.featured_achievement_ids ?? []
  );

  const [charSearch, setCharSearch] = useState("");
  const [charOnlyCategory, setCharOnlyCategory] = useState(true);
  const [favSearch, setFavSearch] = useState("");

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolvedPreview = useMemo(
    () => resolveProfileTheme(colors, previewMode),
    [colors, previewMode]
  );

  const pagesById = useMemo(
    () => new Map(pages.map((p) => [p.id, p])),
    [pages]
  );

  const charSearchResults = useMemo(() => {
    const q = norm(charSearch);
    const chosen = new Set(characterIds);
    return pages
      .filter((p) => {
        if (chosen.has(p.id)) return false;
        if (charOnlyCategory && p.category !== "character") return false;
        if (!q) return true;
        return (
          norm(p.title).includes(q) ||
          norm(String(p.infobox_data?.player_name ?? "")).includes(q) ||
          norm(p.folder_path).includes(q)
        );
      })
      .slice(0, 12);
  }, [charOnlyCategory, charSearch, characterIds, pages]);

  const favSearchResults = useMemo(() => {
    const q = norm(favSearch);
    const chosen = new Set(favoriteIds);
    return pages
      .filter((p) => {
        if (chosen.has(p.id)) return false;
        if (!q) return true;
        return norm(p.title).includes(q) || norm(p.folder_path).includes(q);
      })
      .slice(0, 10);
  }, [favSearch, favoriteIds, pages]);

  const detectedMyCharacters = useMemo(() => {
    const myNorm = norm(displayName);
    if (!myNorm) return [];
    return pages.filter((p) => {
      if (p.category !== "character") return false;
      const pName = norm(String(p.infobox_data?.player_name ?? ""));
      return Boolean(pName) && (pName === myNorm || pName.includes(myNorm) || myNorm.includes(pName));
    });
  }, [displayName, pages]);

  if (!open) return null;

  const handleUpload = async (
    file: File | undefined,
    kind: "avatars" | "banners"
  ) => {
    if (!file) return;
    const err = validateImageFile(file, MAX_ARTICLE_IMAGE_SIZE_BYTES);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    if (kind === "avatars") setUploadingAvatar(true);
    else setUploadingBanner(true);
    try {
      const res = await uploadImageAsset(file, kind);
      if (kind === "avatars") setAvatarUrl(res.url);
      else setBannerUrl(res.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao enviar imagem.");
    } finally {
      if (kind === "avatars") setUploadingAvatar(false);
      else setUploadingBanner(false);
    }
  };

  const updateColorField = (key: keyof ProfileThemeColors, raw: string) => {
    setColors((prev) => ({ ...prev, [key]: raw }));
  };

  const moveItem = (list: string[], idx: number, dir: -1 | 1): string[] => {
    const next = [...list];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return list;
    [next[idx], next[target]] = [next[target], next[idx]];
    return next;
  };

  const handleAutoLinkCharacters = () => {
    const merged = Array.from(
      new Set([...characterIds, ...detectedMyCharacters.map((p) => p.id)])
    );
    setCharacterIds(merged);
  };

  const toggleFeaturedAchievement = (id: string) => {
    setFeaturedAchIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 5) return prev;
      return [...prev, id];
    });
  };

  const handleSave = async () => {
    if (!displayName.trim()) {
      setError("O nome de exibição não pode ficar vazio.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const sanitizedColors: ProfileThemeColors = {};
      for (const k of [
        "accentHex",
        "pageBgHex",
        "cardBgHex",
        "borderHex",
        "quoteBgHex",
      ] as const) {
        const valid = normalizeHexColor(colors[k]);
        if (valid) sanitizedColors[k] = valid;
      }

      const profileData: UserProfileData = {
        banner_url: bannerUrl.trim() || null,
        banner_position_y: bannerPosY,
        banner_dim: bannerDim,
        banner_blur: bannerBlur,
        avatar_frame: avatarFrame,
        frame_use_accent: frameUseAccent,
        theme_colors: sanitizedColors,
        quote_text: quoteText.trim(),
        quote_author: quoteAuthor.trim(),
        bio_md: bioMd,
        character_page_ids: characterIds,
        favorite_page_ids: favoriteIds.slice(0, 8),
        featured_achievement_ids: featuredAchIds.slice(0, 5),
      };

      await updateMyProfile({
        display_name: displayName.trim(),
        avatar_url: avatarUrl.trim() || null,
        profile_data: profileData,
      });
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao salvar perfil.");
    } finally {
      setSaving(false);
    }
  };

  const colorFields: Array<{
    key: keyof ProfileThemeColors;
    label: string;
    description: string;
    fallbackHex: string;
  }> = [
    {
      key: "accentHex",
      label: "Cor de Destaque",
      description: "Links, botões, ícones, barras de progresso e abas",
      fallbackHex: PROFILE_THEME_DEFAULTS[previewMode].accent,
    },
    {
      key: "pageBgHex",
      label: "Fundo da Página",
      description: "Atmosfera atrás dos cards dentro do seu perfil",
      fallbackHex: PROFILE_THEME_DEFAULTS[previewMode].pageBg,
    },
    {
      key: "cardBgHex",
      label: "Fundo dos Cards",
      description: "Cor dos painéis de bio, conquistas, personagens e mural",
      fallbackHex: PROFILE_THEME_DEFAULTS[previewMode].cardBg,
    },
    {
      key: "borderHex",
      label: "Bordas & Divisórias",
      description: "Linhas de contorno dos cards e separadores",
      fallbackHex: PROFILE_THEME_DEFAULTS[previewMode].border,
    },
    {
      key: "quoteBgHex",
      label: "Caixa de Citação",
      description: "Fundo do pergaminho da epígrafe em destaque",
      fallbackHex: PROFILE_THEME_DEFAULTS[previewMode].quoteBg,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 border-b px-5 py-4"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div>
            <h2 className="font-display text-lg font-bold">Personalizar Perfil</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Suas cores HEX passam por ajuste automático de contraste em ambos os temas (Escuro e Claro).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div
          className="flex flex-wrap gap-1.5 border-b px-5 py-2.5"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          {(
            [
              ["visual", "Visual & Moldura", User],
              ["theme", "Cores HEX & Tema", Palette],
              ["lore", "Citação & Bio Rica", Quote],
              ["showcase", "Personagens & Vitrine", Users],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTab === id
                  ? "bg-[var(--accent-soft)] text-amber-400"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
              {error}
            </div>
          )}

          {/* TAB 1: VISUAL & MOLDURA */}
          {activeTab === "visual" && (
            <div className="space-y-6">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                  Nome de Exibição *
                </label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
              </div>

              {/* Avatar */}
              <div className="grid gap-4 sm:grid-cols-12">
                <div className="flex items-center justify-center sm:col-span-3">
                  <AvatarWithFrame
                    src={avatarUrl || null}
                    name={displayName || "Membro"}
                    frame={avatarFrame}
                    frameUseAccent={frameUseAccent}
                    accentColor={resolvedPreview.accentHex}
                    size="lg"
                  />
                </div>
                <div className="space-y-2 sm:col-span-9">
                  <label className="block text-xs font-semibold text-[var(--text-muted)]">
                    Avatar (URL externa ou upload WebP/GIF)
                  </label>
                  <input
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder="https://... (deixe vazio para usar suas iniciais)"
                    className="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-amber-500"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor: "var(--border-subtle)",
                    }}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs hover:bg-[var(--bg-hover)]"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      {uploadingAvatar ? "Enviando..." : "Enviar imagem"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void handleUpload(e.target.files?.[0], "avatars")}
                      />
                    </label>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setAvatarUrl("")}
                        className="text-xs text-rose-400 hover:underline"
                      >
                        Remover avatar
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Molduras Procedurais estilo Discord */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-[var(--text-muted)]">
                    Moldura do Avatar (12 estilos animados)
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={frameUseAccent}
                      onChange={(e) => setFrameUseAccent(e.target.checked)}
                      className="accent-amber-500"
                    />
                    Pintar moldura com minha cor HEX
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                  {AVATAR_FRAMES.map((opt) => {
                    const selected = avatarFrame === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAvatarFrame(opt.id)}
                        className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition ${
                          selected
                            ? "border-amber-500 bg-[var(--accent-soft)] ring-1 ring-amber-500/40"
                            : "hover:bg-[var(--bg-hover)]"
                        }`}
                        style={
                          selected
                            ? undefined
                            : {
                                backgroundColor: "var(--bg-canvas)",
                                borderColor: "var(--border-subtle)",
                              }
                        }
                      >
                        <AvatarWithFrame
                          src={avatarUrl || null}
                          name={displayName || "Membro"}
                          frame={opt.id}
                          frameUseAccent={frameUseAccent}
                          accentColor={resolvedPreview.accentHex}
                          size="md"
                        />
                        <div className="text-[11px] font-semibold leading-tight">
                          {opt.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Wallpaper / Banner (sem presets prontos!) */}
              <div
                className="space-y-3 rounded-xl border p-4"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-muted)]">
                    Wallpaper / Banner do Perfil (URL externa ou upload — sem presets)
                  </label>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    Recomendamos URL externa (Imgur, Discord, Catbox) para 0 bytes no banco.
                  </p>
                </div>

                <input
                  value={bannerUrl}
                  onChange={(e) => setBannerUrl(e.target.value)}
                  placeholder="https://... (imagem ou GIF para seu wallpaper)"
                  className="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-amber-500"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                />

                <div className="flex flex-wrap items-center gap-2">
                  <label
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs hover:bg-[var(--bg-hover)]"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    {uploadingBanner ? "Otimizando..." : "Enviar wallpaper (WebP/GIF)"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleUpload(e.target.files?.[0], "banners")}
                    />
                  </label>
                  {bannerUrl && (
                    <button
                      type="button"
                      onClick={() => setBannerUrl("")}
                      className="text-xs text-rose-400 hover:underline"
                    >
                      Remover wallpaper
                    </button>
                  )}
                </div>

                {bannerUrl && (
                  <div className="space-y-3 pt-1">
                    <div
                      className="relative h-32 overflow-hidden rounded-xl border"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={bannerUrl}
                        alt="Pré-visualização do wallpaper"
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
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="space-y-1 text-[11px] text-[var(--text-muted)]">
                        <span>Posição vertical: {bannerPosY}%</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={bannerPosY}
                          onChange={(e) => setBannerPosY(Number(e.target.value))}
                          className="w-full accent-amber-500"
                        />
                      </label>
                      <label className="space-y-1 text-[11px] text-[var(--text-muted)]">
                        <span>Escurecimento: {bannerDim}%</span>
                        <input
                          type="range"
                          min={0}
                          max={85}
                          value={bannerDim}
                          onChange={(e) => setBannerDim(Number(e.target.value))}
                          className="w-full accent-amber-500"
                        />
                      </label>
                      <label className="space-y-1 text-[11px] text-[var(--text-muted)]">
                        <span>Desfoque (blur): {bannerBlur}px</span>
                        <input
                          type="range"
                          min={0}
                          max={12}
                          value={bannerBlur}
                          onChange={(e) => setBannerBlur(Number(e.target.value))}
                          className="w-full accent-amber-500"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: CORES HEX & TEMA */}
          {activeTab === "theme" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
                    Testar prévia no tema:
                  </span>
                  <div
                    className="inline-flex overflow-hidden rounded-lg border text-xs"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewMode("dark")}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 ${
                        previewMode === "dark"
                          ? "bg-[var(--accent-soft)] font-semibold text-amber-400"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      <Moon className="h-3.5 w-3.5" />
                      Escuro
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode("light")}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 ${
                        previewMode === "light"
                          ? "bg-[var(--accent-soft)] font-semibold text-amber-400"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      <Sun className="h-3.5 w-3.5" />
                      Claro
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setColors({
                      accentHex: "",
                      pageBgHex: "",
                      cardBgHex: "",
                      borderHex: "",
                      quoteBgHex: "",
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs hover:bg-[var(--bg-hover)]"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Resetar todas as cores
                </button>
              </div>

              {/* Pickers HEX */}
              <div className="grid gap-3 sm:grid-cols-2">
                {colorFields.map((field) => {
                  const rawValue = colors[field.key] ?? "";
                  const normalized = normalizeHexColor(rawValue);
                  const isInvalid = rawValue.trim().length > 0 && !normalized;
                  return (
                    <div
                      key={field.key}
                      className="rounded-xl border p-3"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: isInvalid
                          ? "rgb(244 63 94)"
                          : "var(--border-subtle)",
                      }}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold">{field.label}</div>
                          <div className="text-[10px] text-[var(--text-muted)]">
                            {field.description}
                          </div>
                        </div>
                        {rawValue && (
                          <button
                            type="button"
                            onClick={() => updateColorField(field.key, "")}
                            className="shrink-0 text-[10px] text-amber-400 hover:underline"
                          >
                            Padrão
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={normalized ?? field.fallbackHex}
                          onChange={(e) => updateColorField(field.key, e.target.value)}
                          className="h-9 w-11 shrink-0 cursor-pointer rounded border bg-transparent p-0.5"
                          style={{ borderColor: "var(--border-subtle)" }}
                        />
                        <input
                          value={rawValue}
                          onChange={(e) => updateColorField(field.key, e.target.value)}
                          placeholder={`${field.fallbackHex} (padrão)`}
                          className="font-mono-code w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-amber-500"
                          style={{
                            backgroundColor: "var(--bg-surface)",
                            borderColor: "var(--border-subtle)",
                          }}
                        />
                      </div>
                      {isInvalid && (
                        <p className="mt-1 text-[10px] text-rose-400">
                          Use o formato HEX válido (ex.: #d97706 ou #f50).
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Diagnóstico WCAG + Prévia Ao Vivo */}
              <div
                className="space-y-3 rounded-2xl border p-4"
                style={resolvedPreview.pageScopeStyle}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="text-xs font-bold"
                    style={{ color: resolvedPreview.pageAccentTextHex }}
                  >
                    Pré-visualização Ao Vivo ({previewMode === "dark" ? "Modo Escuro" : "Modo Claro"})
                  </span>
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold">
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5"
                      style={{
                        backgroundColor: "rgba(16,185,129,0.16)",
                        color: resolvedPreview.diagnostics.pageIsDark ? "#6ee7b7" : "#047857",
                      }}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      Texto: {resolvedPreview.diagnostics.cardTextContrast}:1
                    </span>
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5"
                      style={{
                        backgroundColor:
                          resolvedPreview.diagnostics.accentAdjustedOnCard
                            ? "rgba(245,158,11,0.2)"
                            : "rgba(16,185,129,0.16)",
                        color: resolvedPreview.diagnostics.pageIsDark ? "#fde68a" : "#92400e",
                      }}
                    >
                      {resolvedPreview.diagnostics.accentAdjustedOnCard ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      Destaque: {resolvedPreview.diagnostics.accentOnCardContrast}:1
                      {resolvedPreview.diagnostics.accentAdjustedOnCard ? " (auto-ajustado)" : ""}
                    </span>
                  </div>
                </div>

                <div
                  className="rounded-xl border p-4"
                  style={resolvedPreview.cardScopeStyle}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <AvatarWithFrame
                        src={avatarUrl || null}
                        name={displayName || "Membro"}
                        frame={avatarFrame}
                        frameUseAccent={frameUseAccent}
                        accentColor={resolvedPreview.accentHex}
                        size="sm"
                      />
                      <div>
                        <div className="font-display text-base font-bold text-[var(--text-primary)]">
                          {displayName || "Seu Nome"}
                        </div>
                        <div className="text-xs text-[var(--text-muted)]">
                          Texto secundário e link:{" "}
                          <span
                            className="font-semibold underline"
                            style={{ color: resolvedPreview.cardAccentTextHex }}
                          >
                            [[Exemplo]]
                          </span>
                        </div>
                      </div>
                    </div>
                    <span
                      className="rounded-lg px-3 py-1.5 text-xs font-semibold"
                      style={{
                        backgroundColor: resolvedPreview.accentHex,
                        color: resolvedPreview.onAccentTextHex,
                      }}
                    >
                      Botão de Destaque
                    </span>
                  </div>

                  <div
                    className="mt-3 rounded-lg border p-3 text-xs italic"
                    style={resolvedPreview.quoteScopeStyle}
                  >
                    &ldquo;{quoteText.trim() || "Sua citação aparecerá aqui com contraste garantido."}&rdquo;
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CITAÇÃO & BIO RICA */}
          {activeTab === "lore" && (
            <div className="space-y-5">
              <div
                className="space-y-3 rounded-xl border p-4"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <h3 className="font-display text-sm font-bold">Citação / Epígrafe</h3>
                <SmartSuggestInput
                  value={quoteText}
                  onChange={setQuoteText}
                  pages={pages}
                  multiline
                  rows={2}
                  enableWikilinks
                  enableHashTags={false}
                  placeholder="Uma frase icônica, juramento ou pérola da mesa... (aceita [[Wikilinks]])"
                  className="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-amber-500"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
                <SmartSuggestInput
                  value={quoteAuthor}
                  onChange={setQuoteAuthor}
                  pages={pages}
                  enableWikilinks
                  enableHashTags={false}
                  suggestPagesInPlain
                  insertPlainPagesAsWikilink
                  placeholder="Autor da citação (opcional — ex.: [[Personagem]])"
                  className="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-amber-500"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
              </div>

              <div className="space-y-2">
                <h3 className="font-display text-sm font-bold">
                  Bio / Grimório Pessoal (Markdown completo da Wiki)
                </h3>
                <ProfileRichEditor
                  value={bioMd}
                  onChange={setBioMd}
                  pages={pages}
                  previewCardStyle={resolvedPreview.cardScopeStyle}
                />
              </div>
            </div>
          )}

          {/* TAB 4: PERSONAGENS, VITRINE & CONQUISTAS */}
          {activeTab === "showcase" && (
            <div className="space-y-6">
              {/* Personagens vinculados */}
              <div
                className="space-y-3 rounded-xl border p-4"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold">
                      Meus Personagens (Campanhas & One-Shots) — {characterIds.length}
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Vincule todos os personagens que você já jogou, sem limite de quantidade.
                    </p>
                  </div>
                  {detectedMyCharacters.length > 0 && (
                    <button
                      type="button"
                      onClick={handleAutoLinkCharacters}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-400 hover:bg-amber-500/20"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Vincular detectados ({detectedMyCharacters.length})
                    </button>
                  )}
                </div>

                {characterIds.length > 0 && (
                  <div className="space-y-1.5">
                    {characterIds.map((id, idx) => {
                      const pg = pagesById.get(id);
                      if (!pg) return null;
                      return (
                        <div
                          key={id}
                          className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
                          style={{
                            backgroundColor: "var(--bg-surface)",
                            borderColor: "var(--border-subtle)",
                          }}
                        >
                          <div className="min-w-0">
                            <div className="truncate font-semibold">{pg.title}</div>
                            <div className="truncate text-[10px] text-[var(--text-muted)]">
                              {[
                                pg.infobox_data?.race,
                                pg.infobox_data?.class_or_role,
                                pg.infobox_data?.status,
                              ]
                                .filter(Boolean)
                                .join(" • ") || pg.folder_path}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setCharacterIds((prev) => moveItem(prev, idx, -1))}
                              className="rounded p-1 hover:bg-[var(--bg-hover)]"
                              title="Subir"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setCharacterIds((prev) => moveItem(prev, idx, 1))}
                              className="rounded p-1 hover:bg-[var(--bg-hover)]"
                              title="Descer"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setCharacterIds((prev) => prev.filter((x) => x !== id))
                              }
                              className="rounded p-1 text-rose-400 hover:bg-rose-500/15"
                              title="Remover"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--text-muted)]" />
                    <input
                      value={charSearch}
                      onChange={(e) => setCharSearch(e.target.value)}
                      placeholder="Buscar personagem para vincular..."
                      className="w-full rounded-lg border py-1.5 pl-8 pr-3 text-xs outline-none focus:border-amber-500"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                      }}
                    />
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                    <input
                      type="checkbox"
                      checked={charOnlyCategory}
                      onChange={(e) => setCharOnlyCategory(e.target.checked)}
                      className="accent-amber-500"
                    />
                    Só categoria Personagem
                  </label>
                </div>

                <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                  {charSearchResults.map((pg) => (
                    <button
                      key={pg.id}
                      type="button"
                      onClick={() => setCharacterIds((prev) => [...prev, pg.id])}
                      className="rounded-lg border px-2.5 py-1 text-xs transition hover:border-amber-500 hover:text-amber-400"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      + {pg.title}
                    </button>
                  ))}
                  {charSearchResults.length === 0 && (
                    <span className="text-[11px] italic text-[var(--text-muted)]">
                      Nenhum personagem disponível encontrado.
                    </span>
                  )}
                </div>
              </div>

              {/* Vitrine de Páginas Favoritas */}
              <div
                className="space-y-3 rounded-xl border p-4"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div>
                  <h3 className="font-display flex items-center gap-1.5 text-sm font-bold">
                    <BookOpen className="h-4 w-4 text-amber-400" />
                    Vitrine de Páginas Favoritas ({favoriteIds.length}/8)
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Fixe até 8 páginas que você mais curte ou que representam sua jornada no Codex.
                  </p>
                </div>

                {favoriteIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {favoriteIds.map((id) => {
                      const pg = pagesById.get(id);
                      if (!pg) return null;
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300"
                        >
                          {pg.title}
                          <button
                            type="button"
                            onClick={() =>
                              setFavoriteIds((prev) => prev.filter((x) => x !== id))
                            }
                            className="hover:text-rose-400"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}

                {favoriteIds.length < 8 && (
                  <>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--text-muted)]" />
                      <input
                        value={favSearch}
                        onChange={(e) => setFavSearch(e.target.value)}
                        placeholder="Buscar qualquer página para fixar na vitrine..."
                        className="w-full rounded-lg border py-1.5 pl-8 pr-3 text-xs outline-none focus:border-amber-500"
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                        }}
                      />
                    </div>
                    <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
                      {favSearchResults.map((pg) => (
                        <button
                          key={pg.id}
                          type="button"
                          onClick={() => setFavoriteIds((prev) => [...prev, pg.id])}
                          className="rounded-lg border px-2.5 py-1 text-xs transition hover:border-amber-500 hover:text-amber-400"
                          style={{
                            backgroundColor: "var(--bg-surface)",
                            borderColor: "var(--border-subtle)",
                          }}
                        >
                          + {pg.title}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Conquistas em Destaque */}
              <div
                className="space-y-3 rounded-xl border p-4"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div>
                  <h3 className="font-display flex items-center gap-1.5 text-sm font-bold">
                    <Trophy className="h-4 w-4 text-amber-400" />
                    Conquistas em Destaque no Topo ({featuredAchIds.length}/5)
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Escolha até 5 insígnias já desbloqueadas para fixar junto ao seu nome.
                  </p>
                </div>

                {achievementsReport.unlocked.length === 0 ? (
                  <p className="text-xs italic text-[var(--text-muted)]">
                    Você ainda não desbloqueou conquistas.
                  </p>
                ) : (
                  <div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto">
                    {achievementsReport.unlocked.map((ach) => {
                      const active = featuredAchIds.includes(ach.id);
                      const meta = ACHIEVEMENT_TIER_META[ach.tier];
                      return (
                        <button
                          key={ach.id}
                          type="button"
                          onClick={() => toggleFeaturedAchievement(ach.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                            active
                              ? "border-amber-500 bg-amber-500/20 font-semibold text-amber-300"
                              : "hover:bg-[var(--bg-hover)]"
                          }`}
                          style={
                            active
                              ? undefined
                              : {
                                  backgroundColor: "var(--bg-surface)",
                                  borderColor: "var(--border-subtle)",
                                }
                          }
                        >
                          <span style={{ color: meta.hex }}>
                            <AchievementIcon name={ach.icon} className="h-3.5 w-3.5" />
                          </span>
                          {ach.title}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border px-4 py-2 text-xs font-medium hover:bg-[var(--bg-hover)]"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-amber-500 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "Salvando..." : "Salvar Perfil"}
          </button>
        </div>
      </div>
    </div>
  );
}
