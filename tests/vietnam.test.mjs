import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (name) =>
  JSON.parse(readFileSync(new URL("../" + name, import.meta.url)));
const provinces = read("src/lib/provinces.json");
const islands = read("src/lib/islands.json");
const wards = read("public/vietnam/wards.json");
const { features } = read("public/vietnam/provinces.geojson");

test("each of the 34 province codes has exactly one map feature", () => {
  const codes =
    "01 04 08 11 12 14 15 19 20 22 24 25 31 33 37 38 40 42 44 46 48 51 52 56 66 68 75 79 80 82 86 91 92 96".split(
      " "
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
    }
  );
});

function inRing([x, y], ring) {
  let inside = false;
  for (let i = 1; i < ring.length; ++i) {
    const [x1, y1] = ring[i - 1];
    const [x2, y2] = ring[i];
    if (y1 > y !== y2 > y && x < x1 + ((x2 - x1) * (y - y1)) / (y2 - y1))
      inside = !inside;
  }
  return inside;
}

test("all lookup points fall inside the displayed boundaries, including offshore islands", () => {
  const polygons = new Map(
    features.map(({ properties, geometry }) => [
      properties.code,
      geometry.type === "MultiPolygon"
        ? geometry.coordinates
        : [geometry.coordinates],
    ])
  );
  const locations = [...wards, ...islands];
  assert.equal(locations.length, 3321);
  assert.equal(
    new Set(locations.map((p) => p.province + p.name)).size,
    locations.length
  );
  for (const p of provinces) {
    locations.push(
      { ...p, province: p.code },
      { ...p, province: p.code, longitude: p.labelLng, latitude: p.labelLat }
    );
  }
  for (const place of locations) {
    const point = [place.longitude, place.latitude];
    const shapes = polygons.get(place.province);
    assert.ok(
      shapes.some(
        ([outer, ...holes]) =>
          inRing(point, outer) && !holes.some((ring) => inRing(point, ring))
      ),
      place.name
    );
  }
});
