"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  Edit3,
  MapPin,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import { useMemories } from "@/context/MemoryContext";
import { formatVietnameseDate } from "@/lib/exif";
import { PhotoLightbox } from "./PhotoLightbox";
import { EditAlbumModal } from "./EditAlbumModal";

interface AlbumDetailViewProps {
  albumId: string;
  onBack: () => void;
  onJumpToMap: (albumId: string) => void;
  onAddPhotosToAlbum: (albumId: string) => void;
}

export function AlbumDetailView({
  albumId,
  onBack,
  onJumpToMap,
  onAddPhotosToAlbum,
}: AlbumDetailViewProps) {
  const {
    albums,
    getAlbumPhotos,
    getAlbumCover,
    setAlbumCover,
    deletePhoto,
    deleteAlbum,
    updateAlbumNote,
    updateAlbum,
    updatePhotoCaption,
  } = useMemories();

  const album = albums.find((a) => a.id === albumId);
  const albumPhotos = getAlbumPhotos(albumId);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(album?.note || "");
  const [editingAlbum, setEditingAlbum] = useState(false);
  const [deletingAlbum, setDeletingAlbum] = useState(false);

  if (!album) {
    return (
      <div className="py-16 text-center space-y-3">
        <p className="text-sm text-[#6B625B]">Không tìm thấy album này.</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-full bg-[#1F1B18] text-white text-xs font-semibold cursor-pointer"
        >
          Quay lại
        </button>
      </div>
    );
  }

  const coverUrl = getAlbumCover(album);

  const handleSaveNote = async () => {
    try {
      await updateAlbumNote(album.id, noteDraft.trim());
      setEditingNote(false);
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Không thể lưu ghi chú."
      );
    }
  };

  const handleDeleteAlbum = async () => {
    if (deletingAlbum) return;
    if (
      window.confirm(
        `Bạn có chắc muốn xóa vĩnh viễn album "${album.title}" và toàn bộ ${albumPhotos.length} ảnh khỏi database?`
      )
    ) {
      setDeletingAlbum(true);
      try {
        await deleteAlbum(album.id);
        onBack();
      } catch (err) {
        window.alert(
          err instanceof Error
            ? err.message
            : "Không thể xóa album khỏi database."
        );
      } finally {
        setDeletingAlbum(false);
      }
    }
  };

  return (
    <div className="space-y-6 pb-28 md:pb-12">
      {/* Hero Cover */}
      <div className="relative rounded-[28px] overflow-hidden min-h-[260px] sm:min-h-[320px] bg-[#26211E] text-white shadow-[0_14px_40px_rgba(31,27,24,0.16)]">
        {coverUrl && (
          <img
            src={coverUrl}
            alt={album.title}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#161210]/90 via-[#161210]/35 to-black/30" />

        <div className="relative z-10 p-4 sm:p-6 min-h-[260px] sm:min-h-[320px] flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 bg-black/40 hover:bg-black/60 backdrop-blur-md text-white text-xs font-semibold px-3.5 py-2 rounded-full transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Quay lại
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditingAlbum(true)}
                className="inline-flex items-center gap-1.5 bg-black/40 hover:bg-black/60 backdrop-blur-md text-white text-xs font-semibold px-3.5 py-2 rounded-full transition-colors cursor-pointer"
                title="Sửa thông tin chuyến đi"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sửa chuyến đi</span>
              </button>
              <button
                type="button"
                onClick={() => onJumpToMap(album.id)}
                className="inline-flex items-center gap-1.5 bg-white/90 hover:bg-white text-[#1F1B18] text-xs font-semibold px-3.5 py-2 rounded-full transition-colors cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-[#C86446]" />
                Xem bản đồ
              </button>
              <button
                type="button"
                disabled={deletingAlbum}
                onClick={() => void handleDeleteAlbum()}
                className="p-2 rounded-full bg-black/40 hover:bg-red-600 disabled:opacity-50 text-white transition-colors cursor-pointer"
                title="Xóa album"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3 text-xs text-white/85">
              <span className="inline-flex items-center gap-1 bg-white/15 backdrop-blur-sm px-2.5 py-1 rounded-full">
                <MapPin className="w-3.5 h-3.5 text-[#FFD2A6]" />
                {album.locationName}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#FFD2A6]" />
                {formatVietnameseDate(album.tripDate)}
              </span>
              <span>· {albumPhotos.length} bức ảnh</span>
            </div>

            <h1 className="font-serif text-2xl sm:text-4xl font-semibold leading-tight">
              {album.title}
            </h1>

            {album.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {album.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-[11px] font-medium bg-white/16 backdrop-blur-sm px-2.5 py-0.5 rounded-full"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Ghi chú chuyến đi */}
      <section className="bg-white border border-[#ECE4D8] rounded-[24px] p-5 shadow-[0_4px_18px_rgba(31,27,24,0.03)]">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C86446]">
            Ghi chú chuyến đi
          </h2>
          {!editingNote ? (
            <button
              type="button"
              onClick={() => {
                setNoteDraft(album.note);
                setEditingNote(true);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#6B625B] hover:text-[#1F1B18] cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Sửa
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSaveNote}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#4E6B5C] hover:text-[#2F473A] cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Lưu ghi chú
            </button>
          )}
        </div>

        {editingNote ? (
          <textarea
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            rows={3}
            placeholder="Viết lại cảm xúc đáng nhớ của chuyến đi..."
            className="w-full rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] p-3 text-sm text-[#1F1B18] focus:outline-none focus:border-[#C86446]"
          />
        ) : (
          <p className="font-serif text-sm sm:text-base text-[#3A332E] leading-relaxed italic">
            {album.note
              ? `“${album.note}”`
              : "Chưa có ghi chú nào. Bấm Sửa để viết lại vài dòng kỷ niệm."}
          </p>
        )}
      </section>

      {/* Lưới ảnh trong album */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#1F1B18]">
              Ảnh trong chuyến đi
            </h2>
            <p className="text-xs text-[#6B625B]">
              Tự động sắp xếp theo thời gian chụp (EXIF)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onAddPhotosToAlbum(album.id)}
            className="inline-flex items-center gap-1.5 bg-[#C86446] hover:bg-[#A94F34] text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Thêm ảnh
          </button>
        </div>

        {albumPhotos.length === 0 ? (
          <div className="bg-white border border-dashed border-[#DFD5C6] rounded-3xl p-10 text-center space-y-3">
            <p className="text-sm text-[#6B625B]">
              Album này chưa có ảnh nào.
            </p>
            <button
              type="button"
              onClick={() => onAddPhotosToAlbum(album.id)}
              className="px-4 py-2 rounded-full bg-[#C86446] text-white text-xs font-semibold cursor-pointer"
            >
              + Chọn ảnh từ thư viện
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
            {albumPhotos.map((photo, index) => {
              const isCover = album.coverPhotoId === photo.id;
              return (
                <div
                  key={photo.id}
                  onClick={() => setLightboxIndex(index)}
                  className="group relative aspect-[4/5] rounded-2xl overflow-hidden bg-[#EFE9DF] border border-[#ECE4D8] cursor-pointer shadow-sm"
                >
                  <img
                    src={photo.url}
                    alt={photo.caption || album.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                  />

                  {isCover && (
                    <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 bg-[#C86446] text-white text-[10px] font-semibold px-2 py-0.5 rounded-full shadow">
                      <Star className="w-2.5 h-2.5 fill-current" />
                      Ảnh bìa
                    </span>
                  )}

                  <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/75 via-black/30 to-transparent text-white">
                    {photo.caption && (
                      <p className="text-xs font-medium line-clamp-1">
                        {photo.caption}
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-2 text-[10px] text-white/80 mt-0.5">
                      <span>
                        {formatVietnameseDate(
                          photo.exif.takenAt || photo.createdAt
                        )}
                      </span>
                      {photo.exif.camera && (
                        <span className="inline-flex items-center gap-0.5 truncate max-w-[110px]">
                          <Camera className="w-2.5 h-2.5 shrink-0" />
                          {photo.exif.camera.replace(/^Apple\s+/i, "")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {lightboxIndex !== null && (
        <PhotoLightbox
          photos={albumPhotos}
          currentIndex={lightboxIndex}
          albumTitle={album.title}
          coverPhotoId={album.coverPhotoId}
          onClose={() => setLightboxIndex(null)}
          onNavigate={setLightboxIndex}
          onSetCover={(photoId) => setAlbumCover(album.id, photoId)}
          onUpdateCaption={updatePhotoCaption}
          onDelete={deletePhoto}
        />
      )}

      {editingAlbum && (
        <EditAlbumModal
          album={album}
          onClose={() => setEditingAlbum(false)}
          onSave={(input) => updateAlbum(album.id, input)}
        />
      )}
    </div>
  );
}
