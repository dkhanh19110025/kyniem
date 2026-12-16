"use client";

import React, { useEffect, useState } from "react";
import {
  Calendar,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Info,
  MapPin,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { PhotoItem } from "@/types/memory";
import { formatVietnameseDate } from "@/lib/exif";

interface PhotoLightboxProps {
  photos: PhotoItem[];
  currentIndex: number;
  albumTitle?: string;
  coverPhotoId?: string;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
  onSetCover?: (photoId: string) => void;
  onUpdateCaption?: (photoId: string, caption: string) => Promise<void>;
  onDelete?: (photoId: string) => Promise<void> | void;
}

export function PhotoLightbox({
  photos,
  currentIndex,
  albumTitle,
  coverPhotoId,
  onClose,
  onNavigate,
  onSetCover,
  onUpdateCaption,
  onDelete,
}: PhotoLightboxProps) {
  const [showInfo, setShowInfo] = useState(true);
  const [editingCaption, setEditingCaption] = useState(false);
  const [captionDraft, setCaptionDraft] = useState("");
  const [savingCaption, setSavingCaption] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const photo = photos[currentIndex];

  useEffect(() => {
    setEditingCaption(false);
    setCaptionDraft(photo?.caption || "");
  }, [photo?.id, photo?.caption]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (editingCaption) {
        if (e.key === "Escape") setEditingCaption(false);
        return;
      }
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && currentIndex > 0) {
        onNavigate(currentIndex - 1);
      }
      if (e.key === "ArrowRight" && currentIndex < photos.length - 1) {
        onNavigate(currentIndex + 1);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [currentIndex, photos.length, editingCaption, onClose, onNavigate]);

  if (!photo) return null;

  const isCover = coverPhotoId === photo.id;
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < photos.length - 1;

  const handleSaveCaption = async () => {
    if (!onUpdateCaption || savingCaption) return;
    setSavingCaption(true);
    try {
      await onUpdateCaption(photo.id, captionDraft);
      setEditingCaption(false);
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Không thể lưu chú thích ảnh."
      );
    } finally {
      setSavingCaption(false);
    }
  };

  const handleDeletePhoto = async () => {
    if (!onDelete || deleting) return;
    if (!window.confirm("Xóa vĩnh viễn bức ảnh này khỏi album và database?")) {
      return;
    }
    setDeleting(true);
    try {
      await onDelete(photo.id);
      if (photos.length <= 1) {
        onClose();
      } else if (currentIndex >= photos.length - 1) {
        onNavigate(currentIndex - 1);
      }
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Không thể xóa ảnh khỏi database."
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-[#12100E]/96 backdrop-blur-md text-white flex flex-col animate-backdrop">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 pt-safe border-b border-white/10">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-white/60 truncate">
            {albumTitle || "Xem ảnh"} · {currentIndex + 1} / {photos.length}
          </p>
          {editingCaption ? (
            <div className="flex items-center gap-1.5 mt-1">
              <input
                type="text"
                value={captionDraft}
                onChange={(e) => setCaptionDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleSaveCaption();
                  }
                }}
                autoFocus
                placeholder="Nhập chú thích cho bức ảnh..."
                className="flex-1 min-w-0 rounded-lg bg-white/15 border border-white/25 px-2.5 py-1 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-[#F6B8A3]"
              />
              <button
                type="button"
                disabled={savingCaption}
                onClick={() => void handleSaveCaption()}
                className="p-1.5 rounded-lg bg-[#C86446] hover:bg-[#A94F34] text-white disabled:opacity-60 cursor-pointer shrink-0"
                title="Lưu chú thích"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCaptionDraft(photo.caption || "");
                  setEditingCaption(false);
                }}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
                title="Hủy"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 min-w-0">
              {photo.caption ? (
                <p className="text-sm font-medium text-white truncate">
                  {photo.caption}
                </p>
              ) : onUpdateCaption ? (
                <button
                  type="button"
                  onClick={() => {
                    setCaptionDraft("");
                    setEditingCaption(true);
                  }}
                  className="text-xs text-white/50 hover:text-white/85 italic cursor-pointer"
                >
                  + Thêm chú thích ảnh
                </button>
              ) : null}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onUpdateCaption && !editingCaption && (
            <button
              type="button"
              onClick={() => {
                setCaptionDraft(photo.caption || "");
                setEditingCaption(true);
              }}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white/85 transition-colors cursor-pointer"
              title="Sửa chú thích ảnh"
            >
              <Edit3 className="w-4 h-4" />
            </button>
          )}
          {onSetCover && (
            <button
              type="button"
              onClick={() => onSetCover(photo.id)}
              className={`p-2 rounded-full transition-colors cursor-pointer ${
                isCover
                  ? "bg-[#C86446] text-white"
                  : "bg-white/10 hover:bg-white/20 text-white/85"
              }`}
              title={isCover ? "Đang là ảnh bìa" : "Đặt làm ảnh bìa album"}
            >
              <Star className={`w-4 h-4 ${isCover ? "fill-current" : ""}`} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            className={`p-2 rounded-full transition-colors cursor-pointer ${
              showInfo
                ? "bg-white text-[#12100E]"
                : "bg-white/10 hover:bg-white/20 text-white"
            }`}
            title="Thông tin EXIF"
          >
            <Info className="w-4 h-4" />
          </button>
          {onDelete && (
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleDeletePhoto()}
              className="p-2 rounded-full bg-white/10 hover:bg-red-500/80 disabled:opacity-50 text-white transition-colors cursor-pointer"
              title="Xóa ảnh"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main image stage */}
      <div className="relative flex-1 flex items-center justify-center p-3 sm:p-6 overflow-hidden">
        {hasPrev && (
          <button
            type="button"
            onClick={() => onNavigate(currentIndex - 1)}
            className="absolute left-3 z-10 p-2.5 rounded-full bg-black/50 hover:bg-black/80 text-white border border-white/15 cursor-pointer"
            aria-label="Ảnh trước"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <img
          key={photo.id}
          src={photo.url}
          alt={photo.caption || "Ảnh kỷ niệm"}
          className="max-h-full max-w-full object-contain rounded-xl select-none shadow-2xl animate-lightbox-zoom"
        />

        {hasNext && (
          <button
            type="button"
            onClick={() => onNavigate(currentIndex + 1)}
            className="absolute right-3 z-10 p-2.5 rounded-full bg-black/50 hover:bg-black/80 text-white border border-white/15 cursor-pointer"
            aria-label="Ảnh tiếp theo"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* EXIF Footer panel */}
      {showInfo && (
        <div className="px-4 py-3 pb-safe bg-black/55 border-t border-white/10">
          <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-white/85">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#F6B8A3]" />
                {formatVietnameseDate(photo.exif.takenAt || photo.createdAt)}
              </span>

              {photo.exif.camera && (
                <span className="inline-flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-[#F6B8A3]" />
                  {photo.exif.camera}
                </span>
              )}

              {(photo.exif.focalLength ||
                photo.exif.aperture ||
                photo.exif.iso) && (
                <span className="inline-flex items-center gap-1.5 text-white/70">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#F6B8A3]" />
                  {[
                    photo.exif.focalLength,
                    photo.exif.aperture,
                    photo.exif.iso ? `ISO ${photo.exif.iso}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              )}

              {typeof photo.exif.latitude === "number" &&
                typeof photo.exif.longitude === "number" && (
                  <span className="inline-flex items-center gap-1.5 text-white/70">
                    <MapPin className="w-3.5 h-3.5 text-[#F6B8A3]" />
                    {photo.exif.latitude.toFixed(4)},{" "}
                    {photo.exif.longitude.toFixed(4)}
                  </span>
                )}
            </div>

            {photo.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {photo.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded-full bg-white/12 text-[11px] text-white/90"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
