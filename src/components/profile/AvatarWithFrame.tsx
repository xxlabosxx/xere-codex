"use client";

import React from "react";
import type { AvatarFrameId } from "@/lib/data/types";

export interface AvatarFrameOption {
  id: AvatarFrameId;
  label: string;
  description: string;
  defaultColor: string;
}

export const AVATAR_FRAMES: AvatarFrameOption[] = [
  {
    id: "none",
    label: "Sem Moldura",
    description: "Borda limpa e minimalista",
    defaultColor: "#d97706",
  },
  {
    id: "arcane_runes",
    label: "Runas Arcanas",
    description: "Círculo rúnico giratório com nodos arcanos",
    defaultColor: "#38bdf8",
  },
  {
    id: "dragon_fire",
    label: "Chama Dracônica",
    description: "Anel de brasas incandescentes e crista de fogo",
    defaultColor: "#f97316",
  },
  {
    id: "celestial_gold",
    label: "Coroa Celestial",
    description: "Filigrana dourada com estrelas radiantes",
    defaultColor: "#eab308",
  },
  {
    id: "void_abyss",
    label: "Eclipse Abissal",
    description: "Corona violeta pulsante com estilhaços do vazio",
    defaultColor: "#8b5cf6",
  },
  {
    id: "emerald_druid",
    label: "Bosque Ancestral",
    description: "Ramos entrelaçados e vagalumes esmeralda",
    defaultColor: "#10b981",
  },
  {
    id: "blood_moon",
    label: "Lua Carmesim",
    description: "Aro gótico rubi com lua crescente",
    defaultColor: "#e11d48",
  },
  {
    id: "frost_crystal",
    label: "Cristal Gélido",
    description: "Pontas facetadas de gelo e brilho glacial",
    defaultColor: "#22d3ee",
  },
  {
    id: "steampunk_gears",
    label: "Engrenagens de Dirigível",
    description: "Engrenagens de latão contra-rotativas",
    defaultColor: "#d97706",
  },
  {
    id: "neon_prismatic",
    label: "Prisma Etéreo",
    description: "Aura holográfica multicolorida giratória",
    defaultColor: "#ec4899",
  },
  {
    id: "royal_velvet",
    label: "Insígnia Real",
    description: "Brasão heráldico com fechos dourados e rubis",
    defaultColor: "#be123c",
  },
  {
    id: "lich_phylactery",
    label: "Filactério Necrótico",
    description: "Chama espectral verde-alma e selo rúnico",
    defaultColor: "#84cc16",
  },
];

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

const SIZE_MAP: Record<
  AvatarSize,
  { container: number; avatar: number; textClass: string; showDecor: boolean }
> = {
  xs: { container: 30, avatar: 24, textClass: "text-[10px]", showDecor: false },
  sm: { container: 44, avatar: 34, textClass: "text-xs", showDecor: true },
  md: { container: 60, avatar: 46, textClass: "text-sm", showDecor: true },
  lg: { container: 92, avatar: 70, textClass: "text-xl", showDecor: true },
  xl: { container: 140, avatar: 106, textClass: "text-3xl", showDecor: true },
};

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface AvatarWithFrameProps {
  src?: string | null;
  name: string;
  frame?: AvatarFrameId;
  frameUseAccent?: boolean;
  accentColor?: string;
  size?: AvatarSize;
  className?: string;
}

