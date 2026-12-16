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
      albums
        .map((a) => a.locationName.trim().toLowerCase())
        .filter(Boolean)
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

    const sortedYears = Array.from(years).sort((a, b) => a - b);
    let yearLabel = "Mới bắt đầu";
    if (sortedYears.length === 1) {
      yearLabel = `Năm ${sortedYears[0]}`;
    } else if (sortedYears.length > 1) {
      yearLabel = `${sortedYears[0]} – ${sortedYears[sortedYears.length - 1]}`;
    }

    return {
      tripsCount: albums.length,
      locationsCount: uniqueLocations.size,
      photosCount: photos.length,
      yearsCount: sortedYears.length,
      yearLabel,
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

    if (onThisDayMatches.length > 0 && randomOffset < onThisDayMatches.length) {
      const match = onThisDayMatches[randomOffset];
      return {
        album: match.album,
        isOnThisDay: true,
        yearsAgo: match.yearsAgo,
      };
    }

    const index = randomOffset % albums.length;
    return {
      album: albums[index],
      isOnThisDay: false,
      yearsAgo: 0,
    };
  }, [albums, photos, randomOffset]);

  const filteredAlbums = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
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
          if (!haystack.includes(q)) return false;
        }
        return true;
      });
  }, [albums, selectedTag, searchQuery, getAlbumPhotos]);

  const handleShuffle = () => {
    if (albums.length <= 1) return;
    setRandomOffset((prev) => {
      const next = (prev + 1) % albums.length;
      return next === prev ? (prev + 2) % albums.length : next;
    });
  };

  return (
    <div className="space-y-6 pb-28 md:pb-12">
      {/* Header chào mừng */}
      <header className="flex items-end justify-between gap-4 pt-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C86446]">
            Nhật ký hành trình
          </p>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#1F1B18] mt-1">
            Kỷ Niệm Của Tôi
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#6B625B] bg-[#F2ECE1] px-3 py-1.5 rounded-full">
          <Camera className="w-3.5 h-3.5 text-[#C86446]" />
          <span className="font-medium">
            {albums.length} chuyến · {photos.length} ảnh
          </span>
        </div>
      </header>

      {/* Thẻ thống kê hành trình */}
      {albums.length > 0 && (
        <section
          aria-label="Thống kê hành trình"
          className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3"
        >
          <div className="bg-white border border-[#ECE4D8] rounded-2xl px-3.5 py-3 shadow-[0_3px_14px_rgba(31,27,24,0.03)]">
            <div className="flex items-center justify-between text-[#8A7F76]">
              <span className="text-[11px] font-medium">Chuyến đi</span>
              <Compass className="w-3.5 h-3.5 text-[#C86446]" />
            </div>
            <p className="font-serif text-xl sm:text-2xl font-semibold text-[#1F1B18] mt-1 leading-none">
              {journeyStats.tripsCount}
            </p>
            <p className="text-[10px] text-[#8A7F76] mt-1">album đã lưu</p>
          </div>

          <button
            type="button"
            onClick={() => onJumpToMap()}
            className="text-left bg-white hover:border-[#C86446]/50 border border-[#ECE4D8] rounded-2xl px-3.5 py-3 shadow-[0_3px_14px_rgba(31,27,24,0.03)] transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-[#8A7F76]">
              <span className="text-[11px] font-medium">Địa điểm</span>
              <MapPin className="w-3.5 h-3.5 text-[#4E6B5C]" />
            </div>
            <p className="font-serif text-xl sm:text-2xl font-semibold text-[#1F1B18] mt-1 leading-none">
              {journeyStats.locationsCount}
            </p>
            <p className="text-[10px] text-[#4E6B5C] mt-1 font-medium">
              Xem trên bản đồ →
            </p>
          </button>

          <div className="bg-white border border-[#ECE4D8] rounded-2xl px-3.5 py-3 shadow-[0_3px_14px_rgba(31,27,24,0.03)]">
            <div className="flex items-center justify-between text-[#8A7F76]">
              <span className="text-[11px] font-medium">Khoảnh khắc</span>
              <Camera className="w-3.5 h-3.5 text-[#C86446]" />
            </div>
            <p className="font-serif text-xl sm:text-2xl font-semibold text-[#1F1B18] mt-1 leading-none">
              {journeyStats.photosCount}
            </p>
            <p className="text-[10px] text-[#8A7F76] mt-1">bức ảnh kỷ niệm</p>
          </div>

          <div className="bg-white border border-[#ECE4D8] rounded-2xl px-3.5 py-3 shadow-[0_3px_14px_rgba(31,27,24,0.03)]">
            <div className="flex items-center justify-between text-[#8A7F76]">
              <span className="text-[11px] font-medium">Hành trình</span>
              <Calendar className="w-3.5 h-3.5 text-[#C86446]" />
            </div>
            <p className="font-serif text-lg sm:text-xl font-semibold text-[#1F1B18] mt-1 leading-tight truncate">
              {journeyStats.yearLabel}
            </p>
            <p className="text-[10px] text-[#8A7F76] mt-1">
              {journeyStats.yearsCount > 0
                ? `${journeyStats.yearsCount} năm ghi dấu`
                : "Chưa có dữ liệu"}
            </p>
          </div>
        </section>
      )}

      {/* Card "Ngày này năm xưa / Kỷ niệm ngẫu nhiên" */}
      {featuredMemory && (
        <FeaturedMemoryCard
          album={featuredMemory.album}
          isOnThisDay={featuredMemory.isOnThisDay}
          yearsAgo={featuredMemory.yearsAgo}
          coverUrl={getAlbumCover(featuredMemory.album)}
          photoCount={getAlbumPhotos(featuredMemory.album.id).length}
          onOpen={() => onOpenAlbum(featuredMemory.album.id)}
          onShuffle={handleShuffle}
        />
      )}

      {/* Thanh tìm kiếm */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#8A7F76] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Tìm chuyến đi, địa điểm, ghi chú..."
          className="w-full bg-white border border-[#E8E0D4] rounded-2xl pl-10 pr-9 py-2.5 text-sm text-[#1F1B18] placeholder:text-[#9A8F85] focus:outline-none focus:border-[#C86446] transition-colors shadow-[0_2px_10px_rgba(31,27,24,0.03)]"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A7F76] hover:text-[#1F1B18] p-0.5"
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
            onClick={() => setSelectedTag(null)}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
              selectedTag === null
                ? "bg-[#1F1B18] text-[#FAF7F2] shadow-sm"
                : "bg-white text-[#6B625B] border border-[#E8E0D4] hover:border-[#C86446]/50"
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
                onClick={() => setSelectedTag(active ? null : tag)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? "bg-[#C86446] text-white shadow-sm"
                    : "bg-white text-[#6B625B] border border-[#E8E0D4] hover:border-[#C86446]/50"
                }`}
              >
                <span>#{tag}</span>
                <span
                  className={`text-[10px] ${
                    active ? "text-white/80" : "text-[#9A8F85]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Danh sách Album / Chuyến đi */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-serif text-xl font-semibold text-[#1F1B18]">
            {selectedTag ? `Album gắn thẻ #${selectedTag}` : "Các chuyến đi"}
          </h2>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-[#F2ECE1] p-0.5 rounded-full border border-[#E8E0D4]">
              <button
                type="button"
                onClick={() => setViewMode("wheel")}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                  viewMode === "wheel"
                    ? "bg-white text-[#1F1B18] shadow-sm"
                    : "text-[#6B625B]"
                }`}
                title="Xem vòng xoay tròn"
              >
                <Orbit className="w-3.5 h-3.5 text-[#C86446]" />
                Xoay tròn
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-white text-[#1F1B18] shadow-sm"
                    : "text-[#6B625B]"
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
              className="hidden sm:inline-flex text-xs font-semibold text-[#C86446] hover:text-[#A94F34] items-center gap-1 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              Bản đồ
            </button>
          </div>
        </div>

        {filteredAlbums.length === 0 ? (
          <div className="bg-white border border-dashed border-[#DFD5C6] rounded-3xl p-8 text-center space-y-3">
            <p className="text-sm text-[#6B625B]">
              {albums.length === 0
                ? "Cuốn nhật ký của bạn đang sẵn sàng! Hãy lưu chuyến đi và những bức ảnh đẹp đầu tiên nhé."
                : "Không tìm thấy chuyến đi nào khớp bộ lọc hiện tại."}
            </p>
            <div className="flex items-center justify-center gap-2">
              {(selectedTag || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTag(null);
                    setSearchQuery("");
                  }}
                  className="px-4 py-2 rounded-full text-xs font-medium bg-[#F2ECE1] text-[#1F1B18] cursor-pointer"
                >
                  Xóa bộ lọc
                </button>
              )}
              <button
                type="button"
                onClick={onOpenUpload}
                className="px-4 py-2.5 rounded-full text-xs font-semibold bg-[#C86446] hover:bg-[#A94F34] text-white cursor-pointer shadow-sm"
              >
                + Thêm chuyến đi đầu tiên
              </button>
            </div>
          </div>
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
                  onClick={() => onOpenAlbum(album.id)}
                  className="group bg-white rounded-[24px] overflow-hidden border border-[#ECE4D8] shadow-[0_6px_24px_rgba(31,27,24,0.04)] hover:shadow-[0_14px_34px_rgba(31,27,24,0.1)] hover:-translate-y-1 active:scale-[0.985] transition-all duration-300 cursor-pointer flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-[#EFE9DF] overflow-hidden">
                    {cover ? (
                      <img
                        src={cover}
                        alt={album.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#9A8F85] text-xs">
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
                    <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-md text-[#1F1B18] text-[11px] font-semibold px-2.5 py-1 rounded-full">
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

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <p className="text-xs text-[#6B625B] leading-relaxed line-clamp-2">
                      {album.note || "Chưa có ghi chú cho chuyến đi này."}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap gap-1.5">
                        {album.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTag(tag);
                            }}
                            className="text-[11px] font-medium text-[#5C534C] bg-[#F4EFE7] hover:bg-[#EAE1D3] px-2 py-0.5 rounded-full transition-colors"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onJumpToMap(album.id);
                        }}
                        className="text-[11px] font-medium text-[#4E6B5C] hover:text-[#C86446] shrink-0 cursor-pointer"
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
  onShuffle: () => void;
}) {
  const badgeText = isOnThisDay
    ? yearsAgo === 1
      ? "Ngày này năm ngoái"
      : `Ngày này ${yearsAgo} năm trước`
    : "Gợi ý kỷ niệm cũ";

  return (
    <div
      onClick={onOpen}
      className="relative rounded-[28px] overflow-hidden min-h-[220px] sm:min-h-[250px] bg-[#26211E] text-white shadow-[0_14px_36px_rgba(31,27,24,0.16)] cursor-pointer group"
    >
      {coverUrl && (
        <img
          src={coverUrl}
          alt={album.title}
          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-[#161210]/90 via-[#161210]/40 to-[#161210]/20" />

      <div className="relative z-10 p-5 sm:p-6 h-full min-h-[220px] sm:min-h-[250px] flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 backdrop-blur-md border text-white text-xs font-medium px-3 py-1 rounded-full ${
              isOnThisDay
                ? "bg-[#C86446]/85 border-[#FFD2A6]/40 shadow-sm"
                : "bg-white/18 border-white/20"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FFD2A6]" />
            {badgeText}
          </span>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onShuffle();
            }}
            className="inline-flex items-center gap-1.5 bg-black/35 hover:bg-black/55 backdrop-blur-md text-white text-xs font-medium px-3 py-1.5 rounded-full transition-colors cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Đổi kỷ niệm
          </button>
        </div>

        <div className="space-y-1.5 max-w-xl">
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
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold leading-tight">
            {album.title}
          </h2>
          {album.note && (
            <p className="text-xs sm:text-sm text-white/80 line-clamp-2 leading-relaxed">
              “{album.note}”
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
