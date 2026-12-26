"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import { Album, PhotoExif, PhotoItem } from "@/types/memory";
import { supabase } from "@/lib/supabase";

export interface UploadPhotoDraft {
  blob: Blob;
  caption?: string;
  exif: PhotoExif;
  width?: number;
  height?: number;
}

export interface CreateAlbumInput {
  title: string;
  locationName: string;
  latitude: number;
  longitude: number;
  tripDate: string;
  note: string;
  tags: string[];
}

export type UpdateAlbumInput = CreateAlbumInput;

interface AlbumRow {
  id: string;
  user_id: string;
  title: string;
  location_name: string;
  latitude: number;
  longitude: number;
  trip_date: string;
  note: string;
  tags: string[];
  cover_photo_id: string | null;
  created_at: string;
}

interface PhotoRow {
  id: string;
  user_id: string;
  album_id: string;
  storage_path: string;
  caption: string | null;
  tags: string[];
  taken_at: string | null;
  camera: string | null;
  latitude: number | null;
  longitude: number | null;
  focal_length: string | null;
  aperture: string | null;
  iso: number | null;
  width: number | null;
  height: number | null;
  created_at: string;
}

interface MemoryContextValue {
  user: User | null;
  authChecked: boolean;
  albums: Album[];
  photos: PhotoItem[];
  isLoaded: boolean;
  loadError: string | null;
  allTags: { tag: string; count: number }[];
  getAlbumPhotos: (albumId: string) => PhotoItem[];
  getAlbumCover: (album: Album) => string | undefined;
  createAlbumWithFiles: (
    input: CreateAlbumInput,
    drafts: UploadPhotoDraft[],
    onProgress?: (done: number, total: number) => void,
  ) => Promise<string>;
  uploadPhotosToAlbum: (
    albumId: string,
    drafts: UploadPhotoDraft[],
    tags: string[],
    onProgress?: (done: number, total: number) => void,
  ) => Promise<void>;
  deletePhoto: (photoId: string) => Promise<void>;
  deleteAlbum: (albumId: string) => Promise<void>;
  setAlbumCover: (albumId: string, photoId: string) => Promise<void>;
  updateAlbumNote: (albumId: string, note: string) => Promise<void>;
  updateAlbum: (albumId: string, input: UpdateAlbumInput) => Promise<void>;
  updatePhotoCaption: (photoId: string, caption: string) => Promise<void>;
  refreshMemories: () => Promise<void>;
  signOut: () => Promise<void>;
}

const MemoryContext = createContext<MemoryContextValue | null>(null);