export function AvatarWithFrame({
  src,
  name,
  frame = "none",
  frameUseAccent = false,
  accentColor = "#d97706",
  size = "md",
  className = "",
}: AvatarWithFrameProps) {
  const cfg = SIZE_MAP[size];
  const option = AVATAR_FRAMES.find((f) => f.id === frame) ?? AVATAR_FRAMES[0];
  const primary = frameUseAccent && accentColor ? accentColor : option.defaultColor;
  const uid = React.useId().replace(/:/g, "");

  return (
    <div
      className={`relative inline-flex shrink-0 select-none items-center justify-center ${className}`}
      style={{ width: cfg.container, height: cfg.container }}
    >
      {/* Camada de brilho/aura traseira */}
      {frame !== "none" && cfg.showDecor && frame === "neon_prismatic" && (
        <div
          className="profile-frame-spin-fast pointer-events-none absolute inset-[2px] rounded-full opacity-90"
          style={{
            background:
              "conic-gradient(from 0deg, #ff3d81, #a855f7, #38bdf8, #10b981, #facc15, #f97316, #ff3d81)",
            filter: "blur(3px)",
          }}
        />
      )}

      {frame !== "none" && cfg.showDecor && frame !== "neon_prismatic" && (
        <div
          className="profile-frame-pulse pointer-events-none absolute inset-[10%] rounded-full"
          style={{
            boxShadow: `0 0 ${size === "xl" ? 24 : 12}px ${primary}66`,
          }}
        />
      )}

      {/* Avatar circular central */}
      <div
        className="relative z-10 flex items-center justify-center overflow-hidden rounded-full font-bold shadow-md"
        style={{
          width: cfg.avatar,
          height: cfg.avatar,
          backgroundColor: "var(--bg-elevated)",
          color: "var(--text-primary)",
          border:
            frame === "none"
              ? `2px solid ${accentColor || "var(--border-subtle)"}`
              : `2px solid ${primary}`,
        }}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={name}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className={`font-display ${cfg.textClass}`}>{getInitials(name)}</span>
        )}
      </div>

      {/* Moldura simplificada para tamanho xs */}
      {frame !== "none" && !cfg.showDecor && (
        <span
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            border:
              frame === "neon_prismatic"
                ? "2px solid transparent"
                : `2px solid ${primary}`,
            background:
              frame === "neon_prismatic"
                ? "linear-gradient(135deg, #ec4899, #38bdf8, #facc15) border-box"
                : undefined,
            WebkitMask:
              frame === "neon_prismatic"
                ? "linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0)"
                : undefined,
            WebkitMaskComposite: frame === "neon_prismatic" ? "xor" : undefined,
            maskComposite: frame === "neon_prismatic" ? "exclude" : undefined,
            boxShadow: `0 0 6px ${primary}66`,
          }}
        />
      )}

      {/* Molduras SVG / CSS procedurais completas */}
      {frame !== "none" && cfg.showDecor && (
        <svg
          viewBox="0 0 120 120"
          className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`grad-fire-${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={frameUseAccent ? primary : "#b91c1c"} />
              <stop offset="50%" stopColor={primary} />
              <stop offset="100%" stopColor={frameUseAccent ? "#fde68a" : "#facc15"} />
            </linearGradient>
            <linearGradient id={`grad-gold-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={frameUseAccent ? primary : "#fef08a"} />
              <stop offset="50%" stopColor={primary} />
              <stop offset="100%" stopColor={frameUseAccent ? "#ffffff" : "#b45309"} />
            </linearGradient>
            <linearGradient id={`grad-void-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1e1b4b" />
              <stop offset="50%" stopColor={primary} />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
            <linearGradient id={`grad-frost-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="50%" stopColor={primary} />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>

          {frame === "arcane_runes" && (
            <g className="profile-frame-spin" style={{ transformOrigin: "60px 60px" }}>
              <circle
                cx="60"
                cy="60"
                r="51"
                fill="none"
                stroke={primary}
                strokeWidth="2.4"
                strokeDasharray="6 4 2 4"
              />
              <circle
                cx="60"
                cy="60"
                r="46"
                fill="none"
                stroke={primary}
                strokeWidth="1.2"
                strokeOpacity="0.65"
              />
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 60 60)`}>
                  <polygon points="60,3 63.5,10 60,13 56.5,10" fill={primary} />
                  <circle cx="60" cy="5" r="1.4" fill="#ffffff" fillOpacity="0.9" />
                </g>
              ))}
            </g>
          )}

          {frame === "dragon_fire" && (
            <g>
              <circle
                cx="60"
                cy="60"
                r="49"
                fill="none"
                stroke={`url(#grad-fire-${uid})`}
                strokeWidth="4.2"
              />
              <g className="profile-frame-spin-fast" style={{ transformOrigin: "60px 60px" }}>
                <circle
                  cx="60"
                  cy="60"
                  r="53"
                  fill="none"
                  stroke={`url(#grad-fire-${uid})`}
                  strokeWidth="2.2"
                  strokeDasharray="16 8 6 10"
                  strokeLinecap="round"
                />
              </g>
              <path
                d="M60 2 C54 11, 50 14, 52 21 C56 17, 58 17, 60 12 C62 17, 64 17, 68 21 C70 14, 66 11, 60 2 Z"
                fill={`url(#grad-fire-${uid})`}
              />
              {[35, 125, 215, 305].map((deg) => (
                <circle
                  key={deg}
                  cx="60"
                  cy="6"
                  r="2.4"
                  fill="#fde047"
                  transform={`rotate(${deg} 60 60)`}
                />
              ))}
            </g>
          )}

          {frame === "celestial_gold" && (
            <g>
              <circle
                cx="60"
                cy="60"
                r="49"
                fill="none"
                stroke={`url(#grad-gold-${uid})`}
                strokeWidth="3.6"
              />
              <circle
                cx="60"
                cy="60"
                r="54"
                fill="none"
                stroke={primary}
                strokeWidth="1.2"
                strokeDasharray="3 5"
              />
              <path
                d="M46 14 L52 5 L60 12 L68 5 L74 14 L68 18 L52 18 Z"
                fill={`url(#grad-gold-${uid})`}
                stroke="#78350f"
                strokeWidth="0.9"
              />
              {[90, 180, 270].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 60 60)`}>
                  <path
                    d="M60 3 L62.2 8.8 L68 11 L62.2 13.2 L60 19 L57.8 13.2 L52 11 L57.8 8.8 Z"
                    fill="#fef9c3"
                    stroke={primary}
                    strokeWidth="0.8"
                  />
                </g>
              ))}
            </g>
          )}

          {frame === "void_abyss" && (
            <g>
              <circle
                cx="60"
                cy="60"
                r="49"
                fill="none"
                stroke={`url(#grad-void-${uid})`}
                strokeWidth="4.4"
              />
              <g className="profile-frame-spin-reverse" style={{ transformOrigin: "60px 60px" }}>
                <circle
                  cx="60"
                  cy="60"
                  r="54"
                  fill="none"
                  stroke={primary}
                  strokeWidth="1.8"
                  strokeDasharray="24 12"
                  strokeLinecap="round"
                />
                {[0, 120, 240].map((deg) => (
                  <polygon
                    key={deg}
                    points="60,0 65,9 60,14 55,9"
                    fill={primary}
                    stroke="#09090b"
                    strokeWidth="0.9"
                    transform={`rotate(${deg} 60 60)`}
                  />
                ))}
              </g>
            </g>
          )}

          {frame === "emerald_druid" && (
            <g>
              <circle
                cx="60"
                cy="60"
                r="49"
                fill="none"
                stroke={primary}
                strokeWidth="3.2"
              />
              <circle
                cx="60"
                cy="60"
                r="52"
                fill="none"
                stroke="#065f46"
                strokeWidth="1.8"
                strokeDasharray="10 6"
              />
              {[0, 60, 120, 180, 240, 300].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 60 60)`}>
                  <path
                    d="M60 14 C52 10, 52 3, 60 2 C68 3, 68 10, 60 14 Z"
                    fill={primary}
                    stroke="#064e3b"
                    strokeWidth="0.9"
                  />
                  <circle cx="72" cy="11" r="1.8" fill="#a7f3d0" />
                </g>
              ))}
            </g>
          )}

          {frame === "blood_moon" && (
            <g>
              <circle
                cx="60"
                cy="60"
                r="49"
                fill="none"
                stroke={primary}
                strokeWidth="3.6"
              />
              <circle
                cx="60"
                cy="60"
                r="53.5"
                fill="none"
                stroke="#881337"
                strokeWidth="1.4"
              />
              <path
                d="M60 1 A10 10 0 1 0 70 15 A8 8 0 1 1 60 1 Z"
                fill={primary}
                stroke="#4c0519"
                strokeWidth="0.8"
              />
              {[90, 180, 270].map((deg) => (
                <polygon
                  key={deg}
                  points="60,3 64,9 60,15 56,9"
                  fill={primary}
                  stroke="#fecdd3"
                  strokeWidth="0.7"
                  transform={`rotate(${deg} 60 60)`}
                />
              ))}
            </g>
          )}

          {frame === "frost_crystal" && (
            <g>
              <circle
                cx="60"
                cy="60"
                r="49"
                fill="none"
                stroke={`url(#grad-frost-${uid})`}
                strokeWidth="3.4"
              />
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, idx) => (
                <polygon
                  key={deg}
                  points={idx % 2 === 0 ? "60,1 65,12 60,16 55,12" : "60,4 63,11 60,14 57,11"}
                  fill={`url(#grad-frost-${uid})`}
                  stroke="#0c4a6e"
                  strokeWidth="0.7"
                  transform={`rotate(${deg} 60 60)`}
                />
              ))}
            </g>
          )}

          {frame === "steampunk_gears" && (
            <g>
              <circle
                cx="60"
                cy="60"
                r="49"
                fill="none"
                stroke={primary}
                strokeWidth="3.6"
              />
              <g className="profile-frame-spin" style={{ transformOrigin: "60px 60px" }}>
                <circle
                  cx="60"
                  cy="60"
                  r="53.5"
                  fill="none"
                  stroke={primary}
                  strokeWidth="5"
                  strokeDasharray="6 6.2"
                />
              </g>
              <g className="profile-frame-spin-reverse" style={{ transformOrigin: "97px 24px" }}>
                <circle cx="97" cy="24" r="8" fill="#78350f" stroke={primary} strokeWidth="2.2" />
                <circle cx="97" cy="24" r="3" fill="#fde68a" />
              </g>
              {[0, 90, 180, 270].map((deg) => (
                <circle
                  key={deg}
                  cx="60"
                  cy="11"
                  r="2.2"
                  fill="#fef3c7"
                  stroke="#78350f"
                  strokeWidth="0.9"
                  transform={`rotate(${deg} 60 60)`}
                />
              ))}
            </g>
          )}

          {frame === "neon_prismatic" && (
            <g className="profile-frame-spin-fast" style={{ transformOrigin: "60px 60px" }}>
              <circle
                cx="60"
                cy="60"
                r="50"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.2"
                strokeDasharray="18 10 4 10"
                strokeOpacity="0.9"
              />
              {[0, 90, 180, 270].map((deg) => (
                <circle
                  key={deg}
                  cx="60"
                  cy="6"
                  r="2.5"
                  fill="#ffffff"
                  transform={`rotate(${deg} 60 60)`}
                />
              ))}
            </g>
          )}

          {frame === "royal_velvet" && (
            <g>
              <circle
                cx="60"
                cy="60"
                r="49"
                fill="none"
                stroke={primary}
                strokeWidth="4.2"
              />
              <circle
                cx="60"
                cy="60"
                r="53.5"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="1.8"
              />
              {[0, 90, 180, 270].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 60 60)`}>
                  <path
                    d="M54 6 L66 6 L64 14 L60 17 L56 14 Z"
                    fill="#f59e0b"
                    stroke="#78350f"
                    strokeWidth="0.8"
                  />
                  <circle cx="60" cy="10.5" r="2.2" fill={primary} />
                </g>
              ))}
            </g>
          )}

          {frame === "lich_phylactery" && (
            <g>
              <circle
                cx="60"
                cy="60"
                r="49"
                fill="none"
                stroke={primary}
                strokeWidth="3.2"
              />
              <g className="profile-frame-spin" style={{ transformOrigin: "60px 60px" }}>
                <circle
                  cx="60"
                  cy="60"
                  r="54"
                  fill="none"
                  stroke={primary}
                  strokeWidth="1.6"
                  strokeDasharray="4 6"
                />
                {[0, 72, 144, 216, 288].map((deg) => (
                  <polygon
                    key={deg}
                    points="60,1 63.5,8 60,15 56.5,8"
                    fill="#1a2e05"
                    stroke={primary}
                    strokeWidth="1.2"
                    transform={`rotate(${deg} 60 60)`}
                  />
                ))}
              </g>
            </g>
          )}
        </svg>
      )}
    </div>
  );
}
