"use client";

import { useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  Award,
  ChevronRight,
  Footprints,
  Heart,
  Images,
  LockKeyhole,
  Map,
  MapPin,
  MountainSnow,
  Plane,
  Sailboat,
  Sprout,
  Stamp,
  X,
} from "lucide-react";
import { passportStamps } from "@/lib/journey";
import {
  locationTitle,
  provincePlaces,
  provinces,
  type Place,
} from "@/lib/vietnam";
import { placeKey, type TravelWishes } from "@/lib/useTravelWishes";
import { useMemories } from "@/context/MemoryContext";
import { formatVietnameseDate } from "@/lib/exif";
import type { Album } from "@/types/memory";
import { JournalDialog } from "./JournalDialog";
import { VietnamPlaces } from "./VietnamPlaces";
import { PhotoLightbox } from "./PhotoLightbox";

export function TravelSheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <JournalDialog label={title} onCancel={close}>
      <div className="travel-backdrop" onClick={close}>
        <section
          className="travel-sheet animate-sheet-up"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex justify-between items-center gap-2 px-5 py-4 border-b border-edge">
            <h2 className="font-serif font-semibold text-2xl">{title}</h2>
            <button
              type="button"
              className="travel-circle"
              onClick={close}
              aria-label="Đóng"
            >
              <X size={18} />
            </button>
          </div>
          <div className="overflow-y-auto overscroll-contain p-5">
            {children}
          </div>
        </section>
      </div>
    </JournalDialog>
  );
}

