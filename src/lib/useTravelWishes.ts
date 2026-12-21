"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import {
  islands,
  loadWards,
  otherLocations,
  provincePlaces,
  type Place,
} from "./vietnam";

import {
  decodeWishes,
  encodeWishes,
  wishKey,
  islandStart,
  destinationStart,
  wardStart,
} from "./wishSlots";

const known = new Map<number, Place>([
  ...provincePlaces.map((p): [number, Place] => [Number(p.code), p]),
  ...islands.map((p, i): [number, Place] => [islandStart + i, p]),
  ...otherLocations.map((p, i): [number, Place] => [destinationStart + i, p]),
]);

function read(user: User | null) {
  return decodeWishes(user?.user_metadata?.[wishKey]);
}

export const placeKey = (place: Place) => place.province + "/" + place.name;

export function useTravelWishes(user: User | null) {
  const [slots, setSlots] = useState(() => read(user));
  const [wards, setWards] = useState<Place[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const userId = user?.id;
  const revision = useRef(0);
  useEffect(() => {
    let active = true;
    const initial = revision.current;
    if (userId) {
      void supabase.auth
        .getUser()
        .then(({ data }) => {
          if (
            active &&
            initial === revision.current &&
            data.user?.id === userId
          )
            setSlots(read(data.user));
        })
        .catch(() => {
          /* Use the cached account preferences offline. */
        });
    }
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (wards.length || ![...slots].some((slot) => slot >= wardStart)) return;
    const controller = new AbortController();
    loadWards(controller.signal)
      .then(setWards)
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Chưa tải được địa điểm đã lưu. Thử mở lại bản đồ.");
      });
    return () => controller.abort();
  }, [slots, wards]);

  const saved = useMemo(
    () =>
      [...slots].flatMap((slot) => {
        const place = known.get(slot) ?? wards[slot - wardStart];
        return place ? [place] : [];
      }),
    [slots, wards]
  );
  const codes = useMemo(() => new Set(saved.map((p) => p.province)), [saved]);
  const has = (place: Place) =>
    saved.some((p) => placeKey(p) === placeKey(place));

  async function toggle(place: Place) {
    if (saving || !userId) return;
    revision.current++;
    setSaving(true);
    setError("");
    try {
      let slot = [...known].find(
        ([, p]) => placeKey(p) === placeKey(place)
      )?.[0];
      if (slot === undefined) {
        const all = await loadWards();
        const index = all.findIndex((p) => placeKey(p) === placeKey(place));
        if (index < 0) throw new Error();
        setWards(all);
        slot = wardStart + index;
      }
      const current = await supabase.auth.getUser();
      if (current.error || current.data.user?.id !== userId) throw new Error();
      const next = read(current.data.user);
      if (has(place)) next.delete(slot);
      else next.add(slot);
      const result = await supabase.auth.updateUser({
        data: { [wishKey]: encodeWishes(next) },
      });
      if (result.error || result.data.user?.id !== userId) throw new Error();
      setSlots(read(result.data.user));
    } catch {
      setError("Chưa lưu được. Kiểm tra kết nối rồi thử lại nhé.");
    } finally {
      setSaving(false);
    }
  }
  return { saved, codes, has, toggle, saving, error };
}

export type TravelWishes = ReturnType<typeof useTravelWishes>;
