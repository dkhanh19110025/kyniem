"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Pause,
  Play,
  Sparkles,
} from "lucide-react";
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

  // Continuous rotation position in "album index" units (e.g. 1.35)
  const [anglePos, setAnglePos] = useState(0);
  const [autoRotate, setAutoRotate] = useState(true);
  const [stageWidth, setStageWidth] = useState(380);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const angleRef = useRef(0);
  const targetAngleRef = useRef<number | null>(null);
  const pauseUntilRef = useRef<number>(0);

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
    return () => ro.disconnect();
  }, []);

  // Reset position cleanly if filtered count changes
  useEffect(() => {
    if (count === 0) {
      angleRef.current = 0;
      targetAngleRef.current = null;
      setAnglePos(0);
    } else {
      angleRef.current = normalizeIndex(angleRef.current, count);
      targetAngleRef.current = null;
      setAnglePos(angleRef.current);
    }
  }, [count]);

  const snapToIndex = useCallback(
    (index: number, pauseMs = 3200) => {
      if (count <= 1) return;
      const current = angleRef.current;
      const currentMod = normalizeIndex(current, count);
      let diff = index - currentMod;
      if (diff > count / 2) diff -= count;
      if (diff < -count / 2) diff += count;
      targetAngleRef.current = current + diff;
      pauseUntilRef.current = performance.now() + pauseMs;
    },
    [count]
  );

  const stepBy = useCallback(
    (delta: number) => {
      if (count <= 1) return;
      const base =
        targetAngleRef.current !== null
          ? Math.round(targetAngleRef.current)
          : Math.round(angleRef.current);
      targetAngleRef.current = base + delta;
      pauseUntilRef.current = performance.now() + 3000;
    },
    [count]
  );

  // Continuous 60fps animation loop (smooth auto-spin + spring snap)
  useEffect(() => {
    if (count <= 1) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05); // clamp dt to prevent jumps
      lastTs = now;

      if (!document.hidden && !dragActiveRef.current) {
        if (targetAngleRef.current !== null) {
          // Smooth exponential spring toward target card
          const diff = targetAngleRef.current - angleRef.current;
          if (Math.abs(diff) < 0.0025) {
            angleRef.current = targetAngleRef.current;
            targetAngleRef.current = null;
          } else {
            const ease = 1 - Math.exp(-8.5 * dt);
            angleRef.current += diff * ease;
          }
          setAnglePos(angleRef.current);
        } else if (autoRotate && now >= pauseUntilRef.current) {
          // Gentle continuous orbit speed (~0.18 cards/sec = ~5.5s per trip)
          angleRef.current += dt * 0.18;
          setAnglePos(angleRef.current);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [autoRotate, count]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    dragActiveRef.current = true;
    dragLockRef.current = "none";
    movedRef.current = false;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    lastXRef.current = e.clientX;
    lastTimeRef.current = performance.now();
    velocityRef.current = 0;
    startAngleRef.current = angleRef.current;
    targetAngleRef.current = null;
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

    angleRef.current = nextAngle;
    setAnglePos(nextAngle);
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
      targetAngleRef.current = Math.round(angleRef.current + momentumShift);
      pauseUntilRef.current = performance.now() + 2600;
    }
    dragLockRef.current = "none";
  };

  if (count === 0) return null;

  const isCompactMobile = stageWidth < 480;
  const activeIndex = normalizeIndex(Math.round(anglePos), count);
  const currentAlbum = albums[activeIndex] || albums[0];

  // Responsive orbit geometry tuned for iPhone screens & desktop
  const radiusX = isCompactMobile
    ? Math.max(138, Math.min(168, stageWidth * 0.43))
    : Math.min(265, stageWidth * 0.34);
  const depthZ = isCompactMobile ? 165 : 220;
  const stepAngleDeg = count <= 3 ? 44 : isCompactMobile ? 38 : 34;

  return (
    <div className="space-y-3.5">
      {/* 3D Continuous Orbit Stage */}
      <div
        ref={stageRef}
        className="relative w-full h-[355px] sm:h-[415px] select-none touch-pan-y overflow-hidden rounded-[28px] sm:rounded-[32px] bg-gradient-to-b from-[#F5EFE6] via-[#FAF7F2] to-[#F3ECE1] border border-[#EAE1D5] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]"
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
          className="pointer-events-none absolute left-1/2 top-[57%] -translate-x-1/2 -translate-y-1/2 w-[380px] h-[380px] sm:w-[660px] sm:h-[660px] rounded-full border border-dashed border-[#D8CBB8]/70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-[57%] -translate-x-1/2 -translate-y-1/2 w-[250px] h-[250px] sm:w-[430px] sm:h-[430px] rounded-full border border-[#E5DACE]/65"
        />

        {/* Top bar: hint + auto-spin toggle */}
        <div className="absolute top-3 left-3 right-3 sm:left-4 sm:right-4 z-40 flex items-center justify-between gap-2 pointer-events-none">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6B625B] bg-white/85 backdrop-blur-md px-2.5 sm:px-3 py-1 rounded-full border border-[#E8E0D4] truncate">
            <Sparkles className="w-3 h-3 text-[#C86446] shrink-0" />
            <span className="truncate">
              {isCompactMobile
                ? "Vuốt để xoay · Chạm giữa để mở"
                : "Vuốt hoặc bấm để xoay · Bấm thẻ giữa để xem"}
            </span>
          </span>

          {count > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setAutoRotate((v) => {
                  const next = !v;
                  if (next) {
                    pauseUntilRef.current = 0;
                    targetAngleRef.current = null;
                  }
                  return next;
                });
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className={`pointer-events-auto shrink-0 inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-full border shadow-xs cursor-pointer transition-colors active:scale-95 ${
                autoRotate
                  ? "bg-[#C86446] text-white border-[#C86446]"
                  : "bg-white/90 text-[#5C534C] border-[#E8E0D4]"
              }`}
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
          className="relative w-full h-full flex items-center justify-center pt-5"
          style={{ perspective: isCompactMobile ? "820px" : "1100px" }}
        >
          {albums.map((album, index) => {
            const currentMod = normalizeIndex(anglePos, count);
            let diff = index - currentMod;
            if (count > 2) {
              if (diff > count / 2) diff -= count;
              if (diff < -count / 2) diff += count;
            }
            const absDiff = Math.abs(diff);

            const angleDeg = diff * stepAngleDeg;
            const rad = (angleDeg * Math.PI) / 180;

            const tx = Math.sin(rad) * radiusX;
            const tz = (Math.cos(rad) - 1) * depthZ;
            const ty = Math.min(absDiff * (isCompactMobile ? 11 : 14), 32);
            const rotateY = -angleDeg * (isCompactMobile ? 0.52 : 0.62);
            const rotateZ = diff * (isCompactMobile ? 2.6 : 3.2);
            const scale = Math.max(0.7, 1 - absDiff * 0.14);
            const opacity =
              absDiff > 2.25 ? 0 : Math.max(0.25, 1 - absDiff * 0.34);
            const zIndex = 30 - Math.round(absDiff * 10);
            const isFront = absDiff < 0.35;

            const cover = getAlbumCover(album);
            const photoCount = getPhotoCount(album.id);

            return (
              <article
                key={album.id}
                onClick={() => {
                  if (movedRef.current) return;
                  if (isFront) {
                    onOpenAlbum(album.id);
                  } else {
                    snapToIndex(index, 3400);
                  }
                }}
                style={{
                  transform: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(
                    1
                  )}px, ${tz.toFixed(1)}px) rotateY(${rotateY.toFixed(
                    1
                  )}deg) rotateZ(${rotateZ.toFixed(1)}deg) scale(${scale.toFixed(
                    3
                  )})`,
                  opacity,
                  zIndex,
                  pointerEvents: absDiff > 1.9 ? "none" : "auto",
                  backfaceVisibility: "hidden",
                }}
                className={`absolute w-[206px] sm:w-[264px] rounded-[24px] sm:rounded-[26px] overflow-hidden bg-white border cursor-pointer will-change-transform ${
                  isFront
                    ? "border-[#C86446]/45 shadow-[0_20px_44px_rgba(31,27,24,0.22)] ring-2 ring-[#C86446]/20"
                    : "border-[#E8E0D4] shadow-[0_10px_24px_rgba(31,27,24,0.1)]"
                }`}
              >
                <div className="relative aspect-[4/4.2] bg-[#EFE9DF] overflow-hidden">
                  {cover ? (
                    <img
                      src={cover}
                      alt={album.title}
                      draggable={false}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#9A8F85]">
                      Chưa có ảnh
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1 bg-black/45 backdrop-blur-md text-white text-[10px] font-medium px-2 py-0.5 rounded-full">
                    <MapPin className="w-2.5 h-2.5 text-[#F6B8A3] shrink-0" />
                    <span className="truncate max-w-[105px] sm:max-w-[130px]">
                      {album.locationName}
                    </span>
                  </div>

                  <div className="absolute top-2.5 right-2.5 bg-white/92 backdrop-blur-md text-[#1F1B18] text-[10px] font-bold px-2 py-0.5 rounded-full">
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
                          onSelectTag?.(tag);
                        }}
                        className="text-[10px] font-medium text-[#6B625B] bg-[#F4EFE7] hover:bg-[#EAE1D3] px-2 py-0.5 rounded-full truncate"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                  <span className="text-[11px] font-semibold text-[#C86446] shrink-0">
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
              className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 z-40 w-10 h-10 rounded-full bg-white/88 hover:bg-white text-[#1F1B18] border border-[#E8E0D4] shadow-md flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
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
              className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 z-40 w-10 h-10 rounded-full bg-white/88 hover:bg-white text-[#1F1B18] border border-[#E8E0D4] shadow-md flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
              aria-label="Xoay sang chuyến tiếp theo"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {/* Active trip caption + orbital dots + quick action */}
      <div className="bg-white border border-[#ECE4D8] rounded-[22px] px-4 py-3 shadow-[0_4px_18px_rgba(31,27,24,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-[#1F1B18] truncate sm:hidden">
            {currentAlbum.title}
          </p>
          <p className="text-xs text-[#6B625B] line-clamp-1 italic">
            “{currentAlbum.note || "Bấm vào chuyến đi để xem toàn bộ ảnh kỷ niệm."}”
          </p>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          {count > 1 && (
            <div className="flex items-center gap-1.5">
              {albums.map((a, idx) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => snapToIndex(idx, 3400)}
                  aria-label={`Chọn chuyến ${a.title}`}
                  className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                    idx === activeIndex
                      ? "w-6 bg-[#C86446]"
                      : "w-2 bg-[#DFD5C6] hover:bg-[#C86446]/50"
                  }`}
                />
              ))}
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onJumpToMap(currentAlbum.id)}
              className="text-xs font-medium text-[#4E6B5C] hover:text-[#1F1B18] px-3 py-1.5 rounded-full bg-[#F2ECE1] transition-colors cursor-pointer active:scale-95"
            >
              Bản đồ
            </button>
            <button
              type="button"
              onClick={() => onOpenAlbum(currentAlbum.id)}
              className="text-xs font-semibold text-white bg-[#1F1B18] hover:bg-[#C86446] px-3.5 py-1.5 rounded-full transition-colors cursor-pointer active:scale-95"
            >
              Xem chuyến đi
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
