/** Number of milliseconds in a UTC calendar day. */
export const DAY_MS = 86_400_000

/** A repeatable catalog index for the same UTC date and catalog order. */
export function dailyColorIndex(count: number, day: number): number {
  if (count <= 0) return -1
  const mixed = Math.imul(day ^ (day >>> 16), 0x45d9f3b) >>> 0
  return mixed % count
}

/** Pick uniformly; when possible, avoid immediately repeating the current color. */
export function randomColorIndex(
  count: number,
  current: number,
  random: () => number = Math.random,
): number {
  if (count <= 0) return -1
  if (count === 1) return 0
  if (current < 0 || current >= count) return Math.floor(random() * count)
  const index = Math.floor(random() * (count - 1))
  return index >= current ? index + 1 : index
}
