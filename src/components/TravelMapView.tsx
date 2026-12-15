"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type L from "leaflet";
import {
  ArrowRight,
  Calendar,
  Compass,
  Globe,
  Images,
  MapPin,
  X,
} from "lucide-react";
import { useMemories } from "@/context/MemoryContext";
import { formatVietnameseDate } from "@/lib/exif";

interface TravelMapViewProps {
  focusedAlbumId?: string | null;
  onOpenAlbum: (albumId: string) => void;
}

export function TravelMapView({
  focusedAlbumId,
  onOpenAlbum,
}: TravelMapViewProps) {
  const { albums, allTags, getAlbumCover, getAlbumPhotos } = useMemories();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(
    focusedAlbumId || null
  );
  const [activeTag, setActiveTag] = useState<string | null>(null);

  const filteredAlbums = useMemo(() => {
    if (!activeTag) return albums;
    return albums.filter((a) => a.tags.includes(activeTag));
  }, [albums, activeTag]);

  const selectedAlbum = useMemo(
    () => albums.find((a) => a.id === selectedAlbumId) || null,
    [albums, selectedAlbumId]
  );

  // Sync focusedAlbumId when user jumps from Home/Album
  useEffect(() => {
    if (focusedAlbumId) {
      setSelectedAlbumId(focusedAlbumId);
    }
  }, [focusedAlbumId]);

  // Initialize Leaflet map once
  useEffect(() => {
    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;
    let settleTimer: ReturnType<typeof setTimeout> | null = null;

    async function initMap() {
      if (!mapContainerRef.current || mapRef.current) return;
      const leaflet = (await import("leaflet")).default;
      if (cancelled || !mapContainerRef.current) return;

      const map = leaflet.map(mapContainerRef.current, {
        center: [16.05, 106.8],
        zoom: 6,
        minZoom: 2,
        maxZoom: 18,
        zoomControl: false,
      });

      const cartoLayer = leaflet
        .tileLayer(
          "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
          {
            attribution: "&copy; OpenStreetMap &copy; CARTO",
            subdomains: "abcd",
            maxZoom: 19,
          }
        )
        .addTo(map);

      // Automatic fallback to standard OpenStreetMap if carrier blocks Carto CDN
      let switchedToFallback = false;
      cartoLayer.on("tileerror", () => {
        if (switchedToFallback) return;
        switchedToFallback = true;
        map.removeLayer(cartoLayer);
        leaflet
          .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OpenStreetMap contributors",
            maxZoom: 19,
          })
          .addTo(map);
      });

      leaflet.control.zoom({ position: "bottomright" }).addTo(map);

      const layerGroup = leaflet.layerGroup().addTo(map);
      mapRef.current = map;
      markersLayerRef.current = layerGroup;

      map.on("click", () => {
        setSelectedAlbumId(null);
      });

      // Ensure tiles fill container after CSS entrance animation & mobile viewport resize
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize();
      });
      resizeObserver.observe(mapContainerRef.current);
      settleTimer = setTimeout(() => {
        map.invalidateSize();
      }, 460);
    }

    void initMap();

    return () => {
      cancelled = true;
      if (resizeObserver) resizeObserver.disconnect();
      if (settleTimer) clearTimeout(settleTimer);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markersLayerRef.current = null;
      }
    };
  }, []);

  // Render pins whenever albums / filter / selection changes
  useEffect(() => {
    let cancelled = false;

    async function renderPins() {
      const map = mapRef.current;
      const layer = markersLayerRef.current;
      if (!map || !layer) return;

      const leaflet = (await import("leaflet")).default;
      if (cancelled) return;

      layer.clearLayers();

      for (const album of filteredAlbums) {
        const cover = getAlbumCover(album) || "";
        const count = getAlbumPhotos(album.id).length;
        const isActive = album.id === selectedAlbumId;
        const safeLocation = album.locationName
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;");

        const icon = leaflet.divIcon({
          className: "custom-photo-pin",
          iconSize: [0, 0],
          iconAnchor: [0, 0],
          html: `
            <div class="pin-bubble ${isActive ? "is-active" : ""}">
              <div class="pin-photo-ring">
                ${
                  cover
                    ? `<img src="${cover}" alt="" />`
                    : `<div style="width:100%;height:100%;background:#D9CEBF;"></div>`
                }
              </div>
              <span class="pin-count-badge">${count}</span>
              <span class="pin-label">${safeLocation}</span>
            </div>
          `,
        });

        const marker = leaflet.marker([album.latitude, album.longitude], {
          icon,
          zIndexOffset: isActive ? 500 : 0,
        });

        marker.on("click", (e) => {
          leaflet.DomEvent.stopPropagation(e);
          setSelectedAlbumId(album.id);
          map.flyTo([album.latitude, album.longitude], Math.max(map.getZoom(), 9), {
            duration: 0.7,
          });
        });

        marker.addTo(layer);
      }
    }

    // Small delay ensures map is initialized on first mount
    const timer = setTimeout(() => {
      void renderPins();
    }, 60);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [filteredAlbums, selectedAlbumId, getAlbumCover, getAlbumPhotos]);

  // Fly to focused album if provided
  useEffect(() => {
    if (!focusedAlbumId || !mapRef.current) return;
    const target = albums.find((a) => a.id === focusedAlbumId);
    if (target) {
      mapRef.current.flyTo([target.latitude, target.longitude], 10, {
        duration: 0.8,
      });
    }
  }, [focusedAlbumId, albums]);

  const handleFocusVietnam = () => {
    mapRef.current?.flyTo([16.05, 106.8], 6, { duration: 0.7 });
  };

  const handleFocusWorld = () => {
    mapRef.current?.flyTo([20, 45], 2, { duration: 0.8 });
  };

  return (
    <div className="relative h-[calc(100dvh-136px)] md:h-[calc(100dvh-110px)] min-h-[520px] rounded-[28px] overflow-hidden border border-[#E8E0D4] shadow-[0_12px_36px_rgba(31,27,24,0.08)] bg-[#EDE8DF]">
      {/* Map container */}
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* Top overlay: Header + Tag filters + Quick view toggles */}
      <div className="absolute top-3 left-3 right-3 z-[400] pointer-events-none flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="pointer-events-auto bg-white/92 backdrop-blur-md border border-[#E8E0D4] rounded-2xl px-3.5 py-2 shadow-sm flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#C86446]" />
            <div>
              <p className="text-xs font-semibold text-[#1F1B18] leading-none">
                Bản đồ hành trình
              </p>
              <p className="text-[11px] text-[#6B625B] mt-0.5">
                {filteredAlbums.length} địa điểm đã ghim
              </p>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 bg-white/92 backdrop-blur-md border border-[#E8E0D4] rounded-full p-1 shadow-sm">
            <button
              type="button"
              onClick={handleFocusVietnam}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-[#1F1B18] hover:bg-[#F2ECE1] transition-colors cursor-pointer"
              title="Thu gọn về Việt Nam"
            >
              <Compass className="w-3.5 h-3.5 text-[#C86446]" />
              Việt Nam
            </button>
            <button
              type="button"
              onClick={handleFocusWorld}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-[#6B625B] hover:bg-[#F2ECE1] transition-colors cursor-pointer"
              title="Xem toàn thế giới"
            >
              <Globe className="w-3.5 h-3.5" />
              Thế giới
            </button>
          </div>
        </div>

        {/* Tag pills on map */}
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTag(null)}
            className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-semibold shadow-sm transition-colors cursor-pointer ${
              activeTag === null
                ? "bg-[#1F1B18] text-white"
                : "bg-white/90 text-[#5C534C] hover:bg-white"
            }`}
          >
            Tất cả
          </button>
          {allTags.slice(0, 8).map(({ tag }) => {
            const active = activeTag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => setActiveTag(active ? null : tag)}
                className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-semibold shadow-sm transition-colors cursor-pointer ${
                  active
                    ? "bg-[#C86446] text-white"
                    : "bg-white/90 text-[#5C534C] hover:bg-white"
                }`}
              >
                #{tag}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Sheet Preview when clicking a Pin */}
      {selectedAlbum && (
        <div className="absolute bottom-3 left-3 right-3 md:left-4 md:right-auto md:w-[390px] z-[450] bg-white/96 backdrop-blur-lg border border-[#E8E0D4] rounded-[24px] p-3.5 shadow-[0_16px_40px_rgba(31,27,24,0.2)] animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="flex gap-3.5">
            <div className="w-24 h-24 rounded-2xl overflow-hidden bg-[#EFE9DF] shrink-0">
              {getAlbumCover(selectedAlbum) ? (
                <img
                  src={getAlbumCover(selectedAlbum)}
                  alt={selectedAlbum.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#9A8F85]">
                  <Images className="w-6 h-6" />
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C86446] truncate">
                    <MapPin className="w-3 h-3 shrink-0" />
                    {selectedAlbum.locationName}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedAlbumId(null)}
                    className="p-1 -mr-1 -mt-1 text-[#8A7F76] hover:text-[#1F1B18] cursor-pointer"
                    aria-label="Đóng thẻ xem trước"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <h3 className="font-serif text-base font-semibold text-[#1F1B18] leading-snug line-clamp-1 mt-0.5">
                  {selectedAlbum.title}
                </h3>

                <div className="flex items-center gap-2 text-[11px] text-[#6B625B] mt-1">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {formatVietnameseDate(selectedAlbum.tripDate)}
                  </span>
                  <span>·</span>
                  <span>{getAlbumPhotos(selectedAlbum.id).length} ảnh</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenAlbum(selectedAlbum.id)}
                className="mt-2 inline-flex items-center justify-center gap-1.5 w-full bg-[#1F1B18] hover:bg-[#C86446] text-white text-xs font-semibold py-2 px-3 rounded-xl transition-colors cursor-pointer"
              >
                Mở album chuyến đi
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
