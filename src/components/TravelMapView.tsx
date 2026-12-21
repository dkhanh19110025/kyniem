"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type L from "leaflet";
import type { Album } from "@/types/memory";
import {
  createProvinceLookup,
  filterTrips,
  groupByProvince,
  routeSegments,
  tripYear,
  type Boundaries,
} from "@/lib/journey";
import { useTravelWishes } from "@/lib/useTravelWishes";
import {
  PlaceMemories,
  TravelPassport,
  TravelSheet,
  TripRows,
} from "./TravelPassport";
import { VietnamLayer, showVietnam, type MapInstance } from "./VietnamLayer";
import { VietnamPlaces } from "./VietnamPlaces";
import {
  isArchipelago,
  locationTitle,
  provinceByCode,
  type Place,
} from "@/lib/vietnam";
import { addMapTiles } from "@/lib/mapTiles";
import {
  ArrowRight,
  Route,
  Tag,
  ListOrdered,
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
import "./atlas.css";
import "./passport.css";

interface TravelMapViewProps {
  focusedAlbumId?: string | null;
  onOpenAlbum: (albumId: string) => void;
}

export function TravelMapView({
  focusedAlbumId,
  onOpenAlbum,
}: TravelMapViewProps) {
  const { user, albums, allTags, getAlbumCover, getAlbumPhotos } =
    useMemories();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();
  const [ready, setReady] = useState<MapInstance | null>(null);
  const [view, setView] = useState<"atlas" | "detail" | "world">(
    focusedAlbumId ? "detail" : "atlas"
  );
  const [place, setPlace] = useState<Place | null>(null);
  const overview = view === "atlas";
  const markers = useRef(new Map<string, L.Marker>());

  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(
    focusedAlbumId || null
  );
  const initialFocus = useRef(
    albums.find((album) => album.id === focusedAlbumId)
  );
  const [activeTag, setActiveTag] = useState<string | null>(null);

  const [year, setYear] = useState("");
  const [route, setRoute] = useState(false);
  const [timeline, setTimeline] = useState(false);
  const [pinsOnAtlas, setPinsOnAtlas] = useState(false);
  const [boundaries, setBoundaries] = useState<Boundaries>();
  const wishes = useTravelWishes(user);
  const locate = useMemo(
    () => boundaries && createProvinceLookup(boundaries),
    [boundaries]
  );
  const codes = useMemo(
    () => new Map(albums.map((a) => [a.id, locate?.(a.latitude, a.longitude)])),
    [albums, locate]
  );
  const lifetime = useMemo(
    () =>
      new Set(
        [...codes.values()].filter((code): code is string => Boolean(code))
      ),
    [codes]
  );
  const years = useMemo(
    () =>
      Array.from(new Set(albums.map(tripYear).filter(Boolean)))
        .sort()
        .reverse(),
    [albums]
  );
  const filteredAlbums = useMemo(
    () =>
      filterTrips(albums, year, activeTag ?? "", (id, tag) =>
        getAlbumPhotos(id).some((photo) => photo.tags.includes(tag))
      ),
    [albums, year, activeTag, getAlbumPhotos]
  );
  const visits = useMemo(
    () => groupByProvince(filteredAlbums, codes),
    [filteredAlbums, codes]
  );
  const visited = useMemo(() => new Set(visits.keys()), [visits]);
  const inVietnam = view !== "world";
  const stops = useMemo(
    () =>
      inVietnam
        ? filteredAlbums.filter((a) => codes.get(a.id))
        : filteredAlbums,
    [codes, filteredAlbums, inVietnam]
  );
  const filter = [year, activeTag && "#" + activeTag]
    .filter(Boolean)
    .join(" · ");
  const showRoute = route && stops.length >= 2;
  const drawPins = (!overview || pinsOnAtlas) && !showRoute;
  function changeFilter(nextYear = "", nextTag: string | null = null) {
    setYear(nextYear);
    setActiveTag(nextTag);
    setSelectedAlbumId(null);
  }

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
        zoomSnap: 0.1,
        zoomDelta: 0.5,
      });

      instance = map;
      map.createPane("journey").style.zIndex = "450";
      const focus = initialFocus.current;
      if (focus)
        map.setView([focus.latitude, focus.longitude], 10, { animate: false });
      else showVietnam(map);
      map.attributionControl.setPrefix(false);

      leaflet.control.zoom({ position: "bottomright" }).addTo(map);

      setReady({ map, leaflet });

      map.on("click", () => {
        setPlace(null);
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

  useEffect(() => {
    if (!ready) return;
    const { map, leaflet } = ready;
    if (!overview) {
      const tiles = addMapTiles(leaflet, map);
      return () => {
        tiles.remove();
      };
    }
    const focus = () => setView("detail");
    const fit = () => {
      map.off("zoomstart", focus);
      showVietnam(map);
      map.on("zoomstart", focus);
    };
    fit();
    map.on("dragstart", focus);
    map.on("resize", fit);
    return () => {
      map.off("zoomstart dragstart", focus);
      map.off("resize", fit);
    };
  }, [ready, overview]);

  const focusPlace = useCallback(
    (target: Place) => {
      if (!ready) return;
      const province = provinceByCode.get(target.province);
      setSelectedAlbumId(null);
      setView("detail");
      setPlace(target);
      const map = ready.map;
      if (isArchipelago(target)) {
        map.fitBounds(
          target.name === "Hoàng Sa"
            ? [
                [15.66, 111.15],
                [17.17, 112.77],
              ]
            : [
                [7.14, 109.45],
                [11.58, 117.88],
              ],
          {
            paddingTopLeft: [28, 42],
            paddingBottomRight: [28, 154],
            animate: false,
          }
        );
      } else {
        if (province?.name === target.name) {
          const [south, west, north, east] = province.bounds;
          map.fitBounds(
            [
              [south, west],
              [north, east],
            ],
            {
              paddingTopLeft: [25, 36],
              paddingBottomRight: [25, 154],
              animate: false,
            }
          );
        } else {
          map.setView(
            map.unproject(
              map.project([target.latitude, target.longitude], 11).add([0, 60]),
              11
            ),
            11,
            { animate: false }
          );
        }
      }
    },
    [ready]
  );

  useEffect(() => {
    if (!ready || !place) return;
    const { map, leaflet } = ready;
    const province = provinceByCode.get(place.province);
    const point: L.LatLngTuple =
      province?.name === place.name
        ? [province.labelLat, province.labelLng]
        : [place.latitude, place.longitude];
    const label = document.createElement("span");
    label.textContent = locationTitle(place);
    const marker = leaflet
      .circleMarker(point, {
        radius: 5,
        color: "white",
        weight: 2,
        fillColor: "#b74c2b",
        fillOpacity: 1,
        interactive: false,
      })
      .addTo(map);
    marker.bindTooltip(label, {
      permanent: true,
      direction: "top",
      className: "island-name",
      opacity: 1,
    });
    return () => {
      marker.remove();
    };
  }, [ready, place]);

  const focusAlbum = useCallback(
    (album: Album) => {
      if (!ready) return;
      setTimeline(false);
      setView((current) => (current === "world" ? "world" : "detail"));
      setPlace(null);
      setSelectedAlbumId(album.id);
      const { map } = ready;
      map.flyTo([album.latitude, album.longitude], Math.max(map.getZoom(), 9), {
        duration: 0.65,
        animate: !reduced,
      });
    },
    [ready, reduced]
  );

  useEffect(() => {
    if (!ready || !showRoute) return;
    const { map, leaflet } = ready;
    const layer = leaflet.layerGroup().addTo(map);
    // The route is illustrative, ordered by trip date rather than a GPS track.
    const segments = routeSegments(stops);
    const line = { pane: "journey", interactive: false };
    leaflet
      .polyline(segments, {
        ...line,
        color: "#fffaf0",
        weight: 4,
        opacity: 0.85,
      })
      .addTo(layer);
    leaflet
      .polyline(segments, {
        ...line,
        color: "#ab4326",
        weight: 2,
        dashArray: "5 5",
      })
      .addTo(layer);
    stops.forEach((album, i) => {
      const numbered = !overview && stops.length <= 30;
      const title = `${i + 1}. ${album.title} · ${formatVietnameseDate(album.tripDate)}`;
      const size = numbered ? 23 : 10;
      const icon = leaflet.divIcon({
        className: "journey-stop",
        iconSize: [size, size],
        html: numbered ? String(i + 1) : "",
      });
      leaflet
        .marker([album.latitude, album.longitude], { icon, title, alt: title })
        .on("click", () => focusAlbum(album))
        .addTo(layer);
    });
    return () => {
      layer.remove();
    };
  }, [ready, showRoute, stops, overview, focusAlbum]);

  // Leaflet loads asynchronously. Build pins only after the map exists.
  useEffect(() => {
    if (!ready || !drawPins) return;
    const { map, leaflet } = ready;
    const layer = leaflet.layerGroup().addTo(map);
    const pins = markers.current;
    for (const album of stops) {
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

      marker.on("click", () => focusAlbum(album));
      pins.set(album.id, marker);
    }

    return () => {
      layer.remove();
      pins.clear();
    };
  }, [ready, drawPins, stops, getAlbumCover, getAlbumPhotos, focusAlbum]);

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
    stops,
    drawPins,
    getAlbumCover,
    getAlbumPhotos,
    reduced,
  ]);

  useEffect(() => {
    const target = albums.find((a) => a.id === focusedAlbumId);
    if (!ready || !target || !locate) return;
    setView(locate(target.latitude, target.longitude) ? "detail" : "world");
    setPlace(null);
    ready.map.setView([target.latitude, target.longitude], 10, {
      animate: false,
    });
  }, [focusedAlbumId, albums, ready, locate]);

  const handleFocusVietnam = () => {
    setSelectedAlbumId(null);
    setPlace(null);
    setView("atlas");
  };

  const handleFocusWorld = () => {
    setSelectedAlbumId(null);
    setPlace(null);
    setView("world");
    if (!ready) return;
    if (filteredAlbums.length > 1) {
      ready.map.fitBounds(
        filteredAlbums.map((a) => [a.latitude, a.longitude] as L.LatLngTuple),
        { padding: [44, 70], maxZoom: 4, animate: false }
      );
    } else {
      const only = filteredAlbums[0];
      ready.map.setView(only ? [only.latitude, only.longitude] : [20, 105], 2, {
        animate: false,
      });
    }
  };

  return (
    <div className="travel-map relative flex flex-col h-[calc(100dvh-140px-env(safe-area-inset-bottom)-env(safe-area-inset-top))] md:h-[calc(100dvh-110px)] min-h-[528px] rounded-[26px] overflow-hidden border border-edge shadow-[0_12px_36px_rgba(19,54,48,0.08)] bg-linen">
      <TravelPassport
        visits={visits}
        lifetime={lifetime}
        wishes={wishes}
        focus={focusPlace}
        loading={!boundaries}
        filter={filter}
      />
      <div className="atlas-switch flex items-center justify-between gap-1 px-2 py-1.5 sm:px-4 sm:py-2">
        <VietnamPlaces compact onChoose={focusPlace} />
        <div className="flex items-center gap-0.5 bg-white/80 border border-edge rounded-full p-1 text-[11px] sm:text-xs font-semibold">
          <button
            type="button"
            onClick={handleFocusVietnam}
            aria-pressed={overview}
            title="Toàn cảnh Việt Nam"
            className="flex items-center gap-1 px-2 sm:px-3 py-2 rounded-full text-muted aria-pressed:bg-ink aria-pressed:text-white cursor-pointer"
          >
            <Compass size={14} className="hidden min-[400px]:block" />
            Việt Nam
          </button>
          <button
            type="button"
            onClick={handleFocusWorld}
            aria-pressed={view === "world"}
            className="flex items-center gap-1 px-2 sm:px-3 py-2 rounded-full text-muted aria-pressed:bg-ink aria-pressed:text-white cursor-pointer"
          >
            <Globe size={14} className="hidden min-[400px]:block" />
            Thế giới
          </button>
        </div>
      </div>
      <div className={`relative flex-1 min-h-0 ${overview ? "vn-atlas" : ""}`}>
        <div
          ref={mapContainerRef}
          aria-label="Bản đồ hành trình"
          className="w-full h-full"
        />
        {ready && (
          <VietnamLayer
            {...ready}
            overview={overview}
            selected={place}
            onChoose={focusPlace}
            onData={setBoundaries}
            visited={visited}
            wished={wishes.codes}
          />
        )}
      </div>
      <div className="atlas-tools">
        <label className={year ? "filtered" : ""}>
          <Calendar size={15} />
          {year || "Mọi năm"}
          <select
            aria-label="Lọc theo năm"
            value={year}
            onChange={(e) => changeFilter(e.target.value, activeTag)}
          >
            <option value="">Mọi năm</option>
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
        </label>
        {allTags.length > 0 && (
          <label className={activeTag ? "filtered" : ""}>
            <Tag size={15} />
            <span className="truncate">
              {activeTag ? "#" + activeTag : "Thẻ"}
            </span>
            <select
              aria-label="Lọc theo thẻ"
              value={activeTag ?? ""}
              onChange={(e) => changeFilter(year, e.target.value || null)}
            >
              <option value="">Mọi thẻ</option>
              {allTags.map(({ tag }) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
            </select>
          </label>
        )}
        {overview && (
          <button
            type="button"
            aria-label="Hiện ghim ảnh"
            aria-pressed={drawPins}
            onClick={() => {
              setPinsOnAtlas(!drawPins);
              setRoute(false);
            }}
          >
            <Images size={16} />
            {stops.length}
          </button>
        )}
        <button
          type="button"
          aria-pressed={showRoute}
          onClick={() => {
            if (stops.length < 2) {
              setTimeline(true);
              return;
            }
            setRoute(!route);
            setPlace(null);
            setSelectedAlbumId(null);
          }}
        >
          <Route size={16} />
          Lộ trình
        </button>
        <button
          type="button"
          aria-label="Danh sách chuyến đi"
          onClick={() => setTimeline(true)}
        >
          <ListOrdered size={18} />
        </button>
      </div>
      {timeline && (
        <TravelSheet title="Lộ trình" close={() => setTimeline(false)}>
          <p className="text-sm text-body mb-3">
            {inVietnam ? "Việt Nam" : "Thế giới"} · {stops.length} chuyến đi
            {filter && " · " + filter}
          </p>
          <p className="text-xs text-muted mb-2">
            {stops.length < 2
              ? "Cần ít nhất 2 chuyến đi để nối lộ trình."
              : "Các ghim được nối theo ngày đi. Đường nối chỉ minh họa thứ tự các chuyến đi."}
          </p>
          {filter && (
            <button
              type="button"
              className="text-sm text-clay font-semibold py-2"
              onClick={() => changeFilter()}
            >
              Bỏ bộ lọc
            </button>
          )}
          <TripRows albums={stops} open={onOpenAlbum} locate={focusAlbum} />
        </TravelSheet>
      )}
      {place && (
        <PlaceMemories
          key={place.province + place.name}
          place={place}
          visits={visits.get(place.province) ?? []}
          wishes={wishes}
          filter={filter}
          clearFilter={() => changeFilter()}
          close={() => setPlace(null)}
          open={onOpenAlbum}
        />
      )}
      {/* Bottom Sheet Preview when clicking a Pin */}
      {selectedAlbum && (
        <div
          key={selectedAlbum.id}
          className="absolute bottom-[68px] left-3 right-3 md:left-4 md:right-auto md:w-[390px] z-[450] bg-white/96 backdrop-blur-lg border border-edge rounded-[24px] p-3.5 shadow-[0_16px_40px_rgba(19,54,48,0.2)] animate-sheet-up"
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