function Like({ place, wishes }: { place: Place; wishes: TravelWishes }) {
  const saved = wishes.has(place);
  return (
    <button
      type="button"
      className="travel-circle wish-toggle"
      aria-pressed={saved}
      aria-label={
        (saved ? "Bỏ khỏi danh sách muốn đến " : "Muốn đến ") +
        locationTitle(place)
      }
      disabled={wishes.saving}
      onClick={() => void wishes.toggle(place)}
    >
      <Heart size={19} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}

const icons = [Footprints, Plane, Map, MountainSnow, Sailboat, Sprout, Award];
type Section = "visited" | "wishes" | "awards";

export function TravelPassport({
  visits,
  lifetime,
  wishes,
  focus,
  loading,
  filter,
}: {
  visits: Map<string, Album[]>;
  lifetime: Set<string>;
  wishes: TravelWishes;
  focus: (place: Place) => void;
  loading: boolean;
  filter: string;
}) {
  const [section, setSection] = useState<Section | null>(null);
  const stamps = passportStamps(lifetime);
  const earned = stamps.filter((s) => s.count >= s.goal).length;
  const progress = Math.round((100 * visits.size) / provinces.length);
  const heading =
    section === "visited"
      ? "Dấu chân Việt Nam"
      : section === "wishes"
        ? "Nơi muốn đến"
        : "Bộ sưu tập huy hiệu";

  function go(place: Place) {
    setSection(null);
    focus(place);
  }
  return (
    <>
      <div className="passport-bar">
        <button
          type="button"
          className="passport-progress"
          onClick={() => setSection("visited")}
          aria-haspopup="dialog"
        >
          <span className="passport-seal" aria-hidden="true">
            <Plane size={21} strokeWidth={1.7} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="flex items-baseline justify-between gap-1">
              <span className="passport-count">
                {loading ? "…" : visits.size}
                <span>/{provinces.length}</span> <small>tỉnh, thành</small>
              </span>
              <b className="passport-percent">
                {loading ? "…" : progress + "%"}
              </b>
            </span>
            <span className="passport-track">
              <span style={{ width: progress + "%" }} />
            </span>
            <span className="passport-subtitle">
              {filter || "Hộ chiếu Việt Nam"} <ChevronRight size={11} />
            </span>
          </span>
        </button>
        <button
          type="button"
          className="passport-link"
          onClick={() => setSection("wishes")}
          aria-haspopup="dialog"
        >
          <span>
            <Heart size={18} />
            {wishes.saved.length}
          </span>
          Muốn đến
        </button>
        <button
          type="button"
          className="passport-link"
          onClick={() => setSection("awards")}
          aria-haspopup="dialog"
        >
          <span>
            <Award size={19} />
            {loading ? "…" : earned}
          </span>
          Huy hiệu
        </button>
      </div>
      {section && (
        <TravelSheet title={heading} close={() => setSection(null)}>
          {section !== "awards" && wishes.error && (
            <p role="alert" className="travel-error sticky top-0 bg-paper py-2">
              {wishes.error}
            </p>
          )}
          {section === "awards" && (
            <>
              <p className="text-sm mb-4 text-body">
                Đã mở {earned}/{stamps.length} dấu hộ chiếu từ tất cả chuyến đi.
              </p>
              <div className="grid grid-cols-2 gap-3">
                {stamps.map((s, i) => {
                  const Icon = icons[i];
                  const unlocked = s.count >= s.goal;
                  return (
                    <div
                      className="stamp-card"
                      key={s.title}
                      data-earned={unlocked}
                    >
                      <span className="award-seal">
                        <Icon size={28} strokeWidth={1.6} />
                      </span>
                      <h3>{s.title}</h3>
                      <p>
                        {!unlocked && <LockKeyhole size={11} />}{" "}
                        {unlocked ? "Đã mở" : `${s.count}/${s.goal} ${s.unit}`}
                      </p>
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {section === "wishes" && (
            <>
              <p className="text-sm text-body mb-3">
                Chọn địa điểm rồi chạm trái tim để lưu cho chuyến đi tới.
              </p>
              <VietnamPlaces onChoose={go} />
              {!wishes.saved.length && (
                <div className="text-center text-muted py-9">
                  <Heart className="mx-auto mb-2" />
                  <p className="text-sm">Chưa lưu địa điểm nào.</p>
                </div>
              )}
              {wishes.saved.map((p) => (
                <div className="travel-row" key={placeKey(p)}>
                  <button
                    type="button"
                    onClick={() => go(p)}
                    className="travel-row-link"
                  >
                    <MapPin size={17} />
                    <span>{locationTitle(p)}</span>
                    <ChevronRight size={16} />
                  </button>
                  <Like place={p} wishes={wishes} />
                </div>
              ))}
            </>
          )}
          {section === "visited" && (
            <>
              <p className="text-sm text-muted mb-3">
                {filter ? filter + " · " : ""}
                {visits.size}/{provinces.length} tỉnh, thành đã có ghim. Mỗi
                tỉnh chỉ tính một lần theo vị trí album.
              </p>
              {[...provincePlaces]
                .sort(
                  (a, b) =>
                    Number(visits.has(b.code)) - Number(visits.has(a.code)) ||
                    a.name.localeCompare(b.name, "vi")
                )
                .map((p) => {
                  const count = visits.get(p.code)?.length ?? 0;
                  return (
                    <div key={p.code} className="travel-row">
                      <button
                        type="button"
                        className="travel-row-link"
                        onClick={() => go(p)}
                      >
                        <Stamp
                          size={18}
                          className={count ? "text-pine" : "text-line"}
                        />
                        <span>{p.name}</span>
                        <small>
                          {count ? count + " album" : "Chưa có ghim"}
                        </small>
                      </button>
                      <Like place={p} wishes={wishes} />
                    </div>
                  );
                })}
            </>
          )}
        </TravelSheet>
      )}
    </>
  );
}

export function TripRows({
  albums,
  open,
  locate,
}: {
  albums: Album[];
  open: (id: string) => void;
  locate?: (album: Album) => void;
}) {
  const { getAlbumPhotos, getAlbumCover } = useMemories();
  return albums.map((a, i) => {
    const cover = getAlbumCover(a);
    return (
      <div key={a.id} className="travel-row">
        <button
          type="button"
          className="travel-row-link"
          onClick={() => open(a.id)}
        >
          {locate && <span className="route-no">{i + 1}</span>}
          {cover ? (
            <img className="trip-cover" src={cover} alt="" loading="lazy" />
          ) : (
            <Images size={20} />
          )}
          <span>
            <span className="block truncate">{a.title}</span>
            <small>
              {formatVietnameseDate(a.tripDate)} · {getAlbumPhotos(a.id).length}{" "}
              ảnh
            </small>
            {locate && (
              <small className="block truncate">{a.locationName}</small>
            )}
          </span>
          {!locate && <ArrowUpRight size={15} />}
        </button>
        {locate && (
          <button
            type="button"
            className="travel-circle"
            aria-label={"Xem ghim " + a.title}
            onClick={() => locate(a)}
          >
            <MapPin size={16} />
          </button>
        )}
      </div>
    );
  });
}

export function PlaceMemories({
  place,
  visits,
  wishes,
  close,
  open,
  clearFilter,
  filter,
}: {
  place: Place;
  visits: Album[];
  wishes: TravelWishes;
  close: () => void;
  open: (id: string) => void;
  clearFilter: () => void;
  filter: string;
}) {
  const { getAlbumPhotos } = useMemories();
  const [all, setAll] = useState(false);
  const [index, setIndex] = useState<number | null>(null);
  const province = provincePlaces.find((p) => p.code === place.province)!;
  const albums = [...visits].reverse();
  const photos = albums.flatMap((a) => getAlbumPhotos(a.id));
  const summary = `${albums.length} album · ${photos.length} ảnh`;
  return (
    <>
      <div className="place-card animate-sheet-up">
        <div className="flex items-center gap-1">
          <div className="flex-1 min-w-0">
            <h2 className="font-serif text-lg font-semibold truncate">
              {locationTitle(place)}
            </h2>
            <p className="text-muted text-xs truncate">
              {summary} tại {province.name}
              {filter && " · " + filter}
            </p>
          </div>
          <Like place={place} wishes={wishes} />
          <button
            type="button"
            className="travel-circle"
            onClick={close}
            aria-label="Đóng địa điểm"
          >
            <X size={17} />
          </button>
        </div>
        {wishes.error && (
          <p role="alert" className="travel-error">
            {wishes.error}
          </p>
        )}
        {albums.length ? (
          <button
            type="button"
            className="memory-preview"
            onClick={() => setAll(true)}
          >
            <span className="flex -space-x-3">
              {photos.slice(0, 3).map((p) => (
                <img
                  key={p.id}
                  src={p.url}
                  alt=""
                  className="trip-cover border-2 border-paper"
                />
              ))}
            </span>
            <span className="flex-1 min-w-0">
              <span className="block font-semibold">Xem kỷ niệm</span>
              <small className="block truncate">
                {formatVietnameseDate(albums[0].tripDate)} · {albums[0].title}
              </small>
            </span>
            <ChevronRight size={16} />
          </button>
        ) : (
          <p className="text-xs mt-3 text-body">
            {filter ? (
              <button
                type="button"
                className="text-clay underline"
                onClick={clearFilter}
              >
                Bỏ bộ lọc để xem mọi chuyến đi
              </button>
            ) : wishes.has(place) ? (
              "Đã lưu vào danh sách muốn đến."
            ) : (
              "Chạm trái tim để lưu cho chuyến đi tới."
            )}
          </p>
        )}
      </div>
      {all && (
        <TravelSheet title={province.name} close={() => setAll(false)}>
          <p className="text-sm text-muted mb-2">
            {summary}
            {filter && " · " + filter}
          </p>
          <TripRows albums={albums} open={open} />
          <div className="mt-4 grid grid-cols-3 gap-1.5">
            {photos.map((p, i) => (
              <button
                key={p.id}
                type="button"
                aria-label={"Xem ảnh " + (i + 1)}
                onClick={() => setIndex(i)}
              >
                <img
                  className="aspect-square w-full object-cover rounded-lg"
                  src={p.url}
                  alt={p.caption}
                  loading="lazy"
                />
              </button>
            ))}
          </div>
        </TravelSheet>
      )}
      {index !== null && (
        <PhotoLightbox
          photos={photos}
          currentIndex={index}
          albumTitle={province.name}
          onClose={() => setIndex(null)}
          onNavigate={setIndex}
        />
      )}
    </>
  );
}
