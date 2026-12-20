import type L from "leaflet";

// CARTO can return an API-key notice as a valid image, bypassing Leaflet's tileerror.
export function addMapTiles(leaflet: typeof L, map: L.Map) {
  return leaflet
    .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    })
    .addTo(map);
}
