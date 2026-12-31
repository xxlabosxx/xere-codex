import { describe, expect, it } from "vitest";
import {
  getContrastRatio,
  normalizeHexColor,
  pickOnAccentTextColor,
  resolveProfileTheme,
} from "@/lib/profile/profile-theme";

describe("profile-theme HEX & WCAG contrast engine", () => {
  it("normalizes valid #RGB and #RRGGBB hex colors and rejects invalid/injection strings", () => {
    expect(normalizeHexColor("#f50")).toBe("#ff5500");
    expect(normalizeHexColor("  #AbCdEf ")).toBe("#abcdef");
    expect(normalizeHexColor("#123456")).toBe("#123456");

    expect(normalizeHexColor("")).toBeNull();
    expect(normalizeHexColor("#12")).toBeNull();
    expect(normalizeHexColor("#12345")).toBeNull();
    expect(normalizeHexColor("red")).toBeNull();
    expect(normalizeHexColor("#ffffff; background: url(javascript:alert(1))")).toBeNull();
    expect(normalizeHexColor("rgb(255,0,0)")).toBeNull();
  });

  it("picks high-contrast foreground text on accent buttons", () => {
    expect(pickOnAccentTextColor("#fef08a")).toBe("#0c0e13");
    expect(pickOnAccentTextColor("#1e1b4b")).toBe("#ffffff");
    expect(pickOnAccentTextColor("#000000")).toBe("#ffffff");
    expect(pickOnAccentTextColor("#ffffff")).toBe("#0c0e13");
  });

  it("guarantees readable contrast across extreme user palettes in both dark and light global themes", () => {
    const scenarios = [
      { label: "default empty", colors: undefined },
      { label: "pure white card", colors: { cardBgHex: "#ffffff", pageBgHex: "#f8fafc", accentHex: "#fef08a" } },
      { label: "pure obsidian card", colors: { cardBgHex: "#090b10", pageBgHex: "#050608", accentHex: "#1e1b4b" } },
      { label: "matched burgundy", colors: { cardBgHex: "#800020", pageBgHex: "#5e0017", accentHex: "#800020", quoteBgHex: "#4a0012" } },
      { label: "pastel pink", colors: { cardBgHex: "#fce7f3", pageBgHex: "#fdf2f8", accentHex: "#f9a8d4", quoteBgHex: "#fbcfe8" } },
      { label: "mint green", colors: { cardBgHex: "#dcfce7", pageBgHex: "#ecfdf5", accentHex: "#86efac" } },
      { label: "royal gold", colors: { cardBgHex: "#422006", pageBgHex: "#1c1917", accentHex: "#eab308", quoteBgHex: "#713f12" } },
      { label: "slate gray", colors: { cardBgHex: "#475569", pageBgHex: "#334155", accentHex: "#64748b" } },
    ];

    for (const globalTheme of ["dark", "light"] as const) {
      for (const s of scenarios) {
        const resolved = resolveProfileTheme(s.colors, globalTheme);
        const cardVars = resolved.cardScopeStyle as Record<string, string>;
        const pageVars = resolved.pageScopeStyle as Record<string, string>;
        const quoteVars = resolved.quoteScopeStyle as Record<string, string>;

        const cardTextContrast = getContrastRatio(cardVars["--text-primary"], resolved.cardBgHex);
        const cardAccentContrast = getContrastRatio(resolved.cardAccentTextHex, resolved.cardBgHex);
        const pageAccentContrast = getContrastRatio(resolved.pageAccentTextHex, resolved.pageBgHex);
        const quoteAccentContrast = getContrastRatio(resolved.quoteAccentTextHex, resolved.quoteBgHex);
        const onAccentContrast = getContrastRatio(resolved.onAccentTextHex, resolved.accentHex);

        expect(cardTextContrast, `${s.label} (${globalTheme}) card text`).toBeGreaterThanOrEqual(7);
        expect(cardAccentContrast, `${s.label} (${globalTheme}) card accent`).toBeGreaterThanOrEqual(4.5);
        expect(pageAccentContrast, `${s.label} (${globalTheme}) page accent`).toBeGreaterThanOrEqual(4.5);
        expect(quoteAccentContrast, `${s.label} (${globalTheme}) quote accent`).toBeGreaterThanOrEqual(4.5);
        expect(onAccentContrast, `${s.label} (${globalTheme}) on-accent`).toBeGreaterThanOrEqual(4.5);

        expect(cardVars["--bg-surface"]).toBe(resolved.cardBgHex);
        expect(pageVars["--profile-accent"]).toBe(resolved.accentHex);
        expect(quoteVars["--profile-on-accent"]).toBe(resolved.onAccentTextHex);
      }
    }
  });

  it("flags auto-adjusted accents when raw accent fails contrast on the surface", () => {
    const lightYellow = resolveProfileTheme(
      { cardBgHex: "#ffffff", accentHex: "#fef08a" },
      "light"
    );
    expect(lightYellow.diagnostics.accentAdjustedOnCard).toBe(true);
    expect(lightYellow.onAccentTextHex).toBe("#0c0e13");

    const darkIndigo = resolveProfileTheme(
      { cardBgHex: "#131720", accentHex: "#1e1b4b" },
      "dark"
    );
    expect(darkIndigo.diagnostics.accentAdjustedOnCard).toBe(true);
    expect(darkIndigo.onAccentTextHex).toBe("#ffffff");
  });
});
