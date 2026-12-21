"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronRight, MapPin, Search, Waves, X } from "lucide-react";
import {
  islands,
  otherLocations,
  provinces,
  provinceByCode,
  searchText,
  locationTitle,
  type Place,
} from "@/lib/vietnam";
import { JournalDialog } from "./JournalDialog";

const byName = (a: Place, b: Place) => a.name.localeCompare(b.name, "vi");
const regions = provinces.map((p) => ({ ...p, province: p.code })).sort(byName);
const districts = [...islands].sort(byName);
const places = [...regions, ...districts, ...otherLocations];

function normalize(value: string) {
  return searchText(value)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

let wardIndex: Place[] | undefined;

function Directory({
  close,
  choose,
}: {
  close: () => void;
  choose: (place: Place) => void;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<"provinces" | "islands">("provinces");
  const [wards, setWards] = useState(wardIndex);
  const [failed, setFailed] = useState(false);
  const [limit, setLimit] = useState(40);
  const term = normalize(query).replace(
    /^(tinh |thanh pho |tp |dac khu |quan dao )/,
    ""
  );

  useEffect(() => {
    if (wardIndex) return;
    const controller = new AbortController();
    fetch("/vietnam/wards.json", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data: Place[]) => {
        if (!controller.signal.aborted) {
          wardIndex = data;
          setWards(data);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  const index = useMemo(
    () =>
      [...places, ...(wards ?? [])].map((place) => ({
        place,
        title: normalize(locationTitle(place)),
        name: normalize(place.name).replace(/^(phuong |xa )/, ""),
      })),
    [wards]
  );

  const matches = useMemo(() => {
    if (!term) return group === "provinces" ? regions : districts;
    return index
      .filter(
        ({ title, name }) =>
          title.includes(term) ||
          (name === "ho chi minh" && ["tphcm", "hcm", "tp hcm"].includes(term))
      )
      .sort((a, b) => Number(b.name === term) - Number(a.name === term))
      .map((item) => item.place);
  }, [term, index, group]);

  return (
    <JournalDialog label="Tìm địa điểm Việt Nam" onCancel={close}>
      <div
        className="h-full bg-night/35 flex items-end sm:items-center justify-center sm:p-5"
        onClick={close}
      >
        <section
          className="bg-paper w-full max-w-lg h-[min(82dvh,690px)] rounded-t-[28px] sm:rounded-[28px] flex flex-col shadow-2xl pb-safe"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-5 pb-3 border-b border-edge">
            <div className="flex justify-between items-center mb-3">
              <h2 className="font-serif font-semibold text-2xl">Việt Nam</h2>
              <button
                type="button"
                aria-label="Đóng danh sách"
                className="p-2 rounded-full bg-linen cursor-pointer"
                onClick={close}
              >
                <X size={18} />
              </button>
            </div>
            <label className="flex items-center gap-2 px-3 rounded-xl border border-line bg-white focus-within:border-clay">
              <Search size={18} className="text-muted shrink-0" />
              <input
                type="search"
                aria-label="Tìm tỉnh, thành, xã, phường hoặc đảo"
                placeholder="Tỉnh, thành, xã, phường, đảo…"
                value={query}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault();
                }}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setLimit(40);
                }}
                className="min-w-0 w-full py-3 outline-none! shadow-none! text-base"
              />
            </label>
            {term ? (
              <p role="status" className="text-xs text-muted mt-3">
                {matches.length} kết quả
                {failed
                  ? " · Chưa tải được xã, phường"
                  : !wards
                    ? " · Đang tải xã, phường…"
                    : ""}
              </p>
            ) : (
              <div className="flex gap-1 mt-3 bg-linen rounded-full p-1">
                {(["provinces", "islands"] as const).map((key) => (
                  <button
                    type="button"
                    key={key}
                    onClick={() => setGroup(key)}
                    aria-pressed={group === key}
                    className="flex-1 rounded-full py-2.5 text-xs font-semibold text-muted aria-pressed:bg-ink aria-pressed:text-white cursor-pointer"
                  >
                    {key === "provinces"
                      ? `${regions.length} tỉnh, thành`
                      : `${districts.length} đặc khu`}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div
            key={term || group}
            className="overflow-y-auto overscroll-contain flex-1 px-5"
          >
            {matches.slice(0, limit).map((place) => {
              const province = provinceByCode.get(place.province);
              const island = districts.includes(place);
              const Icon = island ? Waves : MapPin;
              return (
                <button
                  type="button"
                  key={place.province + place.name}
                  onClick={() => choose(place)}
                  className="w-full text-left flex gap-3 items-center border-b border-edge py-3 min-h-13 hover:text-clay cursor-pointer"
                >
                  <Icon
                    size={17}
                    className={island ? "text-pine" : "text-clay"}
                  />
                  <span className="flex-1 text-sm font-medium">
                    {place.name}
                    {province && place.name !== province.name && (
                      <span className="block text-muted font-normal text-xs mt-1">
                        {island ? "Đặc khu · " : ""}
                        {province.name}
                      </span>
                    )}
                  </span>
                  <ChevronRight size={16} className="text-muted" />
                </button>
              );
            })}
            {matches.length > limit && (
              <button
                type="button"
                className="w-full text-pine py-4 text-sm font-semibold cursor-pointer"
                onClick={() => setLimit(limit + 40)}
              >
                Xem thêm
              </button>
            )}
            {!matches.length && wards && (
              <p className="text-center text-sm py-8 text-muted">
                Thử tên khác hoặc tên trước sáp nhập.
              </p>
            )}
          </div>
        </section>
      </div>
    </JournalDialog>
  );
}

export function VietnamPlaces({
  onChoose,
  compact = false,
}: {
  onChoose: (place: Place) => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="flex items-center justify-center gap-1.5 text-xs text-ink font-semibold py-3 px-3 bg-white/95 rounded-full border border-edge cursor-pointer hover:bg-linen shadow-sm"
      >
        <Search size={16} className="text-clay" />
        {compact ? "Tìm địa điểm" : "Tìm trong 34 tỉnh, thành và 13 đặc khu"}
      </button>
      {open && (
        <Directory
          close={() => setOpen(false)}
          choose={(place) => {
            setOpen(false);
            onChoose(place);
          }}
        />
      )}
    </>
  );
}
