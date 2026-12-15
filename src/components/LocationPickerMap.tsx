"use client";

import React, { useEffect, useRef } from "react";
import type L from "leaflet";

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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;
    let settleTimer: ReturnType<typeof setTimeout> | null = null;

    async function init() {
      if (!containerRef.current || mapRef.current) return;
      const leaflet = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;

      const map = leaflet.map(containerRef.current, {
        center: [latitude, longitude],
        zoom: 7,
        zoomControl: true,
      });

      const cartoLayer = leaflet
        .tileLayer(
          "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
          {
            attribution: "&copy; OpenStreetMap",
            subdomains: "abcd",
          }
        )
        .addTo(map);

      let switchedToFallback = false;
      cartoLayer.on("tileerror", () => {
        if (switchedToFallback) return;
        switchedToFallback = true;
        map.removeLayer(cartoLayer);
        leaflet
          .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OpenStreetMap",
          })
          .addTo(map);
      });

      const marker = leaflet
        .circleMarker([latitude, longitude], {
          radius: 9,
          color: "#FFFFFF",
          weight: 3,
          fillColor: "#C86446",
          fillOpacity: 1,
        })
        .addTo(map);

      map.on("click", (e) => {
        const lat = Number(e.latlng.lat.toFixed(5));
        const lng = Number(e.latlng.lng.toFixed(5));
        marker.setLatLng([lat, lng]);
        onChange(lat, lng);
      });

      mapRef.current = map;
      markerRef.current = marker;

      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize();
      });
      resizeObserver.observe(containerRef.current);
      settleTimer = setTimeout(() => {
        map.invalidateSize();
      }, 420);
    }

    void init();

    return () => {
      cancelled = true;
      if (resizeObserver) resizeObserver.disconnect();
      if (settleTimer) clearTimeout(settleTimer);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
      mapRef.current.setView([latitude, longitude], Math.max(mapRef.current.getZoom(), 7), {
        animate: true,
      });
    }
  }, [latitude, longitude]);

  return (
    <div className="relative h-44 w-full rounded-2xl overflow-hidden border border-[#E8E0D4]">
      <div ref={containerRef} className="w-full h-full" />
      <div className="absolute bottom-2 left-2 z-[400] bg-black/65 text-white text-[10px] px-2.5 py-1 rounded-full pointer-events-none">
        Chạm lên bản đồ để đổi vị trí ghim
      </div>
    </div>
  );
}
