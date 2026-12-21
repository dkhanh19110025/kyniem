"use client";

import React, { useState } from "react";
import { JournalDialog } from "./JournalDialog";
import { Calendar, Check, MapPin, Tag, X } from "lucide-react";
import { localDateInput } from "@/lib/exif";
import { Album } from "@/types/memory";
import { UpdateAlbumInput } from "@/context/MemoryContext";
import { locationTitle } from "@/lib/vietnam";
import { VietnamPlaces } from "./VietnamPlaces";
import { LocationPickerMap } from "./LocationPickerMap";

interface EditAlbumModalProps {
  album: Album;
  onClose: () => void;
  onSave: (input: UpdateAlbumInput) => Promise<void>;
}

function toDateInputValue(isoOrDate: string): string {
  if (!isoOrDate) return localDateInput();
  if (/^\d{4}-\d{2}-\d{2}/.test(isoOrDate)) return isoOrDate.slice(0, 10);
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return localDateInput();
  return localDateInput(parsed);
}

export function EditAlbumModal({
  album,
  onClose,
  onSave,
}: EditAlbumModalProps) {
  const [title, setTitle] = useState(album.title);
  const [locationName, setLocationName] = useState(album.locationName);
  const [latitude, setLatitude] = useState(album.latitude);
  const [longitude, setLongitude] = useState(album.longitude);
  const [tripDate, setTripDate] = useState(toDateInputValue(album.tripDate));
  const [note, setNote] = useState(album.note || "");
  const [tagsText, setTagsText] = useState(album.tags.join(", "));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Vui lòng nhập tên chuyến đi.");
      return;
    }
    if (!locationName.trim()) {
      setError("Vui lòng nhập tên địa điểm.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const tags = tagsText
        .split(/[,\n]+/)
        .map((t) => t.trim().toLowerCase().replace(/^#/, ""))
        .filter(Boolean);

      await onSave({
        title: title.trim(),
        locationName: locationName.trim(),
        latitude,
        longitude,
        tripDate,
        note: note.trim(),
        tags,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không thể lưu thay đổi chuyến đi."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <JournalDialog
      label="Sửa thông tin chuyến đi"
      onCancel={onClose}
      busy={saving}
    >
      <div
        className="fixed inset-0 z-[1150] bg-night/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-backdrop"
        onClick={saving ? undefined : onClose}
      >
        <div
          className="w-full sm:max-w-xl max-h-[92dvh] bg-paper text-ink rounded-t-[28px] sm:rounded-[28px] border border-edge shadow-2xl flex flex-col overflow-hidden animate-sheet-up"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-edge bg-white/80">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-clay">
                Chỉnh sửa kỷ niệm
              </p>
              <h2 className="font-serif text-xl font-semibold text-ink">
                Sửa thông tin chuyến đi
              </h2>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="p-2 rounded-full bg-linen hover:bg-edge text-muted transition-colors cursor-pointer"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form body */}
          <form
            onSubmit={handleSubmit}
            className="overflow-y-auto px-5 pt-4 space-y-4 pb-safe [--bottom-gap:1rem]"
          >
            {error && (
              <div className="rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs px-3.5 py-2.5">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-body">
                Tên chuyến đi
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Đà Lạt mùa hoa dã quỳ"
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-clay"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-body inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-clay" />
                  Ngày đi
                </label>
                <input
                  type="date"
                  value={tripDate}
                  onChange={(e) => setTripDate(e.target.value)}
                  className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-clay"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-body inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-clay" />
                  Tên địa điểm
                </label>
                <input
                  type="text"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  placeholder="VD: Đà Lạt, Lâm Đồng"
                  className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-clay"
                  required
                />
              </div>
            </div>

            {/* Interactive Map Picker */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-body">
                  Vị trí trên bản đồ (chạm để đổi ghim)
                </span>
                <span className="text-[11px] text-muted tabular-nums">
                  {latitude.toFixed(4)}, {longitude.toFixed(4)}
                </span>
              </div>
              <VietnamPlaces
                onChoose={(place) => {
                  setLocationName(locationTitle(place));
                  setLatitude(place.latitude);
                  setLongitude(place.longitude);
                }}
              />
              <LocationPickerMap
                latitude={latitude}
                longitude={longitude}
                onChange={(lat, lng) => {
                  setLatitude(lat);
                  setLongitude(lng);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-body inline-flex items-center gap-1">
                <Tag className="w-3.5 h-3.5 text-clay" />
                Thẻ phân loại (cách nhau bởi dấu phẩy)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="VD: biển, bạn bè, hoàng hôn"
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-clay"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-body">
                Ghi chú chuyến đi
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder="Viết lại cảm xúc đáng nhớ của chuyến đi..."
                className="w-full rounded-xl border border-line bg-white p-3 text-sm text-ink focus:outline-none focus:border-clay"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2.5 rounded-full text-xs font-semibold bg-linen hover:bg-edge text-body transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold bg-clay hover:bg-brick disabled:opacity-60 text-white shadow-sm transition-colors cursor-pointer"
              >
                <Check className="w-4 h-4" />
                {saving ? "Đang lưu..." : "Lưu thay đổi"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </JournalDialog>
  );
}
