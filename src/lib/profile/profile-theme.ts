import type { CSSProperties } from "react";
import type { ProfileThemeColors } from "@/lib/data/types";

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HslColor {
  h: number;
  s: number;
  l: number;
}

export interface ProfileThemeDiagnostics {
  cardTextContrast: number;
  accentOnCardContrast: number;
  accentOnPageContrast: number;
  onAccentContrast: number;
  accentAdjustedOnCard: boolean;
  accentAdjustedOnPage: boolean;
  pageIsDark: boolean;
  cardIsDark: boolean;
  quoteIsDark: boolean;
}

export interface ResolvedProfileTheme {
  accentHex: string;
  pageBgHex: string;
  cardBgHex: string;
  borderHex: string;
  quoteBgHex: string;
  pageAccentTextHex: string;
  cardAccentTextHex: string;
  quoteAccentTextHex: string;
  onAccentTextHex: "#0c0e13" | "#ffffff";
  pageScopeStyle: CSSProperties;
  cardScopeStyle: CSSProperties;
  quoteScopeStyle: CSSProperties;
  diagnostics: ProfileThemeDiagnostics;
}

const HEX_SHORT_RE = /^#([0-9a-fA-F]{3})$/;
const HEX_FULL_RE = /^#([0-9a-fA-F]{6})$/;

export const PROFILE_THEME_DEFAULTS = {
  dark: {
    pageBg: "#0c0e13",
    cardBg: "#131720",
    border: "#262e3f",
    quoteBg: "#181d28",
    accent: "#d97706",
  },
  light: {
    pageBg: "#f8f5ee",
    cardBg: "#ffffff",
    border: "#dcd2c0",
    quoteBg: "#f3ede0",
    accent: "#b45309",
  },
} as const;

export function normalizeHexColor(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  const shortMatch = HEX_SHORT_RE.exec(trimmed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].toLowerCase().split("");
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  const fullMatch = HEX_FULL_RE.exec(trimmed);
  if (fullMatch) {
    return `#${fullMatch[1].toLowerCase()}`;
  }
  return null;
}

