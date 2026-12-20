"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Pause,
  Play,
  Sparkles,
} from "lucide-react";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { Album } from "@/types/memory";
import { formatVietnameseDate } from "@/lib/exif";

interface TripCarouselWheelProps {
  albums: Album[];
  getAlbumCover: (album: Album) => string | undefined;
  getPhotoCount: (albumId: string) => number;
  onOpenAlbum: (albumId: string) => void;
  onJumpToMap: (albumId: string) => void;
  onSelectTag?: (tag: string) => void;
}

function normalizeIndex(val: number, count: number): number {
  if (count <= 0) return 0;
  return ((val % count) + count) % count;
}

export function TripCarouselWheel({
  albums,
  getAlbumCover,
  getPhotoCount,
  onOpenAlbum,
  onJumpToMap,
  onSelectTag,
}: TripCarouselWheelProps) {
  const count = albums.length;

  const reduced = useReducedMotion();
  const [activeSlot, setActiveSlot] = useState(0);
  const [autoRotate, setAutoRotate] = useState(true);
  const [visible, setVisible] = useState(false);
  const [target, setTarget] = useState<number | null>(null);
  const [stageWidth, setStageWidth] = useState(380);
  const stageRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<HTMLDivElement>(null);
  const angleRef = useRef(0);
  const pauseUntilRef = useRef(0);
  const isCompactMobile = stageWidth < 480;

  // Touch / pointer drag refs (locked to horizontal vs vertical scroll for smooth mobile UX)
  const dragActiveRef = useRef(false);
  const dragLockRef = useRef<"none" | "horizontal" | "vertical">("none");
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const startAngleRef = useRef(0);
  const movedRef = useRef(false);
  const lastXRef = useRef(0);
  const lastTimeRef = useRef(0);
  const velocityRef = useRef(0);

  // Measure container width so orbit radius fits iPhone & desktop cleanly
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => setStageWidth(el.clientWidth || 380);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      ro.disconnect();
    };
  }, []);

  // Only the five nearest slots are mounted. Move their layers without
  // re-rendering the album contents, captions and controls on every frame.
  const paint = useCallback(
    (position: number) => {
      const cards = cardsRef.current?.children;
      if (!cards) return;
      const radius = isCompactMobile
        ? stageWidth * 0.45
        : Math.min(330, stageWidth * 0.38);
      const limit = count <= 3 ? 1.5 : count === 4 ? 2 : 2.5;
      for (let i = 0; i < cards.length; i++) {
        const card = cards[i] as HTMLElement;
        const distance = Number(card.dataset.slot) - position;
        const depth = Math.abs(distance);
        const degrees = distance * (isCompactMobile ? 42 : 36);
        const angle = (degrees * Math.PI) / 180;
        const x = Math.sin(angle) * radius;
        const y = depth * 12;
        const z = (Math.cos(angle) - 1) * 180;
        const scale = 1 - depth * 0.12;
        const fade = Math.min(1, Math.max(0, (limit - depth) * 2));
        card.style.transform = `translate3d(${x}px,${y}px,${z}px) rotateY(${-degrees * 0.5}deg) rotateZ(${distance * 3}deg) scale(${scale})`;
        // Keep the two closest photos opaque so their lettering never overlaps.
        const opacity = 1 - Math.max(0, depth - 1) * 0.35;
        card.style.opacity = String(fade * Math.max(0, opacity));
        card.style.zIndex = String(30 - Math.round(depth * 10));
        card.style.pointerEvents = fade > 0.25 ? "auto" : "none";
      }
    },
    [count, isCompactMobile, stageWidth]
  );

  const moveTo = useCallback(
    (position: number) => {
      const changed = Math.round(position) !== Math.round(angleRef.current);
      angleRef.current = position;
      if (changed) setActiveSlot(Math.round(position));
      paint(position);
    },
    [paint]
  );

  useLayoutEffect(() => {
    angleRef.current = 0;
    movedRef.current = false;
    setActiveSlot(0);
    setTarget(null);
  }, [albums]);

  useLayoutEffect(() => {
    paint(angleRef.current);
  }, [paint, activeSlot, albums]);

  const snap = (slot: number) => {
    pauseUntilRef.current = performance.now() + 3200;
    if (reduced) moveTo(slot);
    else setTarget(slot);
  };

  const stepBy = (delta: number) => snap((target ?? activeSlot) + delta);

  const snapToIndex = (index: number) => {
    let delta = index - normalizeIndex(activeSlot, count);
    if (delta > count / 2) delta -= count;
    if (delta < -count / 2) delta += count;
    snap(activeSlot + delta);
  };

  useEffect(() => {
    if (count <= 1 || !visible) return;
    if (reduced) {
      moveTo(target ?? Math.round(angleRef.current));
      setTarget(null);
      return;
    }
    if (!autoRotate && target === null) return;

    let frame = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      if (!document.hidden && !dragActiveRef.current) {
        if (target !== null) {
          const diff = target - angleRef.current;
          if (Math.abs(diff) < 0.002) {
            moveTo(target);
            setTarget(null);
            return;
          }
          moveTo(angleRef.current + diff * (1 - Math.exp(-12 * dt)));
        } else if (now >= pauseUntilRef.current) {
          moveTo(angleRef.current + dt * 0.16);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [autoRotate, count, moveTo, reduced, target, visible]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (count <= 1 || !e.isPrimary || e.button !== 0) return;
    dragActiveRef.current = true;
    dragLockRef.current = "none";
    movedRef.current = false;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    lastXRef.current = e.clientX;
    lastTimeRef.current = performance.now();
    velocityRef.current = 0;
    startAngleRef.current = angleRef.current;
    setTarget(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragActiveRef.current) return;
    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;

    // Decide swipe direction on first 6px so vertical page scroll on iPhone stays native
    if (dragLockRef.current === "none") {
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
        dragLockRef.current =
          Math.abs(dx) >= Math.abs(dy) ? "horizontal" : "vertical";
      } else {
        return;
      }
    }

    if (dragLockRef.current === "vertical") {
      dragActiveRef.current = false;
      return;
    }

    movedRef.current = true;
    const sensitivity = stageWidth < 460 ? 165 : 220;
    const nextAngle = startAngleRef.current - dx / sensitivity;

    const now = performance.now();
    const dtMs = Math.max(now - lastTimeRef.current, 1);
    velocityRef.current = (e.clientX - lastXRef.current) / dtMs; // px/ms
    lastXRef.current = e.clientX;
    lastTimeRef.current = now;

    moveTo(nextAngle);
  };

  const handlePointerEnd = () => {
    if (!dragActiveRef.current) return;
    dragActiveRef.current = false;

    if (movedRef.current) {
      // Momentum projection + snap cleanly to nearest trip
      const momentumShift = Math.max(
        -1.2,
        Math.min(1.2, -velocityRef.current * 0.9)
      );
      const momentum =
        performance.now() - lastTimeRef.current > 100 ? 0 : momentumShift;
      snap(Math.round(angleRef.current + momentum));
    }
    dragLockRef.current = "none";
  };

  if (count === 0) return null;

  const activeIndex = normalizeIndex(activeSlot, count);
  const currentAlbum = albums[activeIndex];
  const offsets =
    count === 1 ? [0] : count < 4 ? [-1, 0, 1] : [-2, -1, 0, 1, 2];

  return (
    <div className="space-y-3.5">
      {/* 3D Continuous Orbit Stage */}
      <div
        ref={stageRef}
        className="relative w-full h-[355px] sm:h-[415px] select-none touch-pan-y overflow-hidden rounded-[28px] sm:rounded-[32px] bg-gradient-to-b from-[#e1ede6] via-[#f5f5eb] to-[#f5e6d2] border border-edge shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onPointerLeave={() => {
          if (dragActiveRef.current) handlePointerEnd();
        }}
      >
        {/* Decorative circular orbit tracks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[57%] -translate-x-1/2 -translate-y-1/2 w-[380px] h-[380px] sm:w-[660px] sm:h-[660px] rounded-full border border-dashed border-pine/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[57%] -translate-x-1/2 -translate-y-1/2 w-[250px] h-[250px] sm:w-[430px] sm:h-[430px] rounded-full border border-pine/15"
        />

        {/* Top bar: hint + auto-spin toggle */}
        <div className="absolute top-3 left-3 right-3 sm:left-4 sm:right-4 z-40 flex items-center justify-between gap-2 pointer-events-none">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted bg-white/85 backdrop-blur-md px-2.5 sm:px-3 py-1 rounded-full border border-edge truncate">
            <Sparkles className="w-3 h-3 text-clay shrink-0" />
            <span className="truncate">
              {count === 1
                ? "Chạm để mở chuyến đi"
                : stageWidth < 335
                  ? "Vuốt để xoay"
                  : "Vuốt để xoay · Chạm để mở"}
            </span>
          </span>

          {count > 1 && !reduced && (
            <button
              type="button"
              onClick={() => {
                if (autoRotate) snap(activeSlot);
                else pauseUntilRef.current = 0;
                setAutoRotate(!autoRotate);
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className={`pointer-events-auto shrink-0 inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-full border shadow-xs cursor-pointer transition-colors active:scale-95 ${
                autoRotate
                  ? "bg-clay text-white border-clay"
                  : "bg-white/90 text-body border-edge"
              }`}
              aria-pressed={autoRotate}
              aria-label={autoRotate ? "Tạm dừng tự quay" : "Bật tự quay"}
            >
              {autoRotate ? (
                <>
                  <Pause className="w-3 h-3 fill-current" />
                  <span>Tự quay</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 fill-current" />
                  <span>Tự quay</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* 3D Perspective Orbit Cards */}
        <div
          ref={cardsRef}
          className="relative w-full h-full flex items-center justify-center pt-5"
          style={{ perspective: isCompactMobile ? "820px" : "1100px" }}
        >
          {offsets.map((offset) => {
            const slot = activeSlot + offset;
            const album = albums[normalizeIndex(slot, count)];
            const isFront = offset === 0;
            const cover = getAlbumCover(album);
            const photoCount = getPhotoCount(album.id);

            return (
              <article
                key={slot}
                data-slot={slot}
                aria-hidden={!isFront}
                onClick={() => {
                  if (movedRef.current) return;
                  if (isFront) onOpenAlbum(album.id);
                  else snap(slot);
                }}
                className={`absolute w-[206px] sm:w-[264px] rounded-[24px] sm:rounded-[26px] overflow-hidden bg-white border cursor-pointer will-change-transform transition-[border-color,box-shadow] duration-300 ${
                  isFront
                    ? "border-clay/45 shadow-[0_20px_44px_rgba(19,54,48,0.22)] ring-2 ring-clay/20"
                    : "border-edge shadow-[0_10px_24px_rgba(19,54,48,0.1)]"
                }`}
              >
                <div className="relative aspect-[4/4.2] bg-linen overflow-hidden">
                  {cover ? (
                    <img
                      src={cover}
                      alt={album.title}
                      draggable={false}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-muted">
                      Chưa có ảnh
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1 bg-night/70 text-white text-[10px] font-medium px-2 py-0.5 rounded-full">
                    <MapPin className="w-2.5 h-2.5 text-[#F6B8A3] shrink-0" />
                    <span className="truncate max-w-[105px] sm:max-w-[130px]">
                      {album.locationName}
                    </span>
                  </div>

                  <div className="absolute top-2.5 right-2.5 bg-white/95 text-ink text-[10px] font-bold px-2 py-0.5 rounded-full">
                    {photoCount} ảnh
                  </div>

                  <div className="absolute bottom-2.5 left-3 right-3 text-white">
                    <div className="flex items-center gap-1 text-[10px] text-white/85 mb-0.5">
                      <Calendar className="w-2.5 h-2.5 text-[#FFD2A6]" />
                      <span>{formatVietnameseDate(album.tripDate)}</span>
                    </div>
                    <h3 className="font-serif text-base sm:text-lg font-semibold leading-snug line-clamp-1">
                      {album.title}
                    </h3>
                  </div>
                </div>

                <div className="px-3 py-2 bg-white flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 overflow-hidden">
                    {album.tags.slice(0, 2).map((tag) => (
                      <span
                        key={tag}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!movedRef.current) onSelectTag?.(tag);
                        }}
                        className="text-[10px] font-medium text-muted bg-linen hover:bg-edge px-2 py-0.5 rounded-full truncate"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                  <span className="text-[11px] font-semibold text-clay shrink-0">
                    {isFront ? "Mở →" : "Xoay"}
                  </span>
                </div>
              </article>
            );
          })}
        </div>

        {/* Left / Right arrows (touch-friendly 40px targets) */}
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                stepBy(-1);
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 z-40 w-10 h-10 rounded-full bg-white/88 hover:bg-white text-ink border border-edge shadow-md flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
              aria-label="Xoay sang chuyến trước"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                stepBy(1);
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 z-40 w-10 h-10 rounded-full bg-white/88 hover:bg-white text-ink border border-edge shadow-md flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
              aria-label="Xoay sang chuyến tiếp theo"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {/* Active trip caption + orbital dots + quick action */}
      <div className="bg-white border border-edge rounded-[22px] px-4 py-3 shadow-[0_4px_18px_rgba(19,54,48,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-ink truncate sm:hidden">
            {currentAlbum.title}
          </p>
          <p className="text-xs text-muted line-clamp-1 italic">
            “
            {currentAlbum.note ||
              "Bấm vào chuyến đi để xem toàn bộ ảnh kỷ niệm."}
            ”
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
          {count > 6 ? (
            <span className="text-xs font-medium tabular-nums text-muted">
              {activeIndex + 1} / {count}
            </span>
          ) : (
            count > 1 && (
              <div className="flex items-center gap-1.5">
                {albums.map((a, idx) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => snapToIndex(idx)}
                    aria-current={idx === activeIndex ? "true" : undefined}
                    aria-label={`Chọn chuyến ${a.title}`}
                    className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                      idx === activeIndex
                        ? "w-6 bg-clay"
                        : "w-2 bg-line hover:bg-clay/50"
                    }`}
                  />
                ))}
              </div>
            )
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onJumpToMap(currentAlbum.id)}
              className="text-xs font-medium text-pine hover:text-ink px-3 py-1.5 rounded-full bg-linen transition-colors cursor-pointer active:scale-95"
            >
              Bản đồ
            </button>
            <button
              type="button"
              onClick={() => onOpenAlbum(currentAlbum.id)}
              className="text-xs font-semibold text-white bg-ink hover:bg-clay px-3.5 py-1.5 rounded-full transition-colors cursor-pointer active:scale-95"
            >
              Xem chuyến đi
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
