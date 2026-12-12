"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Link2,
  MapPin,
  Maximize2,
  Plus,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import {
  getCategoryBadgeStyle,
  PIN_TYPES,
} from "@/lib/data/infobox-templates";
import type {
  CustomInfoboxField,
  InfoboxGalleryImage,
  MapPin as MapPinType,
  WikiPage,
} from "@/lib/data/types";
import { WikilinkText } from "@/components/wiki/WikilinkText";
import { LightboxModal } from "@/components/wiki/LightboxModal";
import { useWiki } from "@/components/providers/WikiProvider";
import {
  matchesIdentityQuery,
  normalizeTagSearch,
} from "@/lib/tags/tag-autocomplete";

interface InfoboxCardProps {
  page: WikiPage;
  pages?: WikiPage[];
  linkedPin?: MapPinType | null;
}

export function InfoboxCard({ page, pages = [], linkedPin }: InfoboxCardProps) {
  const { pins, updatePin, getCategory } = useWiki();
  const [pinPickerOpen, setPinPickerOpen] = useState(false);
  const [pinSearch, setPinSearch] = useState("");
  const [linkingPinId, setLinkingPinId] = useState<string | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());

  const infoboxImages = useMemo(() => {
    const imgs: { label: string; url: string }[] = [];
    if (page.cover_image_url) {
      imgs.push({ label: "Principal", url: page.cover_image_url });
    }
    const extra = Array.isArray(page.infobox_data?.gallery_images)
      ? (page.infobox_data.gallery_images as InfoboxGalleryImage[])
      : [];
    for (const item of extra) {
      if (item?.url?.trim() && item.url.trim() !== page.cover_image_url) {
        imgs.push({
          label: item.label?.trim() || `Imagem ${imgs.length + 1}`,
          url: item.url.trim(),
        });
      }
    }
    return imgs;
  }, [page.cover_image_url, page.infobox_data?.gallery_images]);

  const safeImageIdx = Math.min(activeImageIndex, Math.max(0, infoboxImages.length - 1));
  const activeImage = infoboxImages[safeImageIdx] ?? null;

  const customSections = useMemo(() => {
    const rawFields = Array.isArray(page.infobox_data?.custom_fields)
      ? (page.infobox_data.custom_fields as CustomInfoboxField[])
      : [];

    const groups: { title: string | null; rows: CustomInfoboxField[] }[] = [
      { title: null, rows: [] },
    ];

    for (const row of rawFields) {
      if (!row?.label?.trim()) continue;
      if (row.value === "__section__") {
        groups.push({ title: row.label.trim(), rows: [] });
      } else if (row.value?.trim()) {
        groups[groups.length - 1].rows.push(row);
      }
    }

    return groups.filter((g) => g.title !== null || g.rows.length > 0);
  }, [page.infobox_data?.custom_fields]);

  const toggleSection = (title: string) => {
    setCollapsedSections((prev) => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });
  };

  const meta = getCategory(page.category);
  const templateFieldKeys = useMemo(
    () => new Set(meta.fields.map((f) => f.key)),
    [meta.fields]
  );

  const entries = useMemo(() => {
    const fromTemplate = meta.fields
      .map((f) => ({
        label: f.label,
        value: page.infobox_data?.[f.key],
      }))
      .filter((item): item is { label: string; value: string } =>
        Boolean(typeof item.value === "string" && item.value.trim())
      );

    // Preserva a visualização de campos preenchidos mesmo se a categoria tiver sido excluída ("Sem categoria")
    const extraStored = Object.entries(page.infobox_data ?? {})
      .filter(
        ([k, v]) =>
          k !== "custom_fields" &&
          !k.startsWith("__") &&
          !templateFieldKeys.has(k) &&
          typeof v === "string" &&
          v.trim().length > 0
      )
      .map(([k, v]) => ({
        label: k.replace(/_/g, " "),
        value: v as string,
      }));

    return [...fromTemplate, ...extraStored];
  }, [meta.fields, page.infobox_data, templateFieldKeys]);

  const customFields = Array.isArray(page.infobox_data?.custom_fields)
    ? page.infobox_data.custom_fields.filter((c) => c.label.trim() && c.value.trim())
    : [];

  const pagesById = useMemo(
    () => new Map(pages.map((p) => [p.id, p])),
    [pages]
  );

  const availablePins = useMemo(() => {
    const normQ = normalizeTagSearch(pinSearch);
    return [...pins]
      .filter((pin) => {
        if (!normQ) return true;
        const linkedTitle = pin.page_id ? pagesById.get(pin.page_id)?.title ?? "" : "";
        return matchesIdentityQuery(`${pin.label} ${linkedTitle}`, pinSearch);
      })
      .sort((a, b) => {
        // Prioriza pins ainda sem vínculo com nenhuma página
        const aUnlinked = a.page_id ? 1 : 0;
        const bUnlinked = b.page_id ? 1 : 0;
        if (aUnlinked !== bUnlinked) return aUnlinked - bUnlinked;
        return a.label.localeCompare(b.label, "pt-BR");
      });
  }, [pins, pinSearch, pagesById]);

  const handleLinkExistingPin = async (pin: MapPinType) => {
    setLinkingPinId(pin.id);
    try {
      await updatePin(pin.id, { page_id: page.id });
      setPinPickerOpen(false);
      setPinSearch("");
    } finally {
      setLinkingPinId(null);
    }
  };

  return (
    <aside
      className="overflow-hidden rounded-xl border shadow-sm"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      <div
        className="flex items-center justify-between gap-2 border-b px-4 py-2.5"
        style={{
          backgroundColor: "var(--bg-elevated)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <span className="font-display truncate text-sm font-bold">{page.title}</span>
        <span
          className="shrink-0 rounded border px-2 py-0.5 text-[10px] font-semibold uppercase"
          style={getCategoryBadgeStyle(meta.color)}
        >
          {meta.label}
        </span>
      </div>

      {activeImage && (
        <div className="border-b bg-black/20" style={{ borderColor: "var(--border-subtle)" }}>
          {infoboxImages.length > 1 && (
            <div
              className="flex items-center gap-1 overflow-x-auto border-b px-2 pt-1.5"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            >
              {infoboxImages.map((img, idx) => (
                <button
                  key={`${img.label}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  className={`shrink-0 whitespace-nowrap rounded-t border-x border-t px-2.5 py-1 text-[11px] font-medium transition ${
                    idx === safeImageIdx
                      ? "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-amber-400"
                      : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {img.label}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => setLightboxIndex(safeImageIdx)}
            className="group relative flex w-full items-center justify-center overflow-hidden bg-black/30 text-left"
            title="Clique para ampliar imagem"
          >
            {/* Fundo desfocado sutil para evitar barras vazias em retratos verticais */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeImage.url}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-xl"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeImage.url}
              alt={activeImage.label || page.title}
              className="relative z-10 max-h-96 w-full object-contain"
            />
            <span className="absolute right-2 top-2 z-20 rounded-md bg-black/60 p-1 text-white opacity-0 transition group-hover:opacity-100">
              <Maximize2 className="h-3 w-3" />
            </span>
          </button>
        </div>
      )}

      {page.is_spoiler && (
        <div className="flex items-center gap-2 border-b bg-rose-500/10 px-4 py-2 text-xs text-rose-400" style={{ borderColor: "var(--border-subtle)" }}>
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          <span>Conteúdo Spoiler Restrito</span>
        </div>
      )}

      <div className="divide-y text-xs" style={{ borderColor: "var(--border-subtle)" }}>
        {entries.length === 0 && customSections.length === 0 ? (
          <div className="px-4 py-3 text-[var(--text-muted)]">
            Sem ficha técnica preenchida.
          </div>
        ) : (
          <>
            {entries.map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-5 gap-2 px-4 py-2"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <span className="col-span-2 font-semibold text-[var(--text-muted)]">
                  {row.label}
                </span>
                <span className="col-span-3 text-[var(--text-primary)]">
                  <WikilinkText text={row.value} pages={pages} />
                </span>
              </div>
            ))}
            {customSections.map((group, gIdx) => {
              const isCollapsed = group.title
                ? collapsedSections.has(group.title)
                : false;
              return (
                <React.Fragment key={`${group.title ?? "extra"}-${gIdx}`}>
                  {group.title && (
                    <button
                      type="button"
                      onClick={() => toggleSection(group.title!)}
                      className="flex w-full items-center justify-between px-4 py-1.5 text-left text-[11px] font-bold uppercase tracking-wider text-amber-400 transition hover:bg-[var(--bg-hover)]"
                      style={{ backgroundColor: "var(--bg-elevated)" }}
                    >
                      <span>{group.title}</span>
                      {isCollapsed ? (
                        <ChevronRight className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                  {!isCollapsed &&
                    group.rows.map((row, idx) => (
                      <div
                        key={`${row.label}-${idx}`}
                        className="grid grid-cols-5 gap-2 px-4 py-2"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <span className="col-span-2 font-semibold text-[var(--text-muted)]">
                          {row.label}
                        </span>
                        <span className="col-span-3 text-[var(--text-primary)]">
                          <WikilinkText text={row.value} pages={pages} />
                        </span>
                      </div>
                    ))}
                </React.Fragment>
              );
            })}
          </>
        )}
      </div>

      {linkedPin ? (
        <div
          className="border-t p-3"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <Link
            href={`/map?pin=${linkedPin.id}`}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-400 transition hover:bg-amber-500/25"
          >
            <MapPin className="h-3.5 w-3.5" />
            Ver &ldquo;{linkedPin.label}&rdquo; no Mapa
          </Link>
        </div>
      ) : (
        page.category === "location" && (
          <div
            className="border-t p-3"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            {!pinPickerOpen ? (
              <button
                type="button"
                onClick={() => setPinPickerOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-amber-400"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <MapPin className="h-3.5 w-3.5 text-amber-500" />
                Marcar este local no Mapa
              </button>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Vincular ao Mapa
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPinPickerOpen(false);
                      setPinSearch("");
                    }}
                    className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                    aria-label="Fechar seleção de pin"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <Link
                  href={`/map?createForPage=${page.id}`}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-amber-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Criar novo pin no Mapa
                </Link>

                {pins.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Ou selecione um pin já existente:
                    </div>
                    <div
                      className="flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <Search className="h-3 w-3 shrink-0 text-[var(--text-muted)]" />
                      <input
                        value={pinSearch}
                        onChange={(e) => setPinSearch(e.target.value)}
                        placeholder="Filtrar pins existentes..."
                        className="w-full bg-transparent text-xs outline-none"
                      />
                    </div>

                    <div
                      className="max-h-40 space-y-1 overflow-y-auto rounded-lg border p-1"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      {availablePins.length === 0 ? (
                        <div className="px-2 py-2 text-center text-[11px] text-[var(--text-muted)]">
                          Nenhum pin encontrado.
                        </div>
                      ) : (
                        availablePins.map((pin) => {
                          const currentLinked = pin.page_id
                            ? pagesById.get(pin.page_id)
                            : null;
                          const isSaving = linkingPinId === pin.id;
                          return (
                            <button
                              key={pin.id}
                              type="button"
                              disabled={Boolean(linkingPinId)}
                              onClick={() => handleLinkExistingPin(pin)}
                              className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition hover:bg-[var(--bg-hover)] disabled:opacity-50"
                            >
                              <span className="flex min-w-0 items-center gap-1.5">
                                <span
                                  className="shrink-0 text-xs"
                                  style={{ color: pin.color }}
                                >
                                  {PIN_TYPES[pin.pin_type].symbol}
                                </span>
                                <span className="truncate font-medium">
                                  {pin.label}
                                </span>
                              </span>
                              <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-[var(--text-muted)]">
                                {isSaving ? (
                                  "..."
                                ) : currentLinked ? (
                                  <>
                                    <Link2 className="h-2.5 w-2.5 text-amber-400" />
                                    <span className="max-w-[75px] truncate">
                                      {currentLinked.title}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Check className="h-2.5 w-2.5 text-emerald-400" />
                                    <span>Livre</span>
                                  </>
                                )}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )
      )}
      <LightboxModal
        items={infoboxImages.map((img) => ({ url: img.url, caption: img.label }))}
        activeIndex={lightboxIndex}
        pages={pages}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={setLightboxIndex}
      />
    </aside>
  );
}
