"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Crosshair,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Hash,
  Link2,
  MapPin as MapPinIcon,
  Maximize2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useWiki } from "@/components/providers/WikiProvider";
import { getCategoryBadgeStyle, PIN_TYPES } from "@/lib/data/infobox-templates";
import type { MapPin, PinType } from "@/lib/data/types";
import { canDeleteEntity, canUploadMap } from "@/lib/permissions";
import { MAX_MAP_FILE_SIZE_BYTES, validateImageFile } from "@/lib/media/image-optimizer";
import {
  collectExistingTags,
  filterTagSuggestions,
  normalizeTagSearch,
} from "@/lib/tags/tag-autocomplete";
import { SmartSuggestInput } from "@/components/ui/SmartSuggestInput";
import { WikilinkText } from "@/components/wiki/WikilinkText";

const InteractiveMapCanvas = dynamic(
  () =>
    import("@/components/map/InteractiveMapCanvas").then(
      (mod) => mod.InteractiveMapCanvas
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center text-sm text-[var(--text-muted)]">
        Carregando mapa cartográfico...
      </div>
    ),
  }
);

function MapPageContent() {
  const searchParams = useSearchParams();
  const queryPinId = searchParams.get("pin");
  const createForPageId = searchParams.get("createForPage");

  const {
    currentUser,
    getCategory,
    maps,
    pins,
    pages,
    uploadImageAsset,
    uploadPrimaryMap,
    createPin,
    updatePin,
    softDeletePin,
  } = useWiki();

  const canUpload = canUploadMap(currentUser);
  const canDelete = canDeleteEntity(currentUser);
  const primaryMap = maps.find((m) => m.is_primary) ?? maps[0] ?? null;

  const [search, setSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [filterType, setFilterType] = useState<PinType | "all">("all");
  const [selectedPinId, setSelectedPinId] = useState<string | null>(queryPinId);
  const [addingPinMode, setAddingPinMode] = useState(Boolean(createForPageId));
  const [hidePins, setHidePins] = useState(false);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modal Criar/Editar Pin
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [editingPin, setEditingPin] = useState<MapPin | null>(null);
  const [pinCoords, setPinCoords] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [pinLabel, setPinLabel] = useState("");
  const [pinType, setPinType] = useState<PinType>("city");
  const [pinColor, setPinColor] = useState(PIN_TYPES.city.defaultColor);
  const [pinPageId, setPinPageId] = useState<string>("");
  const [pinDescription, setPinDescription] = useState("");
  const [savingPin, setSavingPin] = useState(false);

  // Modal Upload de Mapa
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [mapName, setMapName] = useState(primaryMap?.name ?? "Mapa do Mundo");
  const [mapDesc, setMapDesc] = useState(primaryMap?.description ?? "");
  const [mapFile, setMapFile] = useState<File | null>(null);
  const [uploadingMap, setUploadingMap] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    if (queryPinId) {
      setSelectedPinId(queryPinId);
    }
  }, [queryPinId]);

  useEffect(() => {
    if (createForPageId) {
      setAddingPinMode(true);
    }
  }, [createForPageId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && addingPinMode) {
        setAddingPinMode(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [addingPinMode]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage((prev) => (prev === msg ? null : prev)), 3000);
  };

  const pagesById = useMemo(
    () => new Map(pages.map((p) => [p.id, p])),
    [pages]
  );

  const preselectedPage = createForPageId ? pagesById.get(createForPageId) ?? null : null;

  const allExistingTags = useMemo(() => collectExistingTags(pages), [pages]);

  const mapTagSuggestions = useMemo(
    () =>
      filterTagSuggestions(allExistingTags, search, {
        limit: allExistingTags.length || 200,
      }),
    [allExistingTags, search]
  );

  const filteredPins = useMemo(() => {
    const rawQ = search.trim();
    const isTagOnly = rawQ.startsWith("#");
    const normQ = normalizeTagSearch(rawQ);
    return pins.filter((pin) => {
      if (primaryMap && pin.map_id !== primaryMap.id) return false;
      if (filterType !== "all" && pin.pin_type !== filterType) return false;
      if (normQ) {
        const linked = pin.page_id ? pagesById.get(pin.page_id) : null;
        if (isTagOnly) {
          const hasTag = (linked?.tags ?? []).some((t) =>
            normalizeTagSearch(t).includes(normQ)
          );
          if (!hasTag) return false;
        } else {
          const hay = normalizeTagSearch(
            `${pin.label} ${pin.short_description} ${linked?.title ?? ""} ${(linked?.tags ?? []).join(" ")}`
          );
          if (!hay.includes(normQ)) return false;
        }
      }
      return true;
    });
  }, [pins, primaryMap, filterType, search, pagesById]);

  const selectedPin = useMemo(
    () => pins.find((p) => p.id === selectedPinId) ?? null,
    [pins, selectedPinId]
  );

  const selectedLinkedPage = useMemo(
    () => (selectedPin?.page_id ? pagesById.get(selectedPin.page_id) ?? null : null),
    [pagesById, selectedPin]
  );

  const handlePickCoordinate = (x: number, y: number) => {
    setAddingPinMode(false);
    setEditingPin(null);
    setPinCoords({ x, y });
    setPinLabel(preselectedPage?.title ?? "");
    setPinType("city");
    setPinColor(PIN_TYPES.city.defaultColor);
    setPinPageId(preselectedPage?.id ?? "");
    setPinDescription(preselectedPage?.summary ?? "");
    setPinModalOpen(true);
  };

  const openEditPinModal = (pin: MapPin) => {
    setEditingPin(pin);
    setPinCoords({ x: pin.x, y: pin.y });
    setPinLabel(pin.label);
    setPinType(pin.pin_type);
    setPinColor(pin.color);
    setPinPageId(pin.page_id ?? "");
    setPinDescription(pin.short_description);
    setPinModalOpen(true);
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!primaryMap || !pinLabel.trim()) return;
    setSavingPin(true);
    try {
      if (editingPin) {
        await updatePin(editingPin.id, {
          label: pinLabel.trim(),
          pin_type: pinType,
          color: pinColor,
          page_id: pinPageId || null,
          short_description: pinDescription.trim(),
        });
        showToast(`Pin "${pinLabel.trim()}" atualizado.`);
      } else {
        const created = await createPin({
          map_id: primaryMap.id,
          page_id: pinPageId || null,
          label: pinLabel.trim(),
          pin_type: pinType,
          x: pinCoords.x,
          y: pinCoords.y,
          short_description: pinDescription.trim(),
          color: pinColor,
        });
        setSelectedPinId(created.id);
        showToast(`Pin "${created.label}" adicionado ao mapa.`);
      }
      setPinModalOpen(false);
    } finally {
      setSavingPin(false);
    }
  };

  const handleDeletePin = async (pin: MapPin) => {
    if (!confirm(`Remover o pin "${pin.label}" do mapa?`)) return;
    await softDeletePin(pin.id);
    if (selectedPinId === pin.id) setSelectedPinId(null);
    showToast(`Pin "${pin.label}" movido para a lixeira.`);
  };

  const handleMapUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mapFile) {
      setMapError("Selecione uma imagem PNG, JPG ou WebP.");
      return;
    }
    const validationErr = validateImageFile(mapFile, MAX_MAP_FILE_SIZE_BYTES);
    if (validationErr) {
      setMapError(validationErr);
      return;
    }
    setMapError(null);
    setUploadingMap(true);
    try {
      const uploaded = await uploadImageAsset(mapFile, "maps");
      await uploadPrimaryMap({
        name: mapName.trim() || "Mapa do Mundo",
        description: mapDesc.trim(),
        imageUrl: uploaded.url,
        width: uploaded.width,
        height: uploaded.height,
      });
      setMapModalOpen(false);
      setMapFile(null);
    } catch (err) {
      setMapError(err instanceof Error ? err.message : "Erro ao enviar mapa.");
    } finally {
      setUploadingMap(false);
    }
  };

  return (
    <div className="relative isolate z-0 h-[calc(100vh-3.5rem)] w-full overflow-hidden">
      {/* HUD Superior Flutuante */}
      <div className="pointer-events-none absolute left-3 right-3 top-3 z-[450] flex flex-wrap items-center justify-between gap-2">
        <div
          className="pointer-events-auto relative flex flex-wrap items-center gap-2 rounded-xl border p-2 shadow-xl backdrop-blur-md"
          style={{
            backgroundColor: "color-mix(in srgb, var(--bg-surface) 90%, transparent)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="relative">
            <div className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-canvas)" }}>
              <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                value={search}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar local no mapa..."
                className="w-36 bg-transparent outline-none sm:w-48"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {searchFocused && search.trim().length > 0 && (
              <div
                className="absolute left-0 right-0 top-full z-[460] mt-1 max-h-64 overflow-y-auto rounded-xl border p-1 shadow-2xl"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                {mapTagSuggestions.length > 0 && (
                  <div
                    className="mb-1 border-b px-2 py-1.5"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Sugestões de tags
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {mapTagSuggestions.map((item) => (
                        <button
                          key={item.tag}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setSearch(`#${item.tag}`);
                          }}
                          className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium text-amber-400 hover:bg-[var(--accent-soft)]"
                          style={{
                            backgroundColor: "var(--bg-canvas)",
                            borderColor: "var(--border-subtle)",
                          }}
                        >
                          <Hash className="h-2.5 w-2.5" />
                          <span className="max-w-[140px] truncate">{item.tag}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {filteredPins.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-[var(--text-muted)]">
                    Nenhum local encontrado.
                  </div>
                ) : (
                  filteredPins.map((pin) => (
                    <button
                      key={pin.id}
                      type="button"
                      onMouseDown={() => {
                        setSelectedPinId(pin.id);
                        setSearchFocused(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-[var(--bg-hover)]"
                    >
                      <span>{PIN_TYPES[pin.pin_type].symbol}</span>
                      <span className="truncate font-medium">{pin.label}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as PinType | "all")}
            className="rounded-lg border px-2.5 py-1.5 text-xs outline-none"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <option value="all">Todos os tipos ({pins.length})</option>
            {(Object.keys(PIN_TYPES) as PinType[]).map((typeId) => (
              <option key={typeId} value={typeId}>
                {PIN_TYPES[typeId].symbol} {PIN_TYPES[typeId].label}
              </option>
            ))}
          </select>

          {primaryMap && (
            <button
              type="button"
              onClick={() => setFitTrigger((n) => n + 1)}
              className="rounded-lg border p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              style={{ borderColor: "var(--border-subtle)" }}
              title="Centralizar mapa na tela"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          {primaryMap && (
            <button
              onClick={() => setAddingPinMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold shadow-lg transition ${
                addingPinMode
                  ? "bg-emerald-600 text-white ring-2 ring-emerald-300"
                  : "bg-amber-600 text-white hover:bg-amber-500"
              }`}
            >
              {addingPinMode ? (
                <>
                  <Crosshair className="h-4 w-4 animate-pulse" />
                  Clique no mapa para marcar...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Adicionar Pin
                </>
              )}
            </button>
          )}

          {canUpload && (
            <button
              onClick={() => {
                setMapName(primaryMap?.name ?? "Mapa do Mundo");
                setMapDesc(primaryMap?.description ?? "");
                setMapModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium shadow-lg backdrop-blur-md hover:bg-[var(--bg-hover)]"
              style={{
                backgroundColor: "color-mix(in srgb, var(--bg-surface) 90%, transparent)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <Upload className="h-3.5 w-3.5 text-amber-500" />
              {primaryMap ? "Trocar Mapa" : "Subir Mapa Base"}
            </button>
          )}
        </div>
      </div>

      {/* Faixa de Instrução no Modo Adicionar Pin */}
      {addingPinMode && primaryMap && (
        <div className="pointer-events-none absolute left-1/2 top-20 z-[450] -translate-x-1/2">
          <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-emerald-400/50 bg-emerald-950/90 px-4 py-2 text-xs text-emerald-100 shadow-2xl backdrop-blur-md">
            <Crosshair className="h-4 w-4 animate-pulse text-emerald-400" />
            <span>
              {preselectedPage
                ? `Clique no mapa para criar um pin ou clique em um pin existente para vincular: ${preselectedPage.title}`
                : "Clique em qualquer ponto do mapa para posicionar o novo pin"}
            </span>
            <button
              type="button"
              onClick={() => setAddingPinMode(false)}
              className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold hover:bg-white/20"
            >
              Cancelar (ESC)
            </button>
          </div>
        </div>
      )}

      {/* Toast discreto */}
      {toastMessage && (
        <div className="pointer-events-none absolute bottom-16 right-4 z-[460] rounded-xl border border-emerald-500/40 bg-emerald-950/90 px-4 py-2 text-xs font-medium text-emerald-200 shadow-xl">
          {toastMessage}
        </div>
      )}

      {/* Canvas Leaflet */}
      {primaryMap ? (
        <InteractiveMapCanvas
          map={primaryMap}
          pins={hidePins ? [] : filteredPins}
          selectedPinId={hidePins ? null : selectedPinId}
          addingPinMode={addingPinMode}
          fitTrigger={fitTrigger}
          onSelectPin={(pin) => {
            setSelectedPinId(pin.id);
            if (addingPinMode && preselectedPage) {
              setAddingPinMode(false);
            }
          }}
          onPickCoordinate={handlePickCoordinate}
        />
      ) : (
        <div className="flex h-full flex-col items-center justify-center p-6 text-center">
          <MapPinIcon className="mb-3 h-10 w-10 text-amber-500" />
          <h2 className="font-display text-xl font-bold">Nenhum Mapa Base Enviado</h2>
          <p className="mt-1 max-w-md text-xs text-[var(--text-muted)]">
            Um Mestre ou Administrador precisa enviar uma imagem comum (PNG, JPG ou WebP) para servir como mapa interativo do mundo.
          </p>
        </div>
      )}

      {/* Botão flutuante no canto inferior direito para ocultar/mostrar pins */}
      {primaryMap && (
        <button
          type="button"
          onClick={() => {
            setHidePins((prev) => {
              const next = !prev;
              if (next) setSelectedPinId(null);
              return next;
            });
          }}
          className={`absolute bottom-4 right-4 z-[450] inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium shadow-xl backdrop-blur-md transition ${
            hidePins
              ? "border-amber-500/50 bg-amber-500/20 text-amber-300 hover:bg-amber-500/30"
              : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          }`}
          style={
            hidePins
              ? undefined
              : {
                  backgroundColor:
                    "color-mix(in srgb, var(--bg-surface) 90%, transparent)",
                  borderColor: "var(--border-subtle)",
                }
          }
          title={hidePins ? "Mostrar pins no mapa" : "Ocultar todos os pins do mapa"}
        >
          {hidePins ? (
            <>
              <Eye className="h-3.5 w-3.5" />
              Mostrar Pins
            </>
          ) : (
            <>
              <EyeOff className="h-3.5 w-3.5" />
              Ocultar Pins
            </>
          )}
        </button>
      )}

      {/* Card Flutuante do Pin Selecionado */}
      {selectedPin && !hidePins && (
        <div
          className="absolute bottom-4 left-4 right-4 z-[450] max-w-md rounded-2xl border p-4 shadow-2xl backdrop-blur-md sm:right-auto sm:w-96"
          style={{
            backgroundColor: "color-mix(in srgb, var(--bg-surface) 95%, transparent)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                {PIN_TYPES[selectedPin.pin_type].symbol}{" "}
                {PIN_TYPES[selectedPin.pin_type].label}
              </span>
              <h3 className="font-display text-lg font-bold">{selectedPin.label}</h3>
            </div>
            <button
              onClick={() => setSelectedPinId(null)}
              className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {selectedLinkedPage?.cover_image_url && (
            <div className="mt-2 overflow-hidden rounded-lg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedLinkedPage.cover_image_url}
                alt={selectedLinkedPage.title}
                className="h-32 w-full object-cover"
              />
            </div>
          )}

          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            {selectedPin.short_description || selectedLinkedPage?.summary ? (
              <WikilinkText
                text={
                  selectedPin.short_description ||
                  selectedLinkedPage?.summary ||
                  ""
                }
                pages={pages}
              />
            ) : (
              "Sem descrição rápida."
            )}
          </p>

          {selectedLinkedPage && (
            <div
              className="mt-3 rounded-lg border p-2.5 text-[11px]"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--text-muted)]">
                  Página vinculada:
                </span>
                <span
                  className="rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                  style={getCategoryBadgeStyle(
                    getCategory(selectedLinkedPage.category).color
                  )}
                >
                  {getCategory(selectedLinkedPage.category).label}
                </span>
              </div>
              {selectedLinkedPage.infobox_data?.ruler && (
                <div className="mt-1 text-[var(--text-secondary)]">
                  <strong>Líder:</strong> {selectedLinkedPage.infobox_data.ruler}
                </div>
              )}
              {selectedLinkedPage.infobox_data?.population && (
                <div className="text-[var(--text-secondary)]">
                  <strong>População:</strong> {selectedLinkedPage.infobox_data.population}
                </div>
              )}
            </div>
          )}

          {preselectedPage && selectedPin.page_id !== preselectedPage.id && (
            <button
              type="button"
              onClick={async () => {
                await updatePin(selectedPin.id, { page_id: preselectedPage.id });
                showToast(
                  `Pin "${selectedPin.label}" vinculado a "${preselectedPage.title}".`
                );
              }}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
            >
              <Link2 className="h-3.5 w-3.5" />
              Vincular este pin a &ldquo;{preselectedPage.title}&rdquo;
            </button>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            {selectedLinkedPage ? (
              <Link
                href={`/wiki/${selectedLinkedPage.slug}`}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-500"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Abrir Página da Wiki
              </Link>
            ) : (
              <Link
                href={`/wiki/new?title=${encodeURIComponent(selectedPin.label)}`}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium hover:bg-[var(--bg-hover)]"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <Plus className="h-3.5 w-3.5 text-amber-500" />
                Criar Página para este Local
              </Link>
            )}

            <button
              onClick={() => openEditPinModal(selectedPin)}
              className="rounded-lg border p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              style={{ borderColor: "var(--border-subtle)" }}
              title="Editar Pin"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>

            {canDelete && (
              <button
                onClick={() => void handleDeletePin(selectedPin)}
                className="rounded-lg border border-rose-500/30 p-2 text-rose-400 hover:bg-rose-500/10"
                title="Excluir Pin"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Modal Criar/Editar Pin */}
      {pinModalOpen && (
        <div
          className="fixed inset-0 z-[500] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setPinModalOpen(false)}
        >
          <form
            onSubmit={handleSavePin}
            className="w-full max-w-md space-y-4 rounded-2xl border p-5 shadow-2xl"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                {editingPin ? "Editar Pin no Mapa" : "Novo Pin no Mapa"}
              </h3>
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                className="rounded p-1 hover:bg-[var(--bg-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                Nome do Local *
              </label>
              <SmartSuggestInput
                required
                value={pinLabel}
                onChange={setPinLabel}
                pages={pages}
                enableWikilinks={false}
                enableHashTags={false}
                suggestPagesInPlain
                suggestExistingTagsInPlain
                placeholder="Nome do local"
                className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                  Tipo de Marcador
                </label>
                <select
                  value={pinType}
                  onChange={(e) => {
                    const nextType = e.target.value as PinType;
                    setPinType(nextType);
                    setPinColor(PIN_TYPES[nextType].defaultColor);
                  }}
                  className="w-full rounded-lg border px-2.5 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  {(Object.keys(PIN_TYPES) as PinType[]).map((t) => (
                    <option key={t} value={t}>
                      {PIN_TYPES[t].symbol} {PIN_TYPES[t].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                  Cor do Pin
                </label>
                <input
                  type="color"
                  value={pinColor}
                  onChange={(e) => setPinColor(e.target.value)}
                  className="h-9 w-full cursor-pointer rounded-lg border p-1"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                Vincular a uma Página da Wiki (opcional)
              </label>
              <select
                value={pinPageId}
                onChange={(e) => {
                  const id = e.target.value;
                  setPinPageId(id);
                  if (id && !pinLabel) {
                    const p = pagesById.get(id);
                    if (p) setPinLabel(p.title);
                  }
                }}
                className="w-full rounded-lg border px-2.5 py-2 text-xs outline-none"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <option value="">Sem vínculo ainda</option>
                {pages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({getCategory(p.category).label})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                Descrição Rápida (aceita [[links]])
              </label>
              <SmartSuggestInput
                multiline
                rows={3}
                value={pinDescription}
                onChange={setPinDescription}
                pages={pages}
                enableWikilinks
                enableHashTags
                placeholder="Breve resumo exibido ao clicar no pin... Use [[página]] para citar links."
                className="w-full rounded-lg border px-3 py-2 text-xs outline-none focus:border-amber-500"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>

            <div className="flex items-center justify-between pt-1 text-[11px] text-[var(--text-muted)]">
              <span>
                Coordenadas: ({pinCoords.x}, {pinCoords.y})
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPinModalOpen(false)}
                  className="rounded-lg border px-3 py-1.5 text-xs hover:bg-[var(--bg-hover)]"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPin}
                  className="rounded-lg bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
                >
                  {savingPin ? "Salvando..." : "Salvar Pin"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modal Upload de Mapa Base (GM/Admin) */}
      {mapModalOpen && (
        <div
          className="fixed inset-0 z-[500] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setMapModalOpen(false)}
        >
          <form
            onSubmit={handleMapUploadSubmit}
            className="w-full max-w-md space-y-4 rounded-2xl border p-5 shadow-2xl"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                Subir / Atualizar Mapa Base
              </h3>
              <button
                type="button"
                onClick={() => setMapModalOpen(false)}
                className="rounded p-1 hover:bg-[var(--bg-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-[var(--text-muted)]">
              Envie qualquer imagem comum (PNG, JPG ou WebP até 10 MB). Ela será otimizada automaticamente para WebP.
            </p>

            {mapError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {mapError}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                Nome do Mapa
              </label>
              <input
                required
                value={mapName}
                onChange={(e) => setMapName(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                Descrição
              </label>
              <input
                value={mapDesc}
                onChange={(e) => setMapDesc(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-amber-500"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                Arquivo de Imagem *
              </label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setMapFile(e.target.files?.[0] ?? null)}
                className="w-full rounded-lg border p-2 text-xs"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMapModalOpen(false)}
                className="rounded-lg border px-3 py-1.5 text-xs hover:bg-[var(--bg-hover)]"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={uploadingMap}
                className="rounded-lg bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
              >
                {uploadingMap ? "Otimizando e enviando..." : "Salvar Mapa"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function MapPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-[var(--text-muted)]">
          Carregando mapa...
        </div>
      }
    >
      <MapPageContent />
    </Suspense>
  );
}
