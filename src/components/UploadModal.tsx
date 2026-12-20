"use client";

import React, { useEffect, useRef, useState } from "react";
import { JournalDialog } from "./JournalDialog";
import {
  Calendar,
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  MapPin,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { UploadPhotoDraft, useMemories } from "@/context/MemoryContext";
import { VIETNAM_LOCATION_PRESETS } from "@/lib/sampleData";
import {
  compressImageToBlob,
  extractPhotoExif,
  formatVietnameseDate,
  localDateInput,
} from "@/lib/exif";
import { PhotoExif } from "@/types/memory";
import { LocationPickerMap } from "./LocationPickerMap";

interface PendingPhoto {
  id: string;
  blob: Blob;
  previewUrl: string;
  caption: string;
  exif: PhotoExif;
  width?: number;
  height?: number;
}

interface UploadModalProps {
  defaultAlbumId?: string | null;
  onClose: () => void;
  onSaved: (albumId: string) => void;
}

export function UploadModal({
  defaultAlbumId,
  onClose,
  onSaved,
}: UploadModalProps) {
  const { albums, createAlbumWithFiles, uploadPhotosToAlbum } = useMemories();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const previews = useRef(new Set<string>());
  const processing = useRef(false);
  useEffect(() => {
    const urls = previews.current;
    return () => {
      processing.current = false;
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const [mode, setMode] = useState<"new" | "existing">(
    defaultAlbumId ? "existing" : "new"
  );
  const [targetAlbumId, setTargetAlbumId] = useState<string>(
    defaultAlbumId || albums[0]?.id || ""
  );

  // New album fields
  const [title, setTitle] = useState("");
  const [locationName, setLocationName] = useState("Đà Lạt, Lâm Đồng");
  const [latitude, setLatitude] = useState(11.9404);
  const [longitude, setLongitude] = useState(108.4583);
  const [tripDate, setTripDate] = useState(() => localDateInput());
  const [note, setNote] = useState("");
  const [tagsInput, setTagsInput] = useState("");

  const [pendingPhotos, setPendingPhotos] = useState<PendingPhoto[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [gpsDetectedMessage, setGpsDetectedMessage] = useState<string | null>(
    null
  );

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files?.length || processing.current || isUploading) return;
    processing.current = true;
    setIsProcessing(true);
    setErrorMsg(null);

    try {
      const processed: PendingPhoto[] = [];
      let detectedLat: number | undefined;
      let detectedLng: number | undefined;
      let detectedDate: string | undefined;

      for (const file of Array.from(files)) {
        if (
          !file.type.startsWith("image/") &&
          !/\.(heic|heif|jpg|jpeg|png|webp)$/i.test(file.name)
        ) {
          continue;
        }
        // Đọc EXIF TRƯỚC khi nén ảnh (vì nén qua Canvas sẽ làm mất metadata EXIF)
        const exif = await extractPhotoExif(file);

        if (
          detectedLat === undefined &&
          typeof exif.latitude === "number" &&
          typeof exif.longitude === "number"
        ) {
          detectedLat = exif.latitude;
          detectedLng = exif.longitude;
        }

        if (!detectedDate && exif.takenAt) {
          detectedDate = localDateInput(new Date(exif.takenAt));
        }

        let blob: Blob = file;
        let previewUrl = "";
        let width: number | undefined;
        let height: number | undefined;
        try {
          const compressed = await compressImageToBlob(file);
          blob = compressed.blob;
          previewUrl = compressed.previewUrl;
          width = compressed.width;
          height = compressed.height;
        } catch {
          previewUrl = URL.createObjectURL(file);
        }

        if (!processing.current) {
          URL.revokeObjectURL(previewUrl);
          return;
        }
        previews.current.add(previewUrl);
        processed.push({
          id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          blob,
          previewUrl,
          caption: "",
          exif,
          width,
          height,
        });
      }

      setPendingPhotos((prev) => [...prev, ...processed]);

      if (detectedLat !== undefined && detectedLng !== undefined) {
        setLatitude(detectedLat);
        setLongitude(detectedLng);
        setGpsDetectedMessage(
          `Đã tự lấy tọa độ GPS từ EXIF (${detectedLat.toFixed(
            4
          )}, ${detectedLng.toFixed(4)})`
        );
      }

      if (detectedDate && mode === "new") {
        setTripDate(detectedDate);
      }
    } finally {
      processing.current = false;
      setIsProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const parsedTags = Array.from(
    new Set(
      tagsInput
        .split(/[,\s]+/)
        .map((t) => t.trim().toLowerCase().replace(/^#/, ""))
        .filter(Boolean)
    )
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pendingPhotos.length === 0 || isUploading || isProcessing) return;
    if (mode === "new" && !title.trim()) {
      setErrorMsg("Vui lòng nhập tên chuyến đi.");
      return;
    }

    setIsUploading(true);
    setErrorMsg(null);
    setUploadProgress({ done: 0, total: pendingPhotos.length });

    try {
      const drafts: UploadPhotoDraft[] = pendingPhotos.map((p) => ({
        blob: p.blob,
        caption: p.caption.trim() || undefined,
        exif: p.exif,
        width: p.width,
        height: p.height,
      }));

      if (mode === "existing" && targetAlbumId) {
        await uploadPhotosToAlbum(
          targetAlbumId,
          drafts,
          parsedTags,
          (done, total) => setUploadProgress({ done, total })
        );
        onSaved(targetAlbumId);
        return;
      }

      const savedAlbumId = await createAlbumWithFiles(
        {
          title: title.trim() || `Chuyến đi ${locationName}`,
          locationName: locationName.trim() || "Việt Nam",
          latitude,
          longitude,
          tripDate,
          note: note.trim(),
          tags: parsedTags,
        },
        drafts,
        (done, total) => setUploadProgress({ done, total })
      );
      onSaved(savedAlbumId);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Có lỗi khi tải ảnh lên. Bạn thử lại nhé."
      );
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
    }
  };

  return (
    <JournalDialog
      label="Lưu kỷ niệm mới"
      onCancel={onClose}
      busy={isUploading}
    >
      <div className="fixed inset-0 bg-night/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-backdrop">
        <div className="bg-paper w-full sm:max-w-xl max-h-[92dvh] rounded-t-[28px] sm:rounded-[28px] border border-edge shadow-2xl flex flex-col overflow-hidden animate-sheet-up">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-edge">
            <div>
              <h2 className="font-serif text-lg font-semibold text-ink">
                Lưu kỷ niệm mới
              </h2>
              <p className="text-[11px] text-muted">
                Tự động đọc ngày chụp và vị trí từ ảnh
              </p>
            </div>
            <button
              type="button"
              disabled={isUploading}
              onClick={onClose}
              className="p-2 rounded-full bg-linen hover:bg-edge text-ink cursor-pointer disabled:opacity-40"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form body */}
          <form
            id="memory-upload"
            inert={isUploading}
            onSubmit={(e) => void handleSave(e)}
            className="flex-1 overflow-y-auto px-5 py-4 space-y-5"
          >
            {/* Mode switcher */}
            <div className="grid grid-cols-2 gap-1.5 bg-linen p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => setMode("new")}
                className={`py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  mode === "new" ? "bg-white text-ink shadow-sm" : "text-muted"
                }`}
              >
                Tạo album mới
              </button>
              <button
                type="button"
                onClick={() => setMode("existing")}
                disabled={albums.length === 0}
                className={`py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-40 ${
                  mode === "existing"
                    ? "bg-white text-ink shadow-sm"
                    : "text-muted"
                }`}
              >
                Album có sẵn
              </button>
            </div>

            {/* Photo Picker (Native iOS Photo Library compatible) */}
            <div className="space-y-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => void handleFilesSelected(e.target.files)}
                className="hidden"
              />
              <button
                type="button"
                disabled={isUploading || isProcessing}
                onClick={() => fileInputRef.current?.click()}
                className="w-full border-2 border-dashed border-line hover:border-clay bg-white rounded-2xl p-5 flex flex-col items-center justify-center gap-2 text-center transition-colors cursor-pointer disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-7 h-7 text-clay animate-spin" />
                    <span className="text-xs font-medium text-ink">
                      Đang đọc EXIF và nén nhẹ ảnh...
                    </span>
                  </>
                ) : (
                  <>
                    <div className="w-11 h-11 rounded-full bg-peach text-clay flex items-center justify-center">
                      <ImagePlus className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        Chọn ảnh từ thư viện
                      </p>
                      <p className="text-[11px] text-muted mt-0.5">
                        Bạn có thể chọn nhiều ảnh cùng lúc.
                      </p>
                    </div>
                  </>
                )}
              </button>

              {gpsDetectedMessage && (
                <div className="flex items-center gap-2 text-xs text-[#2F5A46] bg-[#E8F3ED] border border-[#C6E2D3] px-3 py-2 rounded-xl">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{gpsDetectedMessage}</span>
                </div>
              )}

              {errorMsg && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-xl">
                  {errorMsg}
                </div>
              )}

              {/* Preview selected photos with EXIF chips */}
              {pendingPhotos.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-body">
                    Đã chọn {pendingPhotos.length} ảnh:
                  </p>
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {pendingPhotos.map((item) => (
                      <div
                        key={item.id}
                        className="flex gap-3 bg-white border border-edge rounded-2xl p-2.5 items-center"
                      >
                        <img
                          src={item.previewUrl}
                          alt=""
                          className="w-16 h-16 rounded-xl object-cover shrink-0 bg-linen"
                        />
                        <div className="flex-1 min-w-0 space-y-1">
                          <input
                            type="text"
                            value={item.caption}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPendingPhotos((prev) =>
                                prev.map((p) =>
                                  p.id === item.id ? { ...p, caption: val } : p
                                )
                              );
                            }}
                            placeholder="Thêm chú thích ngắn cho ảnh này..."
                            className="w-full text-xs bg-paper border border-edge rounded-lg px-2.5 py-1.5 text-ink focus:outline-none focus:border-clay"
                          />
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-muted">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-clay" />
                              {formatVietnameseDate(item.exif.takenAt)}
                            </span>
                            {item.exif.camera && (
                              <span className="inline-flex items-center gap-1 truncate max-w-[140px]">
                                <Camera className="w-3 h-3 text-clay" />
                                {item.exif.camera}
                              </span>
                            )}
                            {typeof item.exif.latitude === "number" && (
                              <span className="inline-flex items-center gap-0.5 text-pine font-medium">
                                <MapPin className="w-3 h-3" />
                                Có GPS
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isUploading}
                          onClick={() => {
                            URL.revokeObjectURL(item.previewUrl);
                            previews.current.delete(item.previewUrl);
                            setPendingPhotos((prev) =>
                              prev.filter((p) => p.id !== item.id)
                            );
                          }}
                          className="p-1.5 text-muted hover:text-red-600 cursor-pointer"
                          aria-label="Bỏ ảnh"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {mode === "existing" ? (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-body">
                  Chọn album
                </label>
                <select
                  value={targetAlbumId}
                  onChange={(e) => setTargetAlbumId(e.target.value)}
                  className="w-full bg-white border border-edge rounded-xl px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-clay"
                >
                  {albums.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} ({a.locationName})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-body">
                      Tên chuyến đi *
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="VD: Cuối tuần đi biển Vũng Tàu"
                      className="w-full bg-white border border-edge rounded-xl px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-clay"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-body">
                      Ngày đi
                    </label>
                    <input
                      required
                      type="date"
                      value={tripDate}
                      onChange={(e) => setTripDate(e.target.value)}
                      className="w-full bg-white border border-edge rounded-xl px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-clay"
                    />
                  </div>
                </div>

                {/* Địa điểm & Ghim trên bản đồ */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-body flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-clay" />
                    Địa điểm & Ghim bản đồ
                  </label>
                  <input
                    type="text"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    placeholder="Tên địa điểm (VD: Đà Lạt, Lâm Đồng)"
                    className="w-full bg-white border border-edge rounded-xl px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-clay"
                  />
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {VIETNAM_LOCATION_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => {
                          setLocationName(preset.name);
                          setLatitude(preset.latitude);
                          setLongitude(preset.longitude);
                        }}
                        className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                          locationName === preset.name
                            ? "bg-ink text-white border-ink"
                            : "bg-white text-muted border-edge hover:border-clay"
                        }`}
                      >
                        {preset.name.split(",")[0]}
                      </button>
                    ))}
                  </div>

                  <LocationPickerMap
                    latitude={latitude}
                    longitude={longitude}
                    onChange={(lat, lng) => {
                      setLatitude(lat);
                      setLongitude(lng);
                    }}
                  />
                </div>

                {/* Ghi chú */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-body">
                    Ghi chú ngắn
                  </label>
                  <textarea
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Hôm đó trời mưa nhưng vui, uống ly cà phê nóng..."
                    className="w-full bg-white border border-edge rounded-xl px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-clay"
                  />
                </div>
              </>
            )}

            {/* Tags */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-body flex items-center gap-1">
                <Tag className="w-3.5 h-3.5 text-clay" />
                Thẻ (Tags) — cách nhau bằng dấu phẩy hoặc khoảng trắng
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="#dalat #bien #banbe #hoanghon"
                className="w-full bg-white border border-edge rounded-xl px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-clay"
              />
            </div>
          </form>

          {/* Footer */}
          <div className="px-4 sm:px-5 pt-3.5 pb-safe [--bottom-gap:0.875rem] bg-white border-t border-edge flex items-center justify-between gap-3">
            <span role="status" className="text-xs text-muted">
              {isUploading && uploadProgress
                ? `Đang tải lên ${uploadProgress.done}/${uploadProgress.total} ảnh...`
                : pendingPhotos.length > 0
                  ? `Sẵn sàng lưu ${pendingPhotos.length} ảnh`
                  : "Chọn ít nhất 1 ảnh để lưu"}
            </span>
            <button
              type="submit"
              form="memory-upload"
              disabled={
                pendingPhotos.length === 0 || isProcessing || isUploading
              }
              className="inline-flex items-center gap-1.5 bg-clay hover:bg-brick disabled:bg-edge disabled:text-muted text-white text-sm font-semibold shrink-0 px-4 py-2.5 rounded-full shadow-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {isUploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              {isUploading ? "Đang lưu..." : "Lưu kỷ niệm"}
            </button>
          </div>
        </div>
      </div>
    </JournalDialog>
  );
}
