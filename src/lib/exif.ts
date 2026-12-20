import { PhotoExif } from "@/types/memory";

export async function extractPhotoExif(file: File): Promise<PhotoExif> {
  try {
    const { default: exifr } = await import("exifr");
    const data = await exifr.parse(file, {
      gps: true,
      tiff: true,
      exif: true,
    });

    if (!data) {
      return {
        takenAt: file.lastModified
          ? new Date(file.lastModified).toISOString()
          : new Date().toISOString(),
      };
    }

    const rawDate =
      data.DateTimeOriginal || data.CreateDate || data.ModifyDate || null;
    const takenAt =
      rawDate instanceof Date
        ? rawDate.toISOString()
        : typeof rawDate === "string"
          ? new Date(rawDate).toISOString()
          : file.lastModified
            ? new Date(file.lastModified).toISOString()
            : new Date().toISOString();

    const make = typeof data.Make === "string" ? data.Make.trim() : "";
    const model = typeof data.Model === "string" ? data.Model.trim() : "";
    let camera: string | undefined;
    if (make && model) {
      camera = model.toLowerCase().startsWith(make.toLowerCase())
        ? model
        : `${make} ${model}`;
    } else if (model || make) {
      camera = model || make;
    }

    const focalLength =
      typeof data.FocalLength === "number"
        ? `${Math.round(data.FocalLength)}mm`
        : undefined;
    const aperture =
      typeof data.FNumber === "number"
        ? `f/${Number(data.FNumber.toFixed(1))}`
        : undefined;
    const iso = typeof data.ISO === "number" ? data.ISO : undefined;

    return {
      takenAt,
      camera,
      latitude:
        typeof data.latitude === "number" && !Number.isNaN(data.latitude)
          ? Number(data.latitude.toFixed(5))
          : undefined,
      longitude:
        typeof data.longitude === "number" && !Number.isNaN(data.longitude)
          ? Number(data.longitude.toFixed(5))
          : undefined,
      focalLength,
      aperture,
      iso,
    };
  } catch {
    return {
      takenAt: file.lastModified
        ? new Date(file.lastModified).toISOString()
        : new Date().toISOString(),
    };
  }
}

export async function compressImageToDataUrl(
  file: File,
  maxDimension = 1600,
  quality = 0.82
): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Canvas not supported"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        URL.revokeObjectURL(objectUrl);
        resolve({ dataUrl, width, height });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(objectUrl);
      reject(err);
    };
    img.src = objectUrl;
  });
}

export async function compressImageToBlob(
  file: File,
  maxDimension = 1800,
  quality = 0.84
): Promise<{ blob: Blob; previewUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Canvas not supported"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              reject(new Error("Failed to compress image"));
              return;
            }
            const previewUrl = URL.createObjectURL(blob);
            resolve({ blob, previewUrl, width, height });
          },
          "image/jpeg",
          quality
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(objectUrl);
      reject(err);
    };
    img.src = objectUrl;
  });
}

// A date input describes the local calendar day, even for shots taken before 07:00 in Vietnam.
export function localDateInput(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function formatVietnameseDate(dateStr?: string): string {
  if (!dateStr) return "Chưa rõ ngày";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function formatMonthYear(dateStr?: string): string {
  if (!dateStr) return "Khác";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "Khác";
  return `Tháng ${d.getMonth() + 1}, ${d.getFullYear()}`;
}
