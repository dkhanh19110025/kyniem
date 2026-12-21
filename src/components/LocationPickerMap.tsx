"use client";

import React, { useEffect, useRef, useState } from "react";
import type L from "leaflet";
import { VietnamLayer, type MapInstance } from "./VietnamLayer";
import { addMapTiles } from "@/lib/mapTiles";
import { useReducedMotion } from "@/lib/useReducedMotion";

interface LocationPickerMapProps {
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
}

export function LocationPickerMap({
  latitude,
  longitude,
  onChange,
}: LocationPickerMapProps) {
  const reduced = useReducedMotion();
  const [ready, setReady] = useState<MapInstance | null>(null);
  const latest = useRef({ latitude, longitude, onChange });
  useEffect(() => {
    latest.current = { latitude, longitude, onChange };
  }, [latitude, longitude, onChange]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;

    async function init() {
      if (!containerRef.current || mapRef.current) return;
      const leaflet = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;

      const { latitude, longitude } = latest.current;
      const map = leaflet.map(containerRef.current, {
        center: [latitude, longitude],
        zoom: 7,
        zoomControl: true,
      });

      addMapTiles(leaflet, map);

      const marker = leaflet
        .circleMarker([latitude, longitude], {
          pane: "markerPane",
          radius: 9,
          color: "#FFFFFF",
          weight: 3,
          fillColor: "var(--color-clay)",
          fillOpacity: 1,
        })
        .addTo(map);

      map.on("click", (e) => {
        const lat = Number(e.latlng.lat.toFixed(5));
        const lng = Number(e.latlng.lng.toFixed(5));
        marker.setLatLng([lat, lng]);
        latest.current.onChange(lat, lng);
      });

      setReady({ map, leaflet });
      mapRef.current = map;
      markerRef.current = marker;

      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize();
      });
      resizeObserver.observe(containerRef.current);
    }

    void init();

    return () => {
      cancelled = true;
      if (resizeObserver) resizeObserver.disconnect();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
      mapRef.current.setView(
        [latitude, longitude],
        Math.max(mapRef.current.getZoom(), 7),
        {
          animate: !reduced,
        }
      );
    }
  }, [latitude, longitude, reduced]);

  return (
    <div className="relative h-44 w-full rounded-2xl overflow-hidden border border-edge">
      <div ref={containerRef} className="w-full h-full" />
      {ready && <VietnamLayer {...ready} />}
      <div className="absolute bottom-2 left-2 z-[400] bg-black/65 text-white text-[10px] px-2.5 py-1 rounded-full pointer-events-none">
        Chạm lên bản đồ để đổi vị trí ghim
      </div>
    </div>
  );
}