export function hexToRgb(hex: string): RgbColor {
  const safe = normalizeHexColor(hex) ?? "#000000";
  return {
    r: parseInt(safe.slice(1, 3), 16),
    g: parseInt(safe.slice(3, 5), 16),
    b: parseInt(safe.slice(5, 7), 16),
  };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, "0")}${clamp(g)
    .toString(16)
    .padStart(2, "0")}${clamp(b).toString(16).padStart(2, "0")}`;
}

export function rgbToHsl({ r, g, b }: RgbColor): HslColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (delta !== 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / delta + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / delta + 2;
        break;
      default:
        h = (rn - gn) / delta + 4;
        break;
    }
    h *= 60;
  }

  return { h, s: s * 100, l: l * 100 };
}

export function hslToRgb({ h, s, l }: HslColor): RgbColor {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  if (sn === 0) {
    const v = ln * 255;
    return { r: v, g: v, b: v };
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const hk = hn / 360;

  return {
    r: hue2rgb(p, q, hk + 1 / 3) * 255,
    g: hue2rgb(p, q, hk) * 255,
    b: hue2rgb(p, q, hk - 1 / 3) * 255,
  };
}

export function mixHex(hexA: string, hexB: string, ratioB: number): string {
  const t = Math.max(0, Math.min(1, ratioB));
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return rgbToHex({
    r: a.r * (1 - t) + b.r * t,
    g: a.g * (1 - t) + b.g * t,
    b: a.b * (1 - t) + b.b * t,
  });
}

export function hexWithAlpha(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = getRelativeLuminance(fgHex);
  const l2 = getRelativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function isDarkSurface(bgHex: string): boolean {
  return getRelativeLuminance(bgHex) < 0.34;
}

export function ensureReadableTextColor(
  candidateHex: string,
  surfaceBgHex: string,
  minRatio = 4.5
): string {
  const safeCandidate = normalizeHexColor(candidateHex) ?? "#d97706";
  const safeSurface = normalizeHexColor(surfaceBgHex) ?? "#131720";

  if (getContrastRatio(safeCandidate, safeSurface) >= minRatio) {
    return safeCandidate;
  }

  const darkBg = isDarkSurface(safeSurface);
  const baseHsl = rgbToHsl(hexToRgb(safeCandidate));

  let bestHex = safeCandidate;
  let bestRatio = getContrastRatio(safeCandidate, safeSurface);

  // Move lightness away from surface in small HSL steps
  for (let step = 1; step <= 40; step += 1) {
    const nextL = darkBg
      ? Math.min(98, baseHsl.l + step * 2.4)
      : Math.max(6, baseHsl.l - step * 2.4);
    const adjusted = rgbToHex(hslToRgb({ h: baseHsl.h, s: baseHsl.s, l: nextL }));
    const ratio = getContrastRatio(adjusted, safeSurface);
    if (ratio > bestRatio) {
      bestRatio = ratio;
      bestHex = adjusted;
    }
    if (ratio >= minRatio) {
      return adjusted;
    }
  }

  const fallback = darkBg ? "#f8fafc" : "#0f172a";
  return getContrastRatio(fallback, safeSurface) >= bestRatio ? fallback : bestHex;
}

export function pickOnAccentTextColor(accentHex: string): "#0c0e13" | "#ffffff" {
  const safe = normalizeHexColor(accentHex) ?? "#d97706";
  const darkRatio = getContrastRatio("#0c0e13", safe);
  const lightRatio = getContrastRatio("#ffffff", safe);
  return darkRatio >= lightRatio ? "#0c0e13" : "#ffffff";
}

function buildSurfacePalette(surfaceHex: string) {
  const dark = isDarkSurface(surfaceHex);
  const elevated = dark
    ? mixHex(surfaceHex, "#ffffff", 0.065)
    : mixHex(surfaceHex, "#1c1917", 0.055);
  const hover = dark
    ? mixHex(surfaceHex, "#ffffff", 0.115)
    : mixHex(surfaceHex, "#1c1917", 0.095);
  const subtleBorder = dark
    ? mixHex(surfaceHex, "#ffffff", 0.15)
    : mixHex(surfaceHex, "#1c1917", 0.16);

  const textPrimary = ensureReadableTextColor(dark ? "#f1f5f9" : "#1c1917", surfaceHex, 7);
  const textSecondary = ensureReadableTextColor(
    dark ? "#cbd5e1" : "#44403c",
    surfaceHex,
    4.6
  );
  const textMuted = ensureReadableTextColor(
    dark ? "#94a3b8" : "#64748b",
    surfaceHex,
    4.5
  );

  return {
    dark,
    elevated,
    hover,
    subtleBorder,
    textPrimary,
    textSecondary,
    textMuted,
  };
}

function createScopedStyle(
  surfaceHex: string,
  accentHex: string,
  accentTextHex: string,
  onAccentTextHex: "#0c0e13" | "#ffffff",
  customBorderHex: string | null,
  includeBaseBg: boolean,
  isBordered: boolean
): CSSProperties {
  const p = buildSurfacePalette(surfaceHex);
  const effectiveBorder = customBorderHex ?? p.subtleBorder;
  const softAlpha = p.dark ? 0.16 : 0.13;

  const vars: Record<string, string> = {
    "--bg-canvas": includeBaseBg ? surfaceHex : p.elevated,
    "--bg-surface": surfaceHex,
    "--bg-elevated": p.elevated,
    "--bg-hover": p.hover,
    "--border-subtle": effectiveBorder,
    "--text-primary": p.textPrimary,
    "--text-secondary": p.textSecondary,
    "--text-muted": p.textMuted,
    "--accent": accentHex,
    "--accent-bright": accentTextHex,
    "--accent-soft": hexWithAlpha(accentHex, softAlpha),
    "--profile-accent": accentHex,
    "--profile-accent-text": accentTextHex,
    "--profile-on-accent": onAccentTextHex,
    "--profile-border": effectiveBorder,
    color: p.textPrimary,
  };

  if (includeBaseBg) {
    vars.backgroundColor = surfaceHex;
  }
  if (isBordered) {
    vars.borderColor = effectiveBorder;
  }

  return vars as CSSProperties;
}

export function resolveProfileTheme(
  themeColors: ProfileThemeColors | undefined,
  globalTheme: "dark" | "light"
): ResolvedProfileTheme {
  const defaults = PROFILE_THEME_DEFAULTS[globalTheme];

  const accentHex = normalizeHexColor(themeColors?.accentHex) ?? defaults.accent;
  const pageBgHex = normalizeHexColor(themeColors?.pageBgHex) ?? defaults.pageBg;
  const cardBgHex = normalizeHexColor(themeColors?.cardBgHex) ?? defaults.cardBg;
  const customBorderHex = normalizeHexColor(themeColors?.borderHex);
  const quoteBgHex = normalizeHexColor(themeColors?.quoteBgHex) ?? defaults.quoteBg;

  const cardPalette = buildSurfacePalette(cardBgHex);
  const borderHex = customBorderHex ?? cardPalette.subtleBorder;

  const pageAccentTextHex = ensureReadableTextColor(accentHex, pageBgHex, 4.5);
  const cardAccentTextHex = ensureReadableTextColor(accentHex, cardBgHex, 4.5);
  const quoteAccentTextHex = ensureReadableTextColor(accentHex, quoteBgHex, 4.5);
  const onAccentTextHex = pickOnAccentTextColor(accentHex);

  const pageScopeStyle = createScopedStyle(
    pageBgHex,
    accentHex,
    pageAccentTextHex,
    onAccentTextHex,
    customBorderHex,
    true,
    false
  );
  const cardScopeStyle = createScopedStyle(
    cardBgHex,
    accentHex,
    cardAccentTextHex,
    onAccentTextHex,
    customBorderHex,
    true,
    true
  );
  const quoteScopeStyle = createScopedStyle(
    quoteBgHex,
    accentHex,
    quoteAccentTextHex,
    onAccentTextHex,
    customBorderHex,
    true,
    true
  );

  return {
    accentHex,
    pageBgHex,
    cardBgHex,
    borderHex,
    quoteBgHex,
    pageAccentTextHex,
    cardAccentTextHex,
    quoteAccentTextHex,
    onAccentTextHex,
    pageScopeStyle,
    cardScopeStyle,
    quoteScopeStyle,
    diagnostics: {
      cardTextContrast: Number(getContrastRatio(cardPalette.textPrimary, cardBgHex).toFixed(2)),
      accentOnCardContrast: Number(getContrastRatio(cardAccentTextHex, cardBgHex).toFixed(2)),
      accentOnPageContrast: Number(getContrastRatio(pageAccentTextHex, pageBgHex).toFixed(2)),
      onAccentContrast: Number(getContrastRatio(onAccentTextHex, accentHex).toFixed(2)),
      accentAdjustedOnCard: cardAccentTextHex !== accentHex,
      accentAdjustedOnPage: pageAccentTextHex !== accentHex,
      pageIsDark: isDarkSurface(pageBgHex),
      cardIsDark: cardPalette.dark,
      quoteIsDark: isDarkSurface(quoteBgHex),
    },
  };
}
