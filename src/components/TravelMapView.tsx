"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type L from "leaflet";
import { addMapTiles } from "@/lib/mapTiles";
import {
  ArrowRight,
  Calendar,
  Compass,
  Globe,
  Images,
  MapPin,
  X,
} from "lucide-react";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { useMemories } from "@/context/MemoryContext";
import { formatVietnameseDate } from "@/lib/exif";

interface TravelMapViewProps {
  focusedAlbumId?: string | null;
  onOpenAlbum: (albumId: string) => void;
}

function showVietnam(map: L.Map, animate: boolean) {
  map.fitBounds(
    [
      [8.4, 102],
      [23.4, 109.5],
    ],
    {
      paddingTopLeft: [24, 170],
      paddingBottomRight: [24, 42],
      maxZoom: 6,
      animate,
    }
  );
}

export function TravelMapView({
  focusedAlbumId,
  onOpenAlbum,
}: TravelMapViewProps) {
  const { albums, allTags, getAlbumCover, getAlbumPhotos } = useMemories();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();
  const [ready, setReady] = useState<{ map: L.Map; leaflet: typeof L } | null>(
    null
  );
  const markers = useRef(new Map<string, L.Marker>());

  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(
    focusedAlbumId || null
  );
  const initialFocus = useRef(
    albums.find((album) => album.id === focusedAlbumId)
  );
  const [activeTag, setActiveTag] = useState<string | null>(null);

  const filteredAlbums = useMemo(() => {
    if (!activeTag) return albums;
    return albums.filter(
      (a) =>
        a.tags.includes(activeTag) ||
        getAlbumPhotos(a.id).some((p) => p.tags.includes(activeTag))
    );
  }, [albums, activeTag, getAlbumPhotos]);

  const selectedAlbum = useMemo(
    () => filteredAlbums.find((a) => a.id === selectedAlbumId) || null,
    [filteredAlbums, selectedAlbumId]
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
    let instance: L.Map | undefined;

    async function initMap() {
      if (!mapContainerRef.current) return;
      const leaflet = (await import("leaflet")).default;
      if (cancelled || !mapContainerRef.current) return;

      const map = leaflet.map(mapContainerRef.current, {
        minZoom: 2,
        maxZoom: 18,
        zoomControl: false,
        zoomSnap: 0.5,
      });

      instance = map;
      const focus = initialFocus.current;
      if (focus)
        map.setView([focus.latitude, focus.longitude], 10, { animate: false });
      else showVietnam(map, false);

      addMapTiles(leaflet, map);

      leaflet.control.zoom({ position: "bottomright" }).addTo(map);

      setReady({ map, leaflet });

      map.on("click", () => {
        setSelectedAlbumId(null);
      });

      // Ensure tiles fill container after CSS entrance animation & mobile viewport resize
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize();
      });
      resizeObserver.observe(mapContainerRef.current);
    }

    void initMap();

    return () => {
      cancelled = true;
      if (resizeObserver) resizeObserver.disconnect();
      instance?.remove();
    };
  }, []);

  // Leaflet loads asynchronously. Build pins only after the map exists.
  useEffect(() => {
    if (!ready) return;
    const { map, leaflet } = ready;
    const layer = leaflet.layerGroup().addTo(map);
    const pins = markers.current;
    for (const album of filteredAlbums) {
      const bubble = leaflet.DomUtil.create("div", "pin-bubble");
      const ring = leaflet.DomUtil.create("div", "pin-photo-ring", bubble);
      const cover = getAlbumCover(album);
      if (cover) {
        const img = document.createElement("img");
        img.src = cover;
        img.alt = "";
        ring.appendChild(img);
      }
      leaflet.DomUtil.create("span", "pin-count-badge", bubble).textContent =
        String(getAlbumPhotos(album.id).length);
      leaflet.DomUtil.create("span", "pin-label", bubble).textContent =
        album.locationName;

      const marker = leaflet
        .marker([album.latitude, album.longitude], {
          title: album.title,
          icon: leaflet.divIcon({
            className: "custom-photo-pin",
            iconSize: [0, 0],
            iconAnchor: [0, 0],
            html: bubble,
          }),
        })
        .addTo(layer);

      marker.on("click", () => {
        setSelectedAlbumId(album.id);
        map.flyTo(marker.getLatLng(), Math.max(map.getZoom(), 9), {
          duration: 0.65,
          animate: !reduced,
        });
      });
      pins.set(album.id, marker);
    }

    return () => {
      layer.remove();
      pins.clear();
    };
  }, [ready, filteredAlbums, getAlbumCover, getAlbumPhotos, reduced]);

  useEffect(() => {
    for (const [id, marker] of markers.current) {
      const active = id === selectedAlbumId;
      marker.setZIndexOffset(active ? 500 : 0);
      marker
        .getElement()
        ?.firstElementChild?.classList.toggle("is-active", active);
    }
  }, [
    selectedAlbumId,
    ready,
    filteredAlbums,
    getAlbumCover,
    getAlbumPhotos,
    reduced,
  ]);

  useEffect(() => {
    const target = albums.find((a) => a.id === focusedAlbumId);
    if (!ready || !target) return;
    ready.map.setView([target.latitude, target.longitude], 10, {
      animate: false,
    });
  }, [focusedAlbumId, albums, ready]);

  const handleFocusVietnam = () => {
    setSelectedAlbumId(null);
    if (ready) showVietnam(ready.map, !reduced);
  };

  const handleFocusWorld = () => {
    setSelectedAlbumId(null);
    ready?.map.flyTo([20, 45], 2, { duration: 0.75, animate: !reduced });
  };

  return (
    <div className="relative h-[calc(100dvh-140px-env(safe-area-inset-bottom)-env(safe-area-inset-top))] md:h-[calc(100dvh-110px)] min-h-[340px] rounded-[28px] overflow-hidden border border-edge shadow-[0_12px_36px_rgba(19,54,48,0.08)] bg-[#EDE8DF]">
      {/* Map container */}
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* Top overlay: Header + Tag filters + Quick view toggles */}
      <div className="absolute top-2 left-2 right-2 sm:top-3 sm:left-3 sm:right-3 z-[400] pointer-events-none flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="pointer-events-auto bg-white/92 backdrop-blur-md border border-edge rounded-2xl px-2.5 sm:px-3.5 py-2.5 shadow-sm flex items-center gap-2">
            <MapPin className="hidden sm:block w-4 h-4 text-clay" />
            <div>
              <p className="text-[11px] sm:text-xs font-semibold text-ink leading-tight">
                <span className="min-[370px]:hidden">Hành trình</span>
                <span className="hidden min-[370px]:inline">
                  Bản đồ hành trình
                </span>
              </p>
              <p className="text-[11px] text-muted mt-0.5">
                {filteredAlbums.length}{" "}
                <span className="hidden min-[370px]:inline">địa điểm đã </span>
                ghim
              </p>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1 bg-white/92 backdrop-blur-md border border-edge rounded-full p-1 shrink-0 shadow-sm">
            <button
              type="button"
              onClick={handleFocusVietnam}
              className="flex items-center gap-1 px-2 py-2 rounded-full text-[11px] font-semibold text-ink hover:bg-linen transition-colors cursor-pointer"
              title="Thu gọn về Việt Nam"
            >
              <Compass className="hidden min-[400px]:block w-3.5 h-3.5 text-clay" />
              Việt Nam
            </button>
            <button
              type="button"
              onClick={handleFocusWorld}
              className="flex items-center gap-1 px-2 py-2 rounded-full text-[11px] font-semibold text-muted hover:bg-linen transition-colors cursor-pointer"
              title="Xem toàn thế giới"
            >
              <Globe className="hidden min-[400px]:block w-3.5 h-3.5" />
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
                ? "bg-ink text-white"
                : "bg-white/90 text-body hover:bg-white"
            }`}
          >
            Tất cả
          </button>
          {allTags.map(({ tag }) => {
            const active = activeTag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  setSelectedAlbumId(null);
                  setActiveTag(active ? null : tag);
                }}
                className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-semibold shadow-sm transition-colors cursor-pointer ${
                  active
                    ? "bg-clay text-white"
                    : "bg-white/90 text-body hover:bg-white"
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
        <div
          key={selectedAlbum.id}
          className="absolute bottom-6 left-3 right-3 md:left-4 md:right-auto md:w-[390px] z-[450] bg-white/96 backdrop-blur-lg border border-edge rounded-[24px] p-3.5 shadow-[0_16px_40px_rgba(19,54,48,0.2)] animate-sheet-up"
        >
          <div className="flex gap-3.5">
            <div className="size-16 sm:size-24 rounded-2xl overflow-hidden bg-linen shrink-0">
              {getAlbumCover(selectedAlbum) ? (
                <img
                  src={getAlbumCover(selectedAlbum)}
                  alt={selectedAlbum.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-muted">
                  <Images className="w-6 h-6" />
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-clay truncate">
                    <MapPin className="w-3 h-3 shrink-0" />
                    {selectedAlbum.locationName}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedAlbumId(null)}
                    className="p-1 -mr-1 -mt-1 text-muted hover:text-ink cursor-pointer"
                    aria-label="Đóng thẻ xem trước"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <h3 className="font-serif text-base font-semibold text-ink leading-snug line-clamp-1 mt-0.5">
                  {selectedAlbum.title}
                </h3>

                <div className="flex items-center gap-2 text-[11px] text-muted mt-1">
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
                className="mt-2 inline-flex items-center justify-center gap-1.5 w-full bg-ink hover:bg-clay text-white text-xs font-semibold py-2 px-3 rounded-xl transition-colors cursor-pointer"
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