function normalizeTags(tags: string[]) {
  if (!Array.isArray(tags)) return [];
  return Array.from(
    new Set(
      tags.map((t) => t.trim().toLowerCase().replace(/^#/, "")).filter(Boolean),
    ),
  );
}

function mapAlbumRow(row: AlbumRow): Album {
  return {
    id: row.id,
    title: row.title,
    locationName: row.location_name,
    latitude: row.latitude,
    longitude: row.longitude,
    tripDate: row.trip_date,
    note: row.note || "",
    tags: normalizeTags(row.tags),
    coverPhotoId: row.cover_photo_id || undefined,
    createdAt: row.created_at,
  };
}

function mapPhotoRow(row: PhotoRow, signedUrl: string): PhotoItem {
  return {
    id: row.id,
    albumId: row.album_id,
    url: signedUrl,
    storagePath: row.storage_path,
    caption: row.caption || undefined,
    tags: normalizeTags(row.tags),
    exif: {
      takenAt: row.taken_at || undefined,
      camera: row.camera || undefined,
      latitude: row.latitude ?? undefined,
      longitude: row.longitude ?? undefined,
      focalLength: row.focal_length || undefined,
      aperture: row.aperture || undefined,
      iso: row.iso ?? undefined,
    },
    width: row.width ?? undefined,
    height: row.height ?? undefined,
    createdAt: row.created_at,
  };
}

export function MemoryProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const requestId = useRef(0);
  const userId = user?.id;
  const isLoaded = Boolean(userId && loadedUserId === userId);

  // Listen to Supabase Auth state
  useEffect(() => {
    let mounted = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setUser(session?.user ?? null);
      setAuthChecked(true);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const fetchAllForUser = useCallback(async (ownerId: string) => {
    const id = ++requestId.current;
    setLoadError(null);
    setLoadedUserId(null);
    try {
      const [albumsRes, photosRes] = await Promise.all([
        supabase
          .from("albums")
          .select("*")
          .eq("user_id", ownerId)
          .order("trip_date", { ascending: false }),
        supabase
          .from("photos")
          .select("*")
          .eq("user_id", ownerId)
          .order("taken_at", { ascending: true }),
      ]);

      if (id !== requestId.current) return;
      if (albumsRes.error || photosRes.error) throw new Error("Fetch failed");

      const albumRows = (albumsRes.data || []) as AlbumRow[];
      const photoRows = (photosRes.data || []) as PhotoRow[];

      const signedUrlMap = new Map<string, string>();
      const paths = photoRows.map((p) => p.storage_path).filter(Boolean);

      if (paths.length > 0) {
        // Batch create signed URLs (valid 24 hours) for private storage bucket
        const chunkSize = 100;
        for (let i = 0; i < paths.length; i += chunkSize) {
          const chunk = paths.slice(i, i + chunkSize);
          const { data: signedList, error } = await supabase.storage
            .from("memories")
            .createSignedUrls(chunk, 60 * 60 * 24);
          if (id !== requestId.current) return;
          if (error) throw error;
          if (signedList) {
            for (const entry of signedList) {
              if (entry.path && entry.signedUrl) {
                signedUrlMap.set(entry.path, entry.signedUrl);
              }
            }
          }
        }
      }

      setAlbums(albumRows.map(mapAlbumRow));
      setPhotos(
        photoRows.map((row) =>
          mapPhotoRow(row, signedUrlMap.get(row.storage_path) || ""),
        ),
      );
      setLoadedUserId(ownerId);
    } catch {
      if (id === requestId.current) {
        setLoadError("Chưa tải được nhật ký. Hãy kiểm tra kết nối và thử lại.");
      }
    }
  }, []);

  const invalidateRequest = useCallback(() => {
    requestId.current++;
  }, []);

  useEffect(() => {
    setAlbums([]);
    setPhotos([]);
    setLoadError(null);
    setLoadedUserId(null);
    if (userId) void fetchAllForUser(userId);
    return invalidateRequest;
  }, [userId, fetchAllForUser, invalidateRequest]);

  const refreshMemories = useCallback(async () => {
    if (userId) await fetchAllForUser(userId);
  }, [userId, fetchAllForUser]);

  // Build the album index once when photos change, including chronological order.
  const photosByAlbum = useMemo(() => {
    const groups = new Map<string, PhotoItem[]>();
    for (const photo of photos) {
      const group = groups.get(photo.albumId);
      if (group) group.push(photo);
      else groups.set(photo.albumId, [photo]);
    }
    for (const group of groups.values()) {
      group.sort(
        (a, b) =>
          Date.parse(a.exif.takenAt || a.createdAt) -
          Date.parse(b.exif.takenAt || b.createdAt),
      );
    }
    return groups;
  }, [photos]);

  const getAlbumPhotos = useCallback(
    (albumId: string) => photosByAlbum.get(albumId) ?? [],
    [photosByAlbum],
  );

  const getAlbumCover = useCallback(
    (album: Album) => {
      const group = getAlbumPhotos(album.id);
      return (
        group.find((p) => p.id === album.coverPhotoId)?.url || group[0]?.url
      );
    },
    [getAlbumPhotos],
  );

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const album of albums) {
      const tags = new Set(album.tags);
      for (const photo of getAlbumPhotos(album.id)) {
        for (const tag of photo.tags) tags.add(tag);
      }
      for (const tag of tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  }, [albums, getAlbumPhotos]);

  const uploadDraftsInternal = useCallback(
    async (
      activeUser: User,
      albumId: string,
      drafts: UploadPhotoDraft[],
      tags: string[],
      onProgress?: (done: number, total: number) => void,
    ): Promise<PhotoItem[]> => {
      const insertedItems: PhotoItem[] = [];
      let done = 0;

      for (const draft of drafts) {
        const ext = draft.blob.type === "image/png" ? "png" : "jpg";
        const fileName = `${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}.${ext}`;
        const storagePath = `${activeUser.id}/${albumId}/${fileName}`;

        const { error: uploadErr } = await supabase.storage
          .from("memories")
          .upload(storagePath, draft.blob, {
            contentType: draft.blob.type || "image/jpeg",
            upsert: false,
          });

        if (uploadErr) {
          throw new Error(`Không thể tải ảnh lên: ${uploadErr.message}`);
        }

        const { data: photoRow, error: insertErr } = await supabase
          .from("photos")
          .insert({
            user_id: activeUser.id,
            album_id: albumId,
            storage_path: storagePath,
            caption: draft.caption || null,
            tags,
            taken_at: draft.exif.takenAt || null,
            camera: draft.exif.camera || null,
            latitude: draft.exif.latitude ?? null,
            longitude: draft.exif.longitude ?? null,
            focal_length: draft.exif.focalLength || null,
            aperture: draft.exif.aperture || null,
            iso: draft.exif.iso ?? null,
            width: draft.width ?? null,
            height: draft.height ?? null,
          })
          .select("*")
          .single();

        if (insertErr || !photoRow) {
          throw new Error(
            `Không thể lưu thông tin ảnh: ${insertErr?.message || "Unknown"}`,
          );
        }

        const { data: signed } = await supabase.storage
          .from("memories")
          .createSignedUrl(storagePath, 60 * 60 * 24);

        insertedItems.push(
          mapPhotoRow(photoRow as PhotoRow, signed?.signedUrl || ""),
        );
        done += 1;
        onProgress?.(done, drafts.length);
      }

      return insertedItems;
    },
    [],
  );

  const createAlbumWithFiles = useCallback(
    async (
      input: CreateAlbumInput,
      drafts: UploadPhotoDraft[],
      onProgress?: (done: number, total: number) => void,
    ): Promise<string> => {
      if (!user) throw new Error("Bạn cần đăng nhập để lưu kỷ niệm.");

      const { data: createdAlbum, error: albumErr } = await supabase
        .from("albums")
        .insert({
          user_id: user.id,
          title: input.title,
          location_name: input.locationName,
          latitude: input.latitude,
          longitude: input.longitude,
          trip_date: input.tripDate,
          note: input.note,
          tags: input.tags,
        })
        .select("*")
        .single();

      if (albumErr || !createdAlbum) {
        throw new Error(
          `Không thể tạo album: ${albumErr?.message || "Unknown"}`,
        );
      }

      const albumId = (createdAlbum as AlbumRow).id;
      const uploadedPhotos = await uploadDraftsInternal(
        user,
        albumId,
        drafts,
        input.tags,
        onProgress,
      );

      let coverId: string | undefined;
      if (uploadedPhotos[0]) {
        coverId = uploadedPhotos[0].id;
        await supabase
          .from("albums")
          .update({ cover_photo_id: coverId })
          .eq("id", albumId);
      }

      const mappedAlbum: Album = {
        ...mapAlbumRow(createdAlbum as AlbumRow),
        coverPhotoId: coverId,
      };

      setAlbums((prev) => [mappedAlbum, ...prev]);
      setPhotos((prev) => [...uploadedPhotos, ...prev]);

      return albumId;
    },
    [user, uploadDraftsInternal],
  );

  const uploadPhotosToAlbum = useCallback(
    async (
      albumId: string,
      drafts: UploadPhotoDraft[],
      tags: string[],
      onProgress?: (done: number, total: number) => void,
    ): Promise<void> => {
      if (!user) throw new Error("Bạn cần đăng nhập để thêm ảnh.");

      const uploadedPhotos = await uploadDraftsInternal(
        user,
        albumId,
        drafts,
        tags,
        onProgress,
      );

      const targetAlbum = albums.find((a) => a.id === albumId);
      if (targetAlbum) {
        const mergedTags = Array.from(new Set([...targetAlbum.tags, ...tags]));
        const nextCoverId =
          targetAlbum.coverPhotoId || uploadedPhotos[0]?.id || null;

        await supabase
          .from("albums")
          .update({ tags: mergedTags, cover_photo_id: nextCoverId })
          .eq("id", albumId);

        setAlbums((prev) =>
          prev.map((a) =>
            a.id === albumId
              ? {
                  ...a,
                  tags: mergedTags,
                  coverPhotoId: nextCoverId || undefined,
                }
              : a,
          ),
        );
      }

      setPhotos((prev) => [...uploadedPhotos, ...prev]);
    },
    [user, albums, uploadDraftsInternal],
  );

  const deletePhoto = useCallback(
    async (photoId: string) => {
      if (!user) throw new Error("Bạn cần đăng nhập để xóa ảnh.");

      const target = photos.find((p) => p.id === photoId);
      const nextPhotos = photos.filter((p) => p.id !== photoId);

      // 1. Nếu ảnh này đang là ảnh bìa album, đổi cover_photo_id trước để tránh lỗi khóa ngoại
      const affectedAlbum = albums.find((a) => a.coverPhotoId === photoId);
      let replacementId: string | undefined;
      if (affectedAlbum) {
        const replacement = nextPhotos.find(
          (p) => p.albumId === affectedAlbum.id,
        );
        replacementId = replacement?.id;
        const { error: coverErr } = await supabase
          .from("albums")
          .update({ cover_photo_id: replacementId || null })
          .eq("id", affectedAlbum.id)
          .eq("user_id", user.id);

        if (coverErr) {
          throw new Error(
            `Không thể cập nhật ảnh bìa trước khi xóa: ${coverErr.message}`,
          );
        }
      }

      // 2. Xóa bản ghi ảnh trong bảng photos của database
      const { error: dbErr } = await supabase
        .from("photos")
        .delete()
        .eq("id", photoId)
        .eq("user_id", user.id);

      if (dbErr) {
        throw new Error(`Không thể xóa ảnh khỏi database: ${dbErr.message}`);
      }

      // 3. Xóa file ảnh gốc trong Supabase Storage bucket "memories"
      if (target?.storagePath) {
        const { error: storageErr } = await supabase.storage
          .from("memories")
          .remove([target.storagePath]);
        if (storageErr) {
          console.warn("Không thể xóa file trên Storage:", storageErr.message);
        }
      }

      // 4. Chỉ cập nhật UI sau khi database đã xóa thành công
      setPhotos(nextPhotos);
      if (affectedAlbum) {
        setAlbums((prev) =>
          prev.map((a) =>
            a.id === affectedAlbum.id
              ? { ...a, coverPhotoId: replacementId }
              : a,
          ),
        );
      }
    },
    [user, photos, albums],
  );

  const deleteAlbum = useCallback(
    async (albumId: string) => {
      if (!user) throw new Error("Bạn cần đăng nhập để xóa album.");

      // Lấy toàn bộ storage_path từ DB (đảm bảo không sót ảnh nào)
      const { data: dbPhotos, error: lookupErr } = await supabase
        .from("photos")
        .select("storage_path")
        .eq("album_id", albumId)
        .eq("user_id", user.id);

      if (lookupErr)
        throw new Error("Chưa lấy được danh sách ảnh. Hãy thử xóa album sau.");

      const localPaths = photos
        .filter((p) => p.albumId === albumId)
        .map((p) => p.storagePath)
        .filter((p): p is string => Boolean(p));

      const dbPaths = ((dbPhotos || []) as { storage_path: string | null }[])
        .map((p) => p.storage_path)
        .filter((p): p is string => Boolean(p));

      const storagePaths = Array.from(new Set([...localPaths, ...dbPaths]));

      // 1. Gỡ cover_photo_id trước để tránh ràng buộc khóa ngoại vòng
      const { error: coverErr } = await supabase
        .from("albums")
        .update({ cover_photo_id: null })
        .eq("id", albumId)
        .eq("user_id", user.id);

      if (coverErr)
        throw new Error("Chưa gỡ được ảnh bìa. Hãy thử xóa album sau.");

      // 2. Xóa toàn bộ ảnh của album trong bảng photos
      const { error: photosErr } = await supabase
        .from("photos")
        .delete()
        .eq("album_id", albumId)
        .eq("user_id", user.id);

      if (photosErr) {
        throw new Error(
          `Không thể xóa các ảnh của album khỏi database: ${photosErr.message}`,
        );
      }

      // 3. Xóa album khỏi bảng albums
      const { error: albumErr } = await supabase
        .from("albums")
        .delete()
        .eq("id", albumId)
        .eq("user_id", user.id);

      if (albumErr) {
        throw new Error(
          `Không thể xóa album khỏi database: ${albumErr.message}`,
        );
      }

      // 4. Xóa toàn bộ file trên Storage
      if (storagePaths.length > 0) {
        const chunkSize = 100;
        for (let i = 0; i < storagePaths.length; i += chunkSize) {
          const chunk = storagePaths.slice(i, i + chunkSize);
          const { error: storageErr } = await supabase.storage
            .from("memories")
            .remove(chunk);
          if (storageErr) {
            console.warn(
              "Không thể xóa một số file trên Storage:",
              storageErr.message,
            );
          }
        }
      }

      setAlbums((prev) => prev.filter((a) => a.id !== albumId));
      setPhotos((prev) => prev.filter((p) => p.albumId !== albumId));
    },
    [user, photos],
  );

  const setAlbumCover = useCallback(
    async (albumId: string, photoId: string) => {
      if (!user) return;
      const { error } = await supabase
        .from("albums")
        .update({ cover_photo_id: photoId })
        .eq("id", albumId)
        .eq("user_id", user.id);
      if (error) {
        throw new Error(`Không thể đổi ảnh bìa: ${error.message}`);
      }
      setAlbums((prev) =>
        prev.map((a) =>
          a.id === albumId ? { ...a, coverPhotoId: photoId } : a,
        ),
      );
    },
    [user],
  );

  const updateAlbumNote = useCallback(
    async (albumId: string, note: string) => {
      if (!user) return;
      const { error } = await supabase
        .from("albums")
        .update({ note })
        .eq("id", albumId)
        .eq("user_id", user.id);
      if (error) {
        throw new Error(`Không thể lưu ghi chú: ${error.message}`);
      }
      setAlbums((prev) =>
        prev.map((a) => (a.id === albumId ? { ...a, note } : a)),
      );
    },
    [user],
  );

  const updateAlbum = useCallback(
    async (albumId: string, input: UpdateAlbumInput) => {
      if (!user) throw new Error("Bạn cần đăng nhập để sửa chuyến đi.");
      const normalizedTags = normalizeTags(input.tags);

      const { error } = await supabase
        .from("albums")
        .update({
          title: input.title.trim(),
          location_name: input.locationName.trim(),
          latitude: input.latitude,
          longitude: input.longitude,
          trip_date: input.tripDate,
          note: input.note.trim(),
          tags: normalizedTags,
        })
        .eq("id", albumId)
        .eq("user_id", user.id);

      if (error) {
        throw new Error(`Không thể cập nhật chuyến đi: ${error.message}`);
      }

      setAlbums((prev) =>
        prev.map((a) =>
          a.id === albumId
            ? {
                ...a,
                title: input.title.trim(),
                locationName: input.locationName.trim(),
                latitude: input.latitude,
                longitude: input.longitude,
                tripDate: input.tripDate,
                note: input.note.trim(),
                tags: normalizedTags,
              }
            : a,
        ),
      );
    },
    [user],
  );

  const updatePhotoCaption = useCallback(
    async (photoId: string, caption: string) => {
      if (!user) throw new Error("Bạn cần đăng nhập để sửa chú thích ảnh.");
      const cleanCaption = caption.trim();

      const { error } = await supabase
        .from("photos")
        .update({ caption: cleanCaption || null })
        .eq("id", photoId)
        .eq("user_id", user.id);

      if (error) {
        throw new Error(`Không thể cập nhật chú thích ảnh: ${error.message}`);
      }

      setPhotos((prev) =>
        prev.map((p) =>
          p.id === photoId ? { ...p, caption: cleanCaption || undefined } : p,
        ),
      );
    },
    [user],
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return (
    <MemoryContext.Provider
      value={{
        user,
        authChecked,
        albums,
        photos,
        isLoaded,
        loadError,
        allTags,
        getAlbumPhotos,
        getAlbumCover,
        createAlbumWithFiles,
        uploadPhotosToAlbum,
        deletePhoto,
        deleteAlbum,
        setAlbumCover,
        updateAlbumNote,
        updateAlbum,
        updatePhotoCaption,
        refreshMemories,
        signOut,
      }}
    >
      {children}
    </MemoryContext.Provider>
  );
}

export function useMemories() {
  const ctx = useContext(MemoryContext);
  if (!ctx) {
    throw new Error("useMemories must be used inside MemoryProvider");
  }
  return ctx;
}
