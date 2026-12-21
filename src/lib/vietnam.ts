import type { LocationPreset } from "@/types/memory";
import provinces from "./provinces.json";
import islands from "./islands.json";

export { provinces, islands };
export type Province = (typeof provinces)[number];
export type Place = LocationPreset & { province: string };
export const provinceByCode = new Map(provinces.map((p) => [p.code, p]));
export const isArchipelago = (place: Place) =>
  place.name === "Hoàng Sa" || place.name === "Trường Sa";

export function locationTitle(place: Place) {
  const parent = provinceByCode.get(place.province)?.name;
  return parent && parent !== place.name
    ? `${place.name}, ${parent}`
    : place.name;
}

export function searchText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d");
}

// Keep old names searchable at their own locations, including former capitals.
const destinations: [string, string, number, number][] = [
  ["Hà Giang", "08", 22.8026, 104.9784],
  ["Yên Bái", "15", 21.7229, 104.9113],
  ["Bắc Kạn", "19", 22.147, 105.8348],
  ["Bắc Giang", "24", 21.281, 106.197],
  ["Hòa Bình", "25", 20.818, 105.338],
  ["Vĩnh Phúc", "25", 21.309, 105.604],
  ["Hải Dương", "31", 20.938, 106.321],
  ["Thái Bình", "33", 20.446, 106.337],
  ["Hà Nam", "37", 20.545, 105.912],
  ["Nam Định", "37", 20.433, 106.178],
  ["Quảng Bình", "44", 17.469, 106.622],
  ["Quảng Nam", "48", 15.573, 108.475],
  ["Kon Tum", "51", 14.354, 108.007],
  ["Bình Định", "52", 13.777, 109.223],
  ["Ninh Thuận", "56", 11.565, 108.989],
  ["Phú Yên", "66", 13.088, 109.306],
  ["Bình Thuận", "68", 10.928, 108.102],
  ["Đắk Nông", "68", 12.005, 107.688],
  ["Bình Phước", "75", 11.535, 106.89],
  ["Bình Dương", "79", 10.98, 106.651],
  ["Bà Rịa - Vũng Tàu", "79", 10.497, 107.168],
  ["Long An", "80", 10.536, 106.413],
  ["Tiền Giang", "82", 10.36, 106.36],
  ["Bến Tre", "86", 10.242, 106.376],
  ["Trà Vinh", "86", 9.935, 106.342],
  ["Kiên Giang", "91", 10.012, 105.08],
  ["Hậu Giang", "92", 9.784, 105.471],
  ["Sóc Trăng", "92", 9.603, 105.974],
  ["Bạc Liêu", "96", 9.285, 105.724],
  ["Thừa Thiên Huế", "46", 16.4637, 107.5909],
  ["Đà Lạt", "68", 11.9404, 108.4583],
  ["Hội An", "48", 15.8801, 108.338],
  ["Sa Pa", "15", 22.3364, 103.8438],
  ["Nha Trang", "56", 12.2388, 109.1896],
  ["Vũng Tàu", "79", 10.346, 107.0843],
  ["Sài Gòn", "79", 10.7769, 106.7009],
];

export const otherLocations: Place[] = destinations.map(
  ([name, province, latitude, longitude]) => ({
    name,
    province,
    latitude,
    longitude,
  })
);

export const provincePlaces = provinces.map((p) => ({
  ...p,
  province: p.code,
}));
export const mainPlaces: Place[] = [
  ...provincePlaces,
  ...islands,
  ...otherLocations,
];

let wardIndex: Place[] | undefined;
export async function loadWards(signal?: AbortSignal) {
  if (wardIndex) return wardIndex;
  const response = await fetch("/vietnam/wards.json", { signal });
  if (!response.ok) throw new Error("Chưa tải được xã, phường.");
  const data: Place[] = await response.json();
  if (!Array.isArray(data) || data.length !== 3308)
    throw new Error("Dữ liệu địa điểm chưa đầy đủ.");
  wardIndex = data;
  return data;
}
