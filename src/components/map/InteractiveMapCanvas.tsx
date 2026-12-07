"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { MapPin, WikiMap } from "@/lib/data/types";
import { PIN_TYPES } from "@/lib/data/infobox-templates";

interface InteractiveMapCanvasProps {
  map: WikiMap;
  pins: MapPin[];
  selectedPinId: string | null;
  addingPinMode: boolean;
  fitTrigger?: number;
  onSelectPin: (pin: MapPin) => void;
  onPickCoordinate: (x: number, y: number) => void;
}

export function InteractiveMapCanvas({
  map,
  pins,
  selectedPinId,
  addingPinMode,
  fitTrigger = 0,
  onSelectPin,
  onPickCoordinate,
}: InteractiveMapCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const overlayRef = useRef<L.ImageOverlay | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const addingModeRef = useRef(addingPinMode);
  addingModeRef.current = addingPinMode;

  const onPickRef = useRef(onPickCoordinate);
  onPickRef.current = onPickCoordinate;

  const onSelectRef = useRef(onSelectPin);
  onSelectRef.current = onSelectPin;

  // Initialize Leaflet map instance (containerRef mantém className estático para nunca apagar .leaflet-container)
  useEffect(() => {
    if (!containerRef.current || leafletMapRef.current) return;

    const bounds: L.LatLngBoundsExpression = [
      [0, 0],
      [map.height, map.width],
    ];

    const instance = L.map(containerRef.current, {
      crs: L.CRS.Simple,
      minZoom: -4,
      maxZoom: 3,
      zoomSnap: 0.25,
      attributionControl: false,
    });

    const overlay = L.imageOverlay(map.image_url, bounds).addTo(instance);
    instance.fitBounds(bounds);

    const markersLayer = L.layerGroup().addTo(instance);

    instance.on("click", (ev: L.LeafletMouseEvent) => {
      if (!addingModeRef.current) return;
      const x = Math.max(0, Math.min(map.width, Math.round(ev.latlng.lng)));
      const y = Math.max(0, Math.min(map.height, Math.round(ev.latlng.lat)));
      onPickRef.current(x, y);
    });

    leafletMapRef.current = instance;
    overlayRef.current = overlay;
    markersLayerRef.current = markersLayer;

    const ro = new ResizeObserver(() => {
      instance.invalidateSize();
    });
    if (wrapperRef.current) {
      ro.observe(wrapperRef.current);
    }

    return () => {
      ro.disconnect();
      instance.remove();
      leafletMapRef.current = null;
      overlayRef.current = null;
      markersLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map.id]);

  // Update map image / dimensions when map is replaced
  useEffect(() => {
    const instance = leafletMapRef.current;
    if (!instance) return;
    const bounds: L.LatLngBoundsExpression = [
      [0, 0],
      [map.height, map.width],
    ];
    if (overlayRef.current) {
      overlayRef.current.remove();
    }
    overlayRef.current = L.imageOverlay(map.image_url, bounds).addTo(instance);
    instance.fitBounds(bounds);
  }, [map.image_url, map.width, map.height]);

  // Centralizar mapa quando fitTrigger incrementar
  useEffect(() => {
    const instance = leafletMapRef.current;
    if (!instance || fitTrigger === 0) return;
    const bounds: L.LatLngBoundsExpression = [
      [0, 0],
      [map.height, map.width],
    ];
    instance.fitBounds(bounds, { animate: true });
  }, [fitTrigger, map.height, map.width]);

  // Sync markers whenever pins or selection change
  useEffect(() => {
    const layer = markersLayerRef.current;
    const instance = leafletMapRef.current;
    if (!layer || !instance) return;

    layer.clearLayers();

    for (const pin of pins) {
      const meta = PIN_TYPES[pin.pin_type];
      const isSelected = pin.id === selectedPinId;
      const color = pin.color || meta.defaultColor;

      const icon = L.divIcon({
        className: "rpg-map-pin",
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        html: `<div style="
          width:30px;height:30px;border-radius:9999px;
          background:${color};
          color:#0c0e13;
          display:flex;align-items:center;justify-content:center;
          font-size:14px;font-weight:700;
          border:${isSelected ? "3px solid #ffffff" : "2px solid #0c0e13"};
          box-shadow:0 4px 12px rgba(0,0,0,0.65);
          transform:${isSelected ? "scale(1.18)" : "scale(1)"};
          transition:transform 0.15s ease;
        ">${meta.symbol}</div>`,
      });

      const marker = L.marker([pin.y, pin.x], { icon });
      marker.bindTooltip(pin.label, {
        direction: "top",
        offset: [0, -14],
      });
      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectRef.current(pin);
      });
      marker.addTo(layer);
    }
  }, [pins, selectedPinId]);

  // Center on selected pin when selection changes
  useEffect(() => {
    const instance = leafletMapRef.current;
    if (!instance || !selectedPinId) return;
    const target = pins.find((p) => p.id === selectedPinId);
    if (target) {
      instance.setView([target.y, target.x], Math.max(instance.getZoom(), 0.25), {
        animate: true,
      });
    }
  }, [selectedPinId, pins]);

  return (
    <div
      ref={wrapperRef}
      className={`h-full w-full ${
        addingPinMode ? "[&_.leaflet-container]:!cursor-crosshair" : ""
      }`}
    >
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}
