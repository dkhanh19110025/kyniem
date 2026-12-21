import type {
  FeatureCollection,
  MultiPolygon,
  Polygon,
  Position,
} from "geojson";
import type { Album } from "@/types/memory";

export type Boundaries = FeatureCollection<
  MultiPolygon | Polygon,
  { code: string }
>;

function inRing(x: number, y: number, ring: Position[]) {
  let inside = false;
  for (let i = 1; i < ring.length; i++) {
    const [x1, y1] = ring[i - 1];
    const [x2, y2] = ring[i];
    if (y1 > y !== y2 > y && x < x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)) {
      inside = !inside;
    }
  }
  return inside;
}

// Index each detached polygon separately. The mainland bounds used for zooming
// exclude islands, so they cannot determine where a trip belongs.
export function createProvinceLookup(data: Boundaries) {
  const parts = data.features.flatMap(({ geometry, properties }) => {
    const polygons =
      geometry.type === "MultiPolygon"
        ? geometry.coordinates
        : [geometry.coordinates];
    return polygons.map(([outer, ...holes]) => {
      let west = Infinity,
        east = -Infinity,
        south = Infinity,
        north = -Infinity;
      for (const [x, y] of outer) {
        west = Math.min(west, x);
        east = Math.max(east, x);
        south = Math.min(south, y);
        north = Math.max(north, y);
      }
      return { code: properties.code, outer, holes, west, east, south, north };
    });
  });
  // Most pins are on the large mainland polygons.
  parts.sort((a, b) => b.outer.length - a.outer.length);
  return (latitude: number, longitude: number) => {
    for (const part of parts) {
      if (
        longitude < part.west ||
        longitude > part.east ||
        latitude < part.south ||
        latitude > part.north
      )
        continue;
      if (
        inRing(longitude, latitude, part.outer) &&
        !part.holes.some((hole) => inRing(longitude, latitude, hole))
      ) {
        return part.code;
      }
    }
    return undefined;
  };
}

export function groupByProvince(
  albums: Album[],
  codes: ReadonlyMap<string, string | undefined>
) {
  const result = new Map<string, Album[]>();
  for (const album of albums) {
    const code = codes.get(album.id);
    if (!code) continue;
    const visits = result.get(code) ?? [];
    visits.push(album);
    result.set(code, visits);
  }
  return result;
}

export function tripYear(album: Album) {
  return album.tripDate?.slice(0, 4);
}

export function filterTrips(
  albums: Album[],
  year: string,
  tag: string,
  photoHasTag: (id: string, tag: string) => boolean
) {
  return albums
    .filter(
      (a) =>
        (!year || tripYear(a) === year) &&
        (!tag || a.tags.includes(tag) || photoHasTag(a.id, tag))
    )
    .sort(
      (a, b) =>
        a.tripDate.localeCompare(b.tripDate) ||
        a.createdAt.localeCompare(b.createdAt) ||
        a.id.localeCompare(b.id)
    );
}

// Avoid a line across the entire map when two stops straddle the date line.
export function routeSegments(stops: Album[]) {
  const result: [number, number][][] = [];
  for (let i = 1; i < stops.length; i++) {
    const { latitude: y1, longitude: x1 } = stops[i - 1];
    const { latitude: y2, longitude: x2 } = stops[i];
    if (x1 === x2 && y1 === y2) continue;
    if (Math.abs(x1 - x2) <= 180) {
      result.push([
        [y1, x1],
        [y2, x2],
      ]);
    } else {
      const edge = x1 > x2 ? 180 : -180;
      const dx = x2 + 2 * edge - x1;
      const y = dx === 0 ? y2 : y1 + ((y2 - y1) * (edge - x1)) / dx;
      result.push(
        [
          [y1, x1],
          [y, edge],
        ],
        [
          [y, -edge],
          [y2, x2],
        ]
      );
    }
  }
  return result;
}

export const regions = [
  {
    name: "Miền Bắc",
    codes: "01 04 08 11 12 14 15 19 20 22 24 25 31 33 37".split(" "),
  },
  {
    name: "Miền Trung và Tây Nguyên",
    codes: "38 40 42 44 46 48 51 52 56 66 68".split(" "),
  },
  { name: "Miền Nam", codes: "75 79 80 82 86 91 92 96".split(" ") },
];

export function passportStamps(visited: ReadonlySet<string>) {
  const areaStamps = regions.map(({ name, codes }) => ({
    title: name,
    count: codes.filter((code) => visited.has(code)).length,
    goal: codes.length,
    unit: "tỉnh, thành",
  }));
  return [
    {
      title: "Bước đầu tiên",
      count: visited.size,
      goal: 1,
      unit: "tỉnh, thành",
    },
    {
      title: "Đi qua ba miền",
      count: areaStamps.filter((area) => area.count > 0).length,
      goal: 3,
      unit: "miền",
    },
    {
      title: "Nửa chặng đường",
      count: visited.size,
      goal: 17,
      unit: "tỉnh, thành",
    },
    ...areaStamps,
    {
      title: "Trọn Việt Nam",
      count: visited.size,
      goal: regions.reduce((n, r) => n + r.codes.length, 0),
      unit: "tỉnh, thành",
    },
  ];
}
