export interface PhotoExif {
  takenAt?: string; // ISO string
  camera?: string;
  latitude?: number;
  longitude?: number;
  focalLength?: string;
  aperture?: string;
  iso?: number;
}

export interface PhotoItem {
  id: string;
  albumId: string;
  url: string;
  storagePath?: string;
  caption?: string;
  tags: string[];
  exif: PhotoExif;
  width?: number;
  height?: number;
  createdAt: string;
}

export interface Album {
  id: string;
  title: string;
  locationName: string;
  latitude: number;
  longitude: number;
  tripDate: string; // YYYY-MM-DD
  note: string;
  tags: string[];
  coverPhotoId?: string;
  createdAt: string;
}

export interface LocationPreset {
  name: string;
  latitude: number;
  longitude: number;
}
