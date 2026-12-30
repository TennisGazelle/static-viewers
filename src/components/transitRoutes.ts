// Calendar slots and lane coordinates are fixed. Reserve space between them
// before filtering so a route stays put when another character is hidden.
type Point = { x: number; y: number }
type Interval = { low: number; high: number; track: number }
type Tracks = Map<number, Interval[]>
type Station = { id: string; slot: number; lane: string }
type Route = { id: string; kind: string; events: string[] }

function reserve(tracks: Tracks, line: number, from: number, to: number, clearance = 0) {
  const low = Math.min(from, to)
  const high = Math.max(from, to)
  const intervals = tracks.get(line) ?? []
  const occupied = new Set(
    intervals.filter((i) => i.low < high && low < i.high).map((i) => i.track),
  )
  for (let index = 0; ; index++) {
    const track = Math.ceil(index / 2) * (index % 2 ? 1 : -1)
    if (Math.abs(track) < clearance || occupied.has(track)) continue
    intervals.push({ low, high, track })
    tracks.set(line, intervals)
    return track
  }
}

function toward(a: Point, b: Point, distance: number): Point {
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  const ratio = length ? distance / length : 0
  return { x: a.x + (b.x - a.x) * ratio, y: a.y + (b.y - a.y) * ratio }
}

function roundedPath(raw: Point[]) {
  const points = raw.filter((p, i) => !i || p.x !== raw[i - 1].x || p.y !== raw[i - 1].y)
  const end = points.length - 1
  if (end < 1) return ''
  points[end] = toward(
    points[end],
    points[end - 1],
    Math.min(
      14,
      Math.hypot(points[end].x - points[end - 1].x, points[end].y - points[end - 1].y) * 0.8,
    ),
  )
  let d = `M${points[0].x},${points[0].y}`
  for (let i = 1; i < end; i++) {
    const a = points[i - 1],
      b = points[i],
      c = points[i + 1]
    const radius = Math.min(
      9,
      Math.hypot(b.x - a.x, b.y - a.y) / 2,
      Math.hypot(c.x - b.x, c.y - b.y) / 2,
    )
    const entry = toward(b, a, radius),
      exit = toward(b, c, radius)
    d += ` L${entry.x},${entry.y} Q${b.x},${b.y} ${exit.x},${exit.y}`
  }
  return d + ` L${points[end].x},${points[end].y}`
}

export function routeSegments(
  stations: Station[],
  routes: Route[],
  lanes: Map<string, number>,
  x: (slot: number) => number,
) {
  const points = new Map(stations.map((s) => [s.id, { x: x(s.slot), y: lanes.get(s.lane)! }]))
  const horizontal: Tracks = new Map()
  const vertical: Tracks = new Map()
  const result = new Map<string, { d: string; tag: Point }[]>()
  const rank = (kind: string) => (kind === 'causal' ? 2 : kind === 'uncertain' ? 1 : 0)

  function trackY(y: number, from: number, to: number) {
    const passesStation = [...points.values()].some(
      (p) => p.y === y && p.x > Math.min(from, to) && p.x < Math.max(from, to),
    )
    return y + 11 * reserve(horizontal, y, from, to, passesStation ? 2 : 0)
  }

  for (const route of [...routes].sort((a, b) => rank(a.kind) - rank(b.kind))) {
    const segments = route.events.slice(1).map((id, i) => {
      const a = points.get(route.events[i])!,
        b = points.get(id)!
      const step = x(1) - x(0)
      if (a.y === b.y) {
        const y = trackY(a.y, a.x, b.x)
        const inset = Math.sign(b.x - a.x) * Math.min(48, Math.abs(y - a.y) + 15)
        return {
          d: roundedPath([a, { x: a.x + inset, y }, { x: b.x - inset, y }, b]),
          tag: { x: a.x + (Math.sign(b.x - a.x) * step) / 2, y: y - 11 },
        }
      }

      // Use the gutter between dates, including for events at the same date.
      const midSlot = Math.floor(((a.x + b.x) / 2 - x(0)) / step)
      const gutter = x(midSlot) + step / 2
      const trunk = gutter + 11 * reserve(vertical, gutter, a.y, b.y)
      const ya = trackY(a.y, a.x, trunk),
        yb = trackY(b.y, trunk, b.x)
      const start = Math.sign(trunk - a.x),
        finish = Math.sign(b.x - trunk)
      const rise = Math.sign(yb - ya)
      const bend = Math.min(
        25,
        Math.abs(yb - ya) / 3,
        Math.abs(trunk - a.x) / 3,
        Math.abs(b.x - trunk) / 3,
      )
      const leadA = Math.min(Math.abs(trunk - a.x) / 3, 15 + Math.abs(ya - a.y))
      const leadB = Math.min(Math.abs(b.x - trunk) / 3, 15 + Math.abs(yb - b.y))
      return {
        d: roundedPath([
          a,
          { x: a.x + start * leadA, y: ya },
          { x: trunk - start * bend, y: ya },
          { x: trunk, y: ya + rise * bend },
          { x: trunk, y: yb - rise * bend },
          { x: trunk + finish * bend, y: yb },
          { x: b.x - finish * leadB, y: yb },
          b,
        ]),
        tag: { x: trunk, y: (ya + yb) / 2 - 7 },
      }
    })
    result.set(route.id, segments)
  }
  return result
}
