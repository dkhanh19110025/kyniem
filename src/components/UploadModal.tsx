"use client";

import React, { useRef, useState } from "react";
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
  const [tripDate, setTripDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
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
    if (!files || files.length === 0) return;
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
          detectedDate = exif.takenAt.slice(0, 10);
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
    if (pendingPhotos.length === 0 || isUploading) return;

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
    <div className="fixed inset-0 z-[900] bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-backdrop">
      <div className="bg-[#FAF7F2] w-full sm:max-w-xl max-h-[92dvh] rounded-t-[28px] sm:rounded-[28px] border border-[#E8E0D4] shadow-2xl flex flex-col overflow-hidden animate-sheet-up">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#ECE4D8]">
          <div>
            <h2 className="font-serif text-lg font-semibold text-[#1F1B18]">
              Lưu kỷ niệm mới
            </h2>
            <p className="text-[11px] text-[#6B625B]">
              Chọn nhiều ảnh từ thư viện iPhone · Tự đọc EXIF & GPS
            </p>
          </div>
          <button
            type="button"
            disabled={isUploading}
            onClick={onClose}
            className="p-2 rounded-full bg-[#F2ECE1] hover:bg-[#E7DDD0] text-[#1F1B18] cursor-pointer disabled:opacity-40"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form body */}
        <form
          onSubmit={(e) => void handleSave(e)}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-5"
        >
          {/* Mode switcher */}
          <div className="grid grid-cols-2 gap-1.5 bg-[#EFE9DF] p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => setMode("new")}
              className={`py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                mode === "new"
                  ? "bg-white text-[#1F1B18] shadow-sm"
                  : "text-[#6B625B]"
              }`}
            >
              Tạo Album mới
            </button>
            <button
              type="button"
              onClick={() => setMode("existing")}
              disabled={albums.length === 0}
              className={`py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-40 ${
                mode === "existing"
                  ? "bg-white text-[#1F1B18] shadow-sm"
                  : "text-[#6B625B]"
              }`}
            >
              Thêm vào Album có sẵn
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
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="w-full border-2 border-dashed border-[#D8CBB8] hover:border-[#C86446] bg-white rounded-2xl p-5 flex flex-col items-center justify-center gap-2 text-center transition-colors cursor-pointer disabled:opacity-50"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-7 h-7 text-[#C86446] animate-spin" />
                  <span className="text-xs font-medium text-[#1F1B18]">
                    Đang đọc EXIF và nén nhẹ ảnh...
                  </span>
                </>
              ) : (
                <>
                  <div className="w-11 h-11 rounded-full bg-[#FBF0EC] text-[#C86446] flex items-center justify-center">
                    <ImagePlus className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#1F1B18]">
                      Chọn ảnh từ thư viện iPhone / máy tính
                    </p>
                    <p className="text-[11px] text-[#6B625B] mt-0.5">
                      Chọn nhiều ảnh cùng lúc · Tự động đọc ngày chụp, máy ảnh & tọa độ GPS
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
                <p className="text-xs font-semibold text-[#5C534C]">
                  Đã chọn {pendingPhotos.length} ảnh:
                </p>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {pendingPhotos.map((item) => (
                    <div
                      key={item.id}
                      className="flex gap-3 bg-white border border-[#ECE4D8] rounded-2xl p-2.5 items-center"
                    >
                      <img
                        src={item.previewUrl}
                        alt=""
                        className="w-16 h-16 rounded-xl object-cover shrink-0 bg-[#EFE9DF]"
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
                          className="w-full text-xs bg-[#FAF7F2] border border-[#E8E0D4] rounded-lg px-2.5 py-1.5 text-[#1F1B18] focus:outline-none focus:border-[#C86446]"
                        />
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-[#6B625B]">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-[#C86446]" />
                            {formatVietnameseDate(item.exif.takenAt)}
                          </span>
                          {item.exif.camera && (
                            <span className="inline-flex items-center gap-1 truncate max-w-[140px]">
                              <Camera className="w-3 h-3 text-[#C86446]" />
                              {item.exif.camera}
                            </span>
                          )}
                          {typeof item.exif.latitude === "number" && (
                            <span className="inline-flex items-center gap-0.5 text-[#4E6B5C] font-medium">
                              <MapPin className="w-3 h-3" />
                              Có GPS
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isUploading}
                        onClick={() =>
                          setPendingPhotos((prev) =>
                            prev.filter((p) => p.id !== item.id)
                          )
                        }
                        className="p-1.5 text-[#8A7F76] hover:text-red-600 cursor-pointer"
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
              <label className="text-xs font-semibold text-[#5C534C]">
                Chọn Album muốn thêm ảnh vào
              </label>
              <select
                value={targetAlbumId}
                onChange={(e) => setTargetAlbumId(e.target.value)}
                className="w-full bg-white border border-[#E8E0D4] rounded-xl px-3.5 py-2.5 text-sm text-[#1F1B18] focus:outline-none focus:border-[#C86446]"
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
                  <label className="text-xs font-semibold text-[#5C534C]">
                    Tên chuyến đi / Album *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="VD: Cuối tuần đi biển Vũng Tàu"
                    className="w-full bg-white border border-[#E8E0D4] rounded-xl px-3.5 py-2.5 text-sm text-[#1F1B18] focus:outline-none focus:border-[#C86446]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#5C534C]">
                    Ngày đi
                  </label>
                  <input
                    type="date"
                    value={tripDate}
                    onChange={(e) => setTripDate(e.target.value)}
                    className="w-full bg-white border border-[#E8E0D4] rounded-xl px-3.5 py-2.5 text-sm text-[#1F1B18] focus:outline-none focus:border-[#C86446]"
                  />
                </div>
              </div>

              {/* Địa điểm & Ghim trên bản đồ */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-[#5C534C] flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#C86446]" />
                  Địa điểm & Ghim bản đồ
                </label>
                <input
                  type="text"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  placeholder="Tên địa điểm (VD: Đà Lạt, Lâm Đồng)"
                  className="w-full bg-white border border-[#E8E0D4] rounded-xl px-3.5 py-2.5 text-sm text-[#1F1B18] focus:outline-none focus:border-[#C86446]"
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
                          ? "bg-[#1F1B18] text-white border-[#1F1B18]"
                          : "bg-white text-[#6B625B] border-[#E8E0D4] hover:border-[#C86446]"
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
                <label className="text-xs font-semibold text-[#5C534C]">
                  Ghi chú ngắn
                </label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Hôm đó trời mưa nhưng vui, uống ly cà phê nóng..."
                  className="w-full bg-white border border-[#E8E0D4] rounded-xl px-3.5 py-2.5 text-sm text-[#1F1B18] focus:outline-none focus:border-[#C86446]"
                />
              </div>
            </>
          )}

          {/* Tags */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#5C534C] flex items-center gap-1">
              <Tag className="w-3.5 h-3.5 text-[#C86446]" />
              Thẻ (Tags) — cách nhau bằng dấu phẩy hoặc khoảng trắng
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="#dalat #bien #banbe #hoanghon"
              className="w-full bg-white border border-[#E8E0D4] rounded-xl px-3.5 py-2.5 text-sm text-[#1F1B18] focus:outline-none focus:border-[#C86446]"
            />
          </div>
        </form>

        {/* Footer */}
        <div className="px-5 py-3.5 pb-safe bg-white border-t border-[#ECE4D8] flex items-center justify-between gap-3">
          <span className="text-xs text-[#6B625B]">
            {isUploading && uploadProgress
              ? `Đang tải lên ${uploadProgress.done}/${uploadProgress.total} ảnh...`
              : pendingPhotos.length > 0
              ? `Sẵn sàng lưu ${pendingPhotos.length} ảnh`
              : "Chọn ít nhất 1 ảnh để lưu"}
          </span>
          <button
            type="button"
            onClick={(e) => void handleSave(e)}
            disabled={pendingPhotos.length === 0 || isProcessing || isUploading}
            className="inline-flex items-center gap-1.5 bg-[#C86446] hover:bg-[#A94F34] disabled:bg-[#D8CFC4] text-white text-sm font-semibold px-5 py-2.5 rounded-full shadow-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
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
  );
}
