// One bit per public directory entry, five slots per base-32 character.
// The order of the v1 directories is append-only, including retired places.
export const wishKey = "vn_wishes_v1";
export const islandStart = 100;
export const destinationStart = 150;
export const wardStart = 200;
const maxDigits = 720;

export function decodeWishes(value: unknown) {
  const slots = new Set<number>();
  if (
    typeof value !== "string" ||
    value.length > maxDigits ||
    !/^[0-9a-v]*$/.test(value)
  )
    return slots;
  for (let i = 0; i < value.length; i++) {
    const bits = parseInt(value[i], 32);
    for (let j = 0; j < 5; j++) {
      if (bits & (1 << j)) slots.add(i * 5 + j);
    }
  }
  return slots;
}

export function encodeWishes(slots: ReadonlySet<number>) {
  const digits = Array<number>(
    Math.ceil((Math.max(-1, ...slots) + 1) / 5)
  ).fill(0);
  if (digits.length > maxDigits)
    throw new RangeError("Wishlist directory exceeds v1 capacity");
  for (const slot of slots) digits[Math.floor(slot / 5)] |= 1 << slot % 5;
  return digits.map((d) => d.toString(32)).join("");
}
