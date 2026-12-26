import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createHash } from "node:crypto";
import {
  decodeWishes,
  encodeWishes,
  islandStart,
  wardStart,
} from "../src/lib/wishSlots.ts";
import {
  createProvinceLookup,
  filterTrips,
  groupByProvince,
  passportStamps,
  regions,
  routeSegments,
} from "../src/lib/journey.ts";

const read = (name) =>
  JSON.parse(readFileSync(new URL("../" + name, import.meta.url)));
const provinces = read("src/lib/provinces.json");
const islands = read("src/lib/islands.json");
const wards = read("public/vietnam/wards.json");
const { features } = read("public/vietnam/provinces.geojson");

test("each of the 34 province codes has exactly one map feature", () => {
  const codes =
    "01 04 08 11 12 14 15 19 20 22 24 25 31 33 37 38 40 42 44 46 48 51 52 56 66 68 75 79 80 82 86 91 92 96".split(
      " ",
    );
  assert.deepEqual(provinces.map((p) => p.code).sort(), codes);
  assert.deepEqual(features.map((f) => f.properties.code).sort(), codes);
  assert.equal(new Set(provinces.map((p) => p.name)).size, 34);
});

test("all 13 special zones are attached to their provinces", () => {
  assert.deepEqual(
    Object.fromEntries(islands.map((p) => [p.name, p.province])),
    {
      "Vân Đồn": "22",
      "Cô Tô": "22",
      "Cát Hải": "31",
      "Bạch Long Vĩ": "31",
      "Cồn Cỏ": "44",
      "Hoàng Sa": "48",
      "Lý Sơn": "51",
      "Trường Sa": "56",
      "Phú Quý": "68",
      "Côn Đảo": "79",
      "Phú Quốc": "91",
      "Thổ Châu": "91",
      "Kiên Hải": "91",
    },
  );
});

const locate = createProvinceLookup({ features });

test("all lookup points fall inside the displayed boundaries, including offshore islands", () => {
  const locations = [...wards, ...islands];
  assert.equal(locations.length, 3321);
  assert.equal(
    new Set(locations.map((p) => p.province + p.name)).size,
    locations.length,
  );
  for (const p of provinces) {
    locations.push(
      { ...p, province: p.code },
      { ...p, province: p.code, longitude: p.labelLng, latitude: p.labelLat },
    );
  }
  for (const place of locations) {
    assert.equal(
      locate(place.latitude, place.longitude),
      place.province,
      place.name,
    );
  }
});

test("location, not the typed province name, determines map progress", () => {
  const pins = [
    ["Hội An", 15.8801, 108.338, "48"],
    ["Quảng Nam", 16.0544, 108.2022, "48"],
    ["Kiên Giang", 10.227, 103.957, "91"],
    ["Hà Giang", 23.2414, 105.4095, "08"],
    ["Hà Nội", 35.676, 139.65, undefined],
    ["Biển Đông", 14.0, 115.0, undefined],
  ];
  const codes = new Map();
  const albums = pins.map(([id, lat, lon, expected]) => {
    const code = locate(lat, lon);
    assert.equal(code, expected, id);
    codes.set(id, code);
    return { id };
  });
  const groups = groupByProvince(albums, codes);
  assert.equal(groups.size, 3);
  assert.equal(groups.get("48").length, 2);
});

test("all provinces are in one region and no badge counts the same province twice", () => {
  const codes = provinces.map((p) => p.code);
  assert.deepEqual(regions.flatMap((area) => area.codes).sort(), codes.sort());
  const unlocked = (ids) =>
    passportStamps(new Set(ids)).filter((a) => a.count >= a.goal);
  assert.equal(unlocked([]).length, 0);
  assert.equal(unlocked(["01", "01"]).length, 1);
  assert.equal(unlocked(["01", "48", "91"]).length, 2);
  assert.equal(unlocked(codes).length, 7);
});

test("filter by trip year with tags from either albums or their photos before sorting", () => {
  const trips = [
    {
      id: "a",
      tripDate: "2026-06-08",
      latitude: 21,
      longitude: 105,
      tags: ["he"],
    },
    {
      id: "b",
      tripDate: "2025-12-31",
      latitude: 21,
      longitude: 108,
      tags: ["he"],
    },
    { id: "c", tripDate: "2026-01-01", latitude: 10, longitude: 106, tags: [] },
  ];
  const result = filterTrips(trips, "2026", "he", (id) => id === "c");
  assert.deepEqual(
    result.map((a) => a.id),
    ["c", "a"],
  );
  assert.deepEqual(routeSegments(result), [
    [
      [10, 106],
      [21, 105],
    ],
  ]);
  assert.deepEqual(routeSegments([trips[0], trips[0]]), []);
  assert.deepEqual(
    trips.map((a) => a.id),
    ["a", "b", "c"],
  );
});

test("the world itinerary crosses the date line along the short path", () => {
  assert.deepEqual(
    routeSegments([
      { latitude: 5, longitude: 179 },
      { latitude: 7, longitude: -179 },
    ]),
    [
      [
        [5, 179],
        [6, 180],
      ],
      [
        [6, -180],
        [7, -179],
      ],
    ],
  );
});

test("the saved place directory retains the original v1 slots", () => {
  const identity = (entries) =>
    createHash("sha256")
      .update(JSON.stringify(entries.map((p) => [p.province, p.name])))
      .digest("hex");
  assert.equal(
    identity(islands.slice(0, 13)),
    "3278cce51a13ecf471d95e04e3f550b311a98fc44d61cda2ded65ba9300b3237",
  );
  assert.equal(
    identity(wards.slice(0, 3308)),
    "ddb224c720f1341274ca6867d2c91aece477f8a448bba13c6749fd08e8c295ba",
  );
  assert.equal(islandStart, 100);
  assert.equal(wardStart, 200);
});

test("wishes round-trip across provinces, islands, and the last ward", () => {
  const last = wardStart + wards.length - 1;
  const saved = new Set([1, 4, 96, islandStart, 112, 150, wardStart, last]);
  const copy = decodeWishes(encodeWishes(saved));
  assert.deepEqual(copy, saved);
  copy.delete(last);
  assert.ok(!decodeWishes(encodeWishes(copy)).has(last));
  const all = new Set(Array.from({ length: last + 1 }, (_, i) => i));
  assert.deepEqual(decodeWishes(encodeWishes(all)), all);
  assert.equal(encodeWishes(new Set()), "");
  for (const invalid of [null, {}, "x&", "0".repeat(721)])
    assert.equal(decodeWishes(invalid).size, 0);
});
