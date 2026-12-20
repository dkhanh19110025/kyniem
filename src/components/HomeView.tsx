"use client";

import React, { useMemo, useState } from "react";
import {
  Calendar,
  Camera,
  Compass,
  LayoutGrid,
  MapPin,
  Orbit,
  Search,
  Shuffle,
  Sparkles,
  X,
} from "lucide-react";
import { useMemories } from "@/context/MemoryContext";
import { Album } from "@/types/memory";
import { formatVietnameseDate } from "@/lib/exif";
import { TripCarouselWheel } from "./TripCarouselWheel";

function searchText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d");
}

interface HomeViewProps {
  onOpenAlbum: (albumId: string) => void;
  onJumpToMap: (albumId?: string) => void;
  onOpenUpload: () => void;
}

export function HomeView({
  onOpenAlbum,
  onJumpToMap,
  onOpenUpload,
}: HomeViewProps) {
  const { albums, photos, allTags, getAlbumCover, getAlbumPhotos } =
    useMemories();
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [randomOffset, setRandomOffset] = useState(0);
  const [viewMode, setViewMode] = useState<"wheel" | "grid">("wheel");

  // Thống kê hành trình tổng quan
  const journeyStats = useMemo(() => {
    const uniqueLocations = new Set(
      albums.map((a) => a.locationName.trim().toLowerCase()).filter(Boolean)
    );

    const years = new Set<number>();
    for (const a of albums) {
      const y = new Date(a.tripDate).getFullYear();
      if (!Number.isNaN(y) && y > 1970) years.add(y);
    }
    for (const p of photos) {
      const y = new Date(p.exif.takenAt || p.createdAt).getFullYear();
      if (!Number.isNaN(y) && y > 1970) years.add(y);
    }

    return {
      tripsCount: albums.length,
      locationsCount: uniqueLocations.size,
      photosCount: photos.length,
      yearsCount: years.size,
    };
  }, [albums, photos]);

  // "Ngày này năm xưa": ưu tiên album (hoặc ảnh) trùng ngày/tháng với hôm nay từ các năm trước
  const featuredMemory = useMemo(() => {
    if (albums.length === 0) return null;
    const today = new Date();
    const todayYear = today.getFullYear();
    const todayMonth = today.getMonth();
    const todayDate = today.getDate();

    const onThisDayMatches: { album: Album; yearsAgo: number }[] = [];

    for (const a of albums) {
      const d = new Date(a.tripDate);
      if (
        !Number.isNaN(d.getTime()) &&
        d.getMonth() === todayMonth &&
        d.getDate() === todayDate
      ) {
        const diff = todayYear - d.getFullYear();
        if (diff >= 1) {
          onThisDayMatches.push({ album: a, yearsAgo: diff });
        }
      }
    }

    // Nếu không có album nào trùng tripDate, kiểm tra thêm ảnh chụp đúng ngày này các năm trước
    if (onThisDayMatches.length === 0) {
      const matchedAlbumIds = new Set<string>();
      for (const p of photos) {
        if (!p.exif.takenAt || matchedAlbumIds.has(p.albumId)) continue;
        const d = new Date(p.exif.takenAt);
        if (
          !Number.isNaN(d.getTime()) &&
          d.getMonth() === todayMonth &&
          d.getDate() === todayDate
        ) {
          const diff = todayYear - d.getFullYear();
          if (diff >= 1) {
            const album = albums.find((a) => a.id === p.albumId);
            if (album) {
              matchedAlbumIds.add(album.id);
              onThisDayMatches.push({ album, yearsAgo: diff });
            }
          }
        }
      }
    }

    onThisDayMatches.sort((a, b) => a.yearsAgo - b.yearsAgo);

    const matched = new Set(onThisDayMatches.map((item) => item.album.id));
    const others = albums
      .filter((album) => !matched.has(album.id))
      .map((album) => ({ album, yearsAgo: 0 }));
    const memory = [...onThisDayMatches, ...others][
      randomOffset % albums.length
    ];
    return { ...memory, isOnThisDay: memory.yearsAgo > 0 };
  }, [albums, photos, randomOffset]);

  const filteredAlbums = useMemo(() => {
    const q = searchText(searchQuery.trim()).replace(/^#/, "");
    return [...albums]
      .sort(
        (a, b) =>
          new Date(b.tripDate).getTime() - new Date(a.tripDate).getTime()
      )
      .filter((album) => {
        if (selectedTag) {
          const albumPhotos = getAlbumPhotos(album.id);
          const hasTag =
            album.tags.includes(selectedTag) ||
            albumPhotos.some((p) => p.tags.includes(selectedTag));
          if (!hasTag) return false;
        }
        if (q) {
          const haystack = `${album.title} ${album.locationName} ${
            album.note
          } ${album.tags.join(" ")}`.toLowerCase();
          if (!searchText(haystack).includes(q)) return false;
        }
        return true;
      });
  }, [albums, selectedTag, searchQuery, getAlbumPhotos]);

  const handleShuffle = () => {
    if (albums.length <= 1) return;
    setRandomOffset((prev) => (prev + 1) % albums.length);
  };

  const stats = [
    { label: "Chuyến đi", value: journeyStats.tripsCount, Icon: Compass },
    { label: "Địa điểm", value: journeyStats.locationsCount, Icon: MapPin },
    { label: "Bức ảnh", value: journeyStats.photosCount, Icon: Camera },
    { label: "Năm", value: journeyStats.yearsCount, Icon: Calendar },
  ];

  return (
    <div className="space-y-5 md:space-y-6 pb-28 md:pb-12">
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-2 md:pt-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-clay">
            Nhật ký hành trình
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-ink mt-1">
            Kỷ niệm của tôi
          </h1>
        </div>
        {albums.length > 0 && (
          <section
            aria-label="Thống kê hành trình"
            className="grid grid-cols-4 divide-x divide-edge"
          >
            {stats.map(({ label, value, Icon }) => {
              const content = (
                <>
                  <span className="flex items-center justify-center gap-1.5 font-serif text-lg sm:text-xl font-semibold leading-tight">
                    <Icon className="size-3.5 sm:size-4 text-clay" />
                    {value}
                  </span>
                  <span className="block text-[11px] sm:text-xs text-muted mt-1">
                    {label}
                  </span>
                </>
              );
              return Icon === MapPin ? (
                <button
                  key={label}
                  type="button"
                  title="Xem trên bản đồ"
                  onClick={() => onJumpToMap()}
                  className="cursor-pointer hover:text-clay lg:px-7"
                >
                  {content}
                </button>
              ) : (
                <div key={label} className="text-center lg:px-7">
                  {content}
                </div>
              );
            })}
          </section>
        )}
      </header>

      {/* Card "Ngày này năm xưa / Kỷ niệm ngẫu nhiên" */}
      {featuredMemory && (
        <FeaturedMemoryCard
          album={featuredMemory.album}
          isOnThisDay={featuredMemory.isOnThisDay}
          yearsAgo={featuredMemory.yearsAgo}
          coverUrl={getAlbumCover(featuredMemory.album)}
          photoCount={getAlbumPhotos(featuredMemory.album.id).length}
          onOpen={() => onOpenAlbum(featuredMemory.album.id)}
          onShuffle={albums.length > 1 ? handleShuffle : undefined}
        />
      )}

      {albums.length > 0 && (
        <div className="space-y-3">
          {/* Thanh tìm kiếm */}
          <div className="relative">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Tìm kiếm chuyến đi"
              placeholder="Tìm chuyến đi, địa điểm, ghi chú…"
              className="w-full bg-white border border-edge rounded-2xl pl-10 pr-9 py-2.5 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-clay transition-colors shadow-[0_2px_10px_rgba(19,54,48,0.03)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink p-0.5"
                aria-label="Xóa tìm kiếm"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Bộ lọc thẻ Tags */}
          <section aria-label="Bộ lọc thẻ">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
              <button
                type="button"
                aria-pressed={selectedTag === null}
                onClick={() => setSelectedTag(null)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                  selectedTag === null
                    ? "bg-ink text-paper shadow-sm"
                    : "bg-white text-muted border border-edge hover:border-clay/50"
                }`}
              >
                Tất cả
              </button>
              {allTags.map(({ tag, count }) => {
                const active = selectedTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedTag(active ? null : tag)}
                    className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                      active
                        ? "bg-clay text-white shadow-sm"
                        : "bg-white text-muted border border-edge hover:border-clay/50"
                    }`}
                  >
                    <span>#{tag}</span>
                    <span
                      className={`text-[10px] ${
                        active ? "text-white/80" : "text-muted"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Danh sách Album / Chuyến đi */}
      <section className="space-y-4">
        {albums.length > 0 && (
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-lg sm:text-2xl font-semibold text-ink min-w-0 truncate">
              {selectedTag ? `#${selectedTag}` : "Các chuyến đi"}
            </h2>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center bg-linen p-0.5 rounded-full border border-edge">
                <button
                  type="button"
                  aria-pressed={viewMode === "wheel"}
                  onClick={() => setViewMode("wheel")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                    viewMode === "wheel"
                      ? "bg-white text-ink shadow-sm"
                      : "text-muted"
                  }`}
                  title="Xem vòng xoay tròn"
                >
                  <Orbit className="w-3.5 h-3.5 text-clay" />
                  Xoay tròn
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === "grid"}
                  onClick={() => setViewMode("grid")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                    viewMode === "grid"
                      ? "bg-white text-ink shadow-sm"
                      : "text-muted"
                  }`}
                  title="Xem dạng lưới"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Lưới
                </button>
              </div>

              <button
                type="button"
                onClick={() => onJumpToMap()}
                className="hidden sm:inline-flex text-xs font-semibold text-clay hover:text-brick items-center gap-1 cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5" />
                Bản đồ
              </button>
            </div>
          </div>
        )}

        {filteredAlbums.length === 0 ? (
          albums.length === 0 ? (
            <div className="relative overflow-hidden rounded-[28px] bg-ink text-white p-6 sm:p-10 min-h-80 flex flex-col justify-end items-start gap-3">
              <img
                src="/ha-long.webp"
                alt=""
                className="absolute inset-0 w-full h-full object-cover object-left"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-night/90 via-night/35 to-transparent" />
              <h2 className="relative font-serif text-2xl font-semibold">
                Chuyến đi đầu tiên
              </h2>
              <p className="relative text-sm">
                Chọn vài bức ảnh để bắt đầu nhật ký của bạn.
              </p>
              <button
                type="button"
                onClick={onOpenUpload}
                className="relative bg-white text-ink px-5 py-3 text-sm font-semibold rounded-full cursor-pointer"
              >
                + Thêm chuyến đi
              </button>
            </div>
          ) : (
            <div className="bg-white border border-dashed border-line rounded-3xl p-8 text-center space-y-3">
              <p className="text-sm text-muted">
                Không tìm thấy chuyến đi nào khớp bộ lọc hiện tại.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedTag(null);
                  setSearchQuery("");
                }}
                className="px-4 py-2 rounded-full text-xs font-medium bg-linen text-ink cursor-pointer"
              >
                Xóa bộ lọc
              </button>
            </div>
          )
        ) : viewMode === "wheel" ? (
          <TripCarouselWheel
            albums={filteredAlbums}
            getAlbumCover={getAlbumCover}
            getPhotoCount={(id) => getAlbumPhotos(id).length}
            onOpenAlbum={onOpenAlbum}
            onJumpToMap={(id) => onJumpToMap(id)}
            onSelectTag={(tag) => setSelectedTag(tag)}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 animate-view-enter">
            {filteredAlbums.map((album) => {
              const cover = getAlbumCover(album);
              const albumPhotos = getAlbumPhotos(album.id);
              return (
                <article
                  key={album.id}
                  className="group relative bg-white rounded-[24px] overflow-hidden border border-edge shadow-[0_6px_24px_rgba(19,54,48,0.04)] hover:shadow-[0_14px_34px_rgba(19,54,48,0.1)] hover:-translate-y-1 active:scale-[0.985] transition-all duration-300 cursor-pointer flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-linen overflow-hidden">
                    {cover ? (
                      <img
                        src={cover}
                        alt={album.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted text-xs">
                        Chưa có ảnh
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
                    <div className="absolute top-3 left-3 flex items-center gap-1 bg-black/45 backdrop-blur-md text-white text-[11px] font-medium px-2.5 py-1 rounded-full">
                      <MapPin className="w-3 h-3 text-[#F6B8A3]" />
                      <span className="truncate max-w-[160px]">
                        {album.locationName}
                      </span>
                    </div>
                    <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-md text-ink text-[11px] font-semibold px-2.5 py-1 rounded-full">
                      {albumPhotos.length} ảnh
                    </div>
                    <div className="absolute bottom-3 left-3.5 right-3.5 text-white">
                      <div className="flex items-center gap-1.5 text-[11px] text-white/85 mb-0.5">
                        <Calendar className="w-3 h-3" />
                        <span>{formatVietnameseDate(album.tripDate)}</span>
                      </div>
                      <h3 className="font-serif text-lg font-semibold leading-snug line-clamp-1">
                        {album.title}
                      </h3>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label={`Mở album ${album.title}`}
                    onClick={() => onOpenAlbum(album.id)}
                    className="absolute inset-0 cursor-pointer focus-visible:-outline-offset-4"
                  />
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <p className="text-xs text-muted leading-relaxed line-clamp-2">
                      {album.note || "Chưa có ghi chú cho chuyến đi này."}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-1 relative pointer-events-none [&_button]:pointer-events-auto">
                      <div className="flex flex-wrap gap-1.5">
                        {album.tags.slice(0, 3).map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => setSelectedTag(tag)}
                            className="cursor-pointer text-[11px] font-medium text-body bg-linen hover:bg-edge px-2 py-0.5 rounded-full transition-colors"
                          >
                            #{tag}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onJumpToMap(album.id);
                        }}
                        className="text-[11px] font-medium text-pine hover:text-clay shrink-0 cursor-pointer"
                        title="Xem vị trí trên bản đồ"
                      >
                        Trên bản đồ →
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function FeaturedMemoryCard({
  album,
  isOnThisDay,
  yearsAgo,
  coverUrl,
  photoCount,
  onOpen,
  onShuffle,
}: {
  album: Album;
  isOnThisDay: boolean;
  yearsAgo: number;
  coverUrl?: string;
  photoCount: number;
  onOpen: () => void;
  onShuffle?: () => void;
}) {
  const badgeText = isOnThisDay
    ? yearsAgo === 1
      ? "Ngày này năm ngoái"
      : `Ngày này ${yearsAgo} năm trước`
    : "Kỷ niệm nổi bật";

  return (
    <div className="relative rounded-[28px] overflow-hidden bg-ink text-white shadow-[0_14px_36px_rgba(19,54,48,0.16)] cursor-pointer group">
      {coverUrl && (
        <img
          key={album.id}
          src={coverUrl}
          alt={album.title}
          className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.025] transition-transform duration-700 animate-lightbox-zoom"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-night/95 via-night/35 to-night/20" />

      <button
        type="button"
        aria-label={`Mở album ${album.title}`}
        onClick={onOpen}
        className="absolute inset-0 cursor-pointer focus-visible:-outline-offset-4"
      />
      <div className="relative pointer-events-none p-4 sm:p-7 min-h-[250px] sm:min-h-[300px] flex flex-col justify-between gap-5">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 backdrop-blur-md border text-white text-xs font-medium px-3 py-1 rounded-full ${
              isOnThisDay
                ? "bg-clay/85 border-[#FFD2A6]/40 shadow-sm"
                : "bg-night/50 border-white/25"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FFD2A6]" />
            {badgeText}
          </span>

          {onShuffle && (
            <button
              type="button"
              onClick={onShuffle}
              aria-label="Đổi kỷ niệm"
              className="pointer-events-auto shrink-0 inline-flex items-center gap-1.5 bg-white/95 hover:bg-white text-ink text-xs font-medium px-3 py-2.5 rounded-full cursor-pointer"
            >
              <Shuffle className="size-4" />
              <span className="hidden sm:inline">Đổi kỷ niệm</span>
            </button>
          )}
        </div>

        <div key={album.id} className="space-y-2 max-w-2xl animate-view-enter">
          <div className="flex flex-wrap items-center gap-3 text-xs text-white/85">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#FFD2A6]" />
              {formatVietnameseDate(album.tripDate)}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#FFD2A6]" />
              {album.locationName}
            </span>
            <span>· {photoCount} ảnh</span>
          </div>
          <h2 className="font-serif text-2xl sm:text-4xl font-semibold leading-tight line-clamp-2">
            {album.title}
          </h2>
          {album.note && (
            <p className="text-[13px] sm:text-sm text-white/90 line-clamp-2 leading-relaxed">
              “{album.note}”
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
