"use client";

import { useEffect, useState } from "react";
import type L from "leaflet";
import type { Boundaries } from "@/lib/journey";
import {
  islands,
  isArchipelago,
  provinceByCode,
  provinces,
  type Place,
} from "@/lib/vietnam";

export type MapInstance = { map: L.Map; leaflet: typeof L };

const palette = ["#7db5a1", "#e5be7e", "#a6c7a6", "#e39c79", "#96c4c9"];
let cached: Boundaries | undefined;

export function showVietnam(map: L.Map) {
  const { x, y } = map.getSize();
  const reserve = Math.min(100, Math.max(77, x * 0.235));
  // Include the outer islands and leave room for labels west of the mainland.
  map.fitBounds(
    [
      [7.12, 102.08],
      [23.46, 117.91],
    ],
    {
      paddingTopLeft: [reserve, Math.min(y * 0.13, 50)],
      paddingBottomRight: [10, Math.min(y * 0.16, 64)],
      animate: false,
    }
  );
}

type Props = MapInstance & {
  overview?: boolean;
  selected?: Place | null;
  onChoose?: (place: Place) => void;
  onData?: (value: Boundaries) => void;
  visited?: ReadonlySet<string>;
  wished?: ReadonlySet<string>;
};

export function VietnamLayer({
  map,
  leaflet,
  overview,
  selected,
  onChoose,
  onData,
  visited,
  wished,
}: Props) {
  const [data, setData] = useState(cached);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(map.getZoom());
  const [size, setSize] = useState(map.getSize());

  useEffect(() => {
    if (data || failed) return;
    const controller = new AbortController();
    fetch("/vietnam/provinces.geojson", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((result: Boundaries) => {
        if (controller.signal.aborted) return;
        if (result.features.length !== provinces.length) throw new Error();
        cached = result;
        setData(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [data, failed]);

  useEffect(() => {
    function update() {
      setZoom(map.getZoom());
      setSize(map.getSize());
    }
    map.on("zoomend resize", update);
    update();
    return () => {
      map.off("zoomend resize", update);
    };
  }, [map]);

  useEffect(() => {
    if (data) onData?.(data);
  }, [data, onData]);

  const active = selected?.province;
  const visible = overview || (zoom >= 4 && zoom <= 11);
  useEffect(() => {
    if (!data || !visible) return;
    const layer = leaflet
      .geoJSON(data, {
        interactive: Boolean(onChoose),
        bubblingMouseEvents: false,
        style: (feature) => {
          const p = provinceByCode.get(feature?.properties.code)!;
          const highlighted = active === p.code;
          const seen = visited?.has(p.code);
          return {
            smoothFactor: 0.25,
            color: highlighted ? "#ab4020" : seen ? "#125e55" : "#5b8379",
            weight: highlighted ? 2 : overview ? 0.85 : 1.2,
            opacity: highlighted ? 1 : overview ? 0.9 : 0.68,
            fillColor: highlighted
              ? "#ee8d57"
              : visited
                ? seen
                  ? "#298575"
                  : "#fbf1d9"
                : palette[p.tone],
            fillOpacity: overview ? 1 : highlighted ? 0.23 : seen ? 0.2 : 0.065,
          };
        },
        onEachFeature: (feature, shape) => {
          const p = provinceByCode.get(feature.properties.code)!;
          if (!onChoose) return;
          shape.on("click", (event: L.LeafletMouseEvent) => {
            const island = islands.find(
              (place) =>
                place.province === p.code &&
                isArchipelago(place) &&
                event.latlng.lng > 109.46
            );
            onChoose(island ?? { ...p, province: p.code });
          });
          if (!overview) shape.bindTooltip(p.name, { sticky: true });
        },
      })
      .addTo(map);
    return () => {
      layer.remove();
    };
  }, [data, map, leaflet, active, overview, onChoose, visible, visited]);

  useEffect(() => {
    if (zoom < 4 && !overview) return;
    const layer = leaflet.layerGroup().addTo(map);
    for (const place of islands) {
      const group = isArchipelago(place);
      const point: L.LatLngTuple = [place.latitude, place.longitude];
      const dot = leaflet
        .circleMarker(point, {
          radius: group ? 4 : 2.5,
          color: "white",
          weight: 1,
          fillColor:
            visited && !visited.has(place.province) ? "#688d83" : "#14665e",
          fillOpacity: 1,
          interactive: Boolean(onChoose),
          bubblingMouseEvents: false,
        })
        .addTo(layer);
      if (onChoose) dot.on("click", () => onChoose(place));
      if (!overview && (group || zoom >= 8) && selected?.name !== place.name) {
        dot.bindTooltip(group ? `QĐ. ${place.name} · Việt Nam` : place.name, {
          permanent: true,
          direction: "top",
          className: "island-name",
          opacity: 1,
        });
      }
    }
    return () => {
      layer.remove();
    };
  }, [map, leaflet, overview, onChoose, selected, zoom, visited]);

  if (failed)
    return (
      <button
        type="button"
        className="absolute left-3 bottom-8 z-[410] text-xs bg-white p-2 rounded-xl text-brick"
        onClick={() => setFailed(false)}
      >
        Tải lại ranh giới tỉnh, thành
      </button>
    );
  if (!overview || !onChoose) return null;
  if (!data)
    return (
      <p
        role="status"
        className="absolute z-[410] inset-0 grid place-items-center bg-paper text-pine"
      >
        Đang tải bản đồ…
      </p>
    );
  return (
    <OverviewLabels
      map={map}
      size={size}
      onChoose={onChoose}
      visited={visited}
      wished={wished}
    />
  );
}

function OverviewLabels({
  map,
  size,
  onChoose,
  visited,
  wished,
}: {
  visited?: ReadonlySet<string>;
  wished?: ReadonlySet<string>;
  map: L.Map;
  size: L.Point;
  onChoose: (place: Place) => void;
}) {
  const { x: width, y: height } = size;
  const project = (lat: number, lng: number) =>
    map.latLngToContainerPoint([lat, lng]);
  // Split the east labels around the two archipelagos instead of covering them.
  const ordered = [...provinces].sort((a, b) => b.labelLat - a.labelLat);
  const west = ordered.filter((p) => p.west);
  const east = ordered.filter((p) => !p.west);
  const north = east.filter((p) => p.labelLat > 17);
  const middle = east.filter((p) => p.labelLat <= 17 && p.labelLat > 11.55);
  const south = east.filter((p) => p.labelLat <= 11.55);
  const spacing = width < 500 ? 23 : 26;
  const header = 20;
  const leftGap = Math.min(spacing, (height - header - 27) / (west.length - 1));
  const northEnd = project(17.15, 108.8).y - 12;
  const northGap = Math.min(spacing, (northEnd - header) / (north.length - 1));
  const middleGap = Math.min(
    spacing,
    (project(11.55, 110).y - project(15.65, 110).y - 14) / (middle.length - 1)
  );
  const southStart = Math.min(
    project(7.15, 108).y + 10,
    height - 14 - 2 * Math.min(spacing, height / 20)
  );
  const southGap = Math.min(
    spacing,
    (height - 14 - southStart) / (south.length - 1)
  );

  const labels = ordered.map((p) => {
    const pt = project(p.labelLat, p.labelLng);
    if (p.west) {
      const y =
        (height + header - 27 - leftGap * (west.length - 1)) / 2 +
        leftGap * west.indexOf(p);
      return { p, pt, x: project(15, 101.94).x, y };
    }
    if (north.includes(p))
      return {
        p,
        pt,
        x: project(15, 109).x,
        y: northEnd - (north.length - 1 - north.indexOf(p)) * northGap,
      };
    if (middle.includes(p))
      return {
        p,
        pt,
        x: project(15, 109.8).x,
        y: project(13.6, 110).y + (middle.indexOf(p) - 1) * middleGap,
      };
    return {
      p,
      pt,
      x: project(15, 107.65).x,
      y: southStart + south.indexOf(p) * southGap,
    };
  });

  return (
    <div className="atlas-labels" aria-label="Địa giới Việt Nam">
      <svg width={width} height={height} aria-hidden="true">
        {labels.map(({ p, pt, x, y }) => (
          <g key={p.code} data-seen={visited?.has(p.code)}>
            <path
              d={`M${x},${y} L${x + (p.west ? 6 : -6)},${y} L${pt.x},${pt.y}`}
            />
            <circle cx={pt.x} cy={pt.y} r="1.7" />
          </g>
        ))}
      </svg>
      {labels.map(({ p, x, y }) => (
        <button
          key={p.code}
          type="button"
          style={{ left: x, top: y }}
          className={p.west ? "west" : "east"}
          data-seen={visited?.has(p.code)}
          data-wish={wished?.has(p.code)}
          aria-label={
            p.name +
            (visited?.has(p.code) ? ", đã đi" : "") +
            (wished?.has(p.code) ? ", có nơi muốn đến" : "")
          }
          onClick={() => onChoose({ ...p, province: p.code })}
        >
          {p.name}
        </button>
      ))}
      <span
        className="east-sea"
        style={{ left: project(14, 115.95).x, top: project(14, 115.7).y }}
      >
        Biển Đông
      </span>
      {islands.filter(isArchipelago).map((place) => {
        const point = project(place.latitude, place.longitude);
        const isSouth = place.name === "Trường Sa";
        const right = project(10, 117.92).x + 114;
        const position = isSouth
          ? right < width
            ? { left: right, top: project(9.5, 115).y }
            : { left: width - 6, top: southStart + 12 }
          : {
              left: Math.min(width - 4, point.x + (width < 500 ? 112 : 150)),
              top: point.y,
            };
        return (
          <button
            key={place.name}
            type="button"
            className="archipelago"
            style={position}
            onClick={() => onChoose(place)}
          >
            QĐ. {place.name}
            <small>Việt Nam</small>
          </button>
        );
      })}
    </div>
  );
}
