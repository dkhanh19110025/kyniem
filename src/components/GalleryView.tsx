"use client";

import React, { useMemo, useState } from "react";
import { Calendar, Camera } from "lucide-react";
import { useMemories } from "@/context/MemoryContext";
import { formatMonthYear } from "@/lib/exif";
import { PhotoItem } from "@/types/memory";
import { PhotoLightbox } from "./PhotoLightbox";

export function GalleryView() {
  const { photos, albums, allTags, deletePhoto, updatePhotoCaption } =
    useMemories();
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const albumMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of albums) map.set(a.id, a.title);
    return map;
  }, [albums]);

  const sortedPhotos = useMemo(() => {
    return [...photos]
      .filter((p) => (!selectedTag ? true : p.tags.includes(selectedTag)))
      .sort((a, b) => {
        const timeA = new Date(a.exif.takenAt || a.createdAt).getTime();
        const timeB = new Date(b.exif.takenAt || b.createdAt).getTime();
        return timeB - timeA;
      });
  }, [photos, selectedTag]);

  const groupedByMonth = useMemo(() => {
    const groups: { label: string; items: { photo: PhotoItem; globalIdx: number }[] }[] = [];
    const lookup = new Map<string, number>();

    sortedPhotos.forEach((photo, idx) => {
      const label = formatMonthYear(photo.exif.takenAt || photo.createdAt);
      const existingIndex = lookup.get(label);
      if (existingIndex === undefined) {
        lookup.set(label, groups.length);
        groups.push({ label, items: [{ photo, globalIdx: idx }] });
      } else {
        groups[existingIndex].items.push({ photo, globalIdx: idx });
      }
    });

    return groups;
  }, [sortedPhotos]);

  return (
    <div className="space-y-6 pb-28 md:pb-12">
      <header className="pt-2 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C86446]">
            Dòng thời gian EXIF
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#1F1B18] mt-1">
            Kho Ảnh Kỷ Niệm
          </h1>
        </div>
        <span className="text-xs font-medium text-[#6B625B] bg-[#F2ECE1] px-3 py-1.5 rounded-full">
          {sortedPhotos.length} bức ảnh
        </span>
      </header>

      {/* Tag filter */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setSelectedTag(null)}
          className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
            selectedTag === null
              ? "bg-[#1F1B18] text-white"
              : "bg-white text-[#6B625B] border border-[#E8E0D4]"
          }`}
        >
          Tất cả ảnh
        </button>
        {allTags.map(({ tag }) => {
          const active = selectedTag === tag;
          return (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(active ? null : tag)}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                active
                  ? "bg-[#C86446] text-white"
                  : "bg-white text-[#6B625B] border border-[#E8E0D4]"
              }`}
            >
              #{tag}
            </button>
          );
        })}
      </div>

      {/* Timeline groups */}
      {groupedByMonth.length === 0 ? (
        <div className="bg-white border border-dashed border-[#DFD5C6] rounded-3xl p-10 text-center text-sm text-[#6B625B]">
          Chưa có bức ảnh nào trong mục này.
        </div>
      ) : (
        <div className="space-y-8">
          {groupedByMonth.map((group) => (
            <section key={group.label} className="space-y-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#C86446]" />
                <h2 className="font-serif text-lg font-semibold text-[#1F1B18]">
                  {group.label}
                </h2>
                <span className="text-xs text-[#8A7F76]">
                  ({group.items.length})
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3.5">
                {group.items.map(({ photo, globalIdx }) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setLightboxIndex(globalIdx)}
                    className="group relative aspect-square rounded-2xl overflow-hidden bg-[#EFE9DF] border border-[#ECE4D8] cursor-pointer text-left"
                  >
                    <img
                      src={photo.url}
                      alt={photo.caption || "Ảnh kỷ niệm"}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/70 via-black/25 to-transparent opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <p className="text-[11px] font-medium text-white truncate">
                        {photo.caption || albumMap.get(photo.albumId) || "Kỷ niệm"}
                      </p>
                      {photo.exif.camera && (
                        <p className="text-[10px] text-white/75 flex items-center gap-1 truncate mt-0.5">
                          <Camera className="w-2.5 h-2.5 shrink-0" />
                          {photo.exif.camera}
                        </p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {lightboxIndex !== null && (
        <PhotoLightbox
          photos={sortedPhotos}
          currentIndex={lightboxIndex}
          albumTitle={
            sortedPhotos[lightboxIndex]
              ? albumMap.get(sortedPhotos[lightboxIndex].albumId)
              : undefined
          }
          onClose={() => setLightboxIndex(null)}
          onNavigate={setLightboxIndex}
          onUpdateCaption={updatePhotoCaption}
          onDelete={deletePhoto}
        />
      )}
    </div>
  );
}
