/**
 * Pinwheel artificial spin ice driven by astroid clocking, after Penty et al. (2025),
 * https://doi.org/10.1038/s41467-025-62515-1. Magnets are point dipoles with a
 * generalised Stoner–Wohlfarth switching threshold (the flatspin model).
 * Lengths are in lattice spacings; fields are in millitesla.
 */
export type Field = 'a' | 'A' | 'b' | 'B'
export type Magnet = { x: number; y: number; sub: 'a' | 'b'; edge: boolean }
export type Grid = {
  columns: number
  rows: number
  alpha: number
  magnets: Magnet[]
  neighbors: { id: number; hx: number; hy: number }[][]
}
/** spins[i] is +1 for rightward (orange/pink) and -1 for leftward (blue/green). */
export type Spins = Int8Array
export type Settings = { plus: number; minus: number; disorder?: Float64Array }

export const CLOCK: readonly Field[] = ['a', 'A', 'b', 'B']
export const PAPER_FIELDS = { plus: 46, minus: 40.5 }
const HK = 130.3,
  B = 0.404,
  C = 1,
  BETA = 1.7331,
  GAMMA = 3.5195
const ALPHA = 1.627
const REACH = 10
const CLOCK_ANGLE = (22 * Math.PI) / 180
const S = Math.SQRT1_2
/** Rightward unit moment: La magnets lie along +45°, Lb along -45° (y points up). */
export const axis = (sub: 'a' | 'b') => ({ x: S, y: sub === 'a' ? S : -S })

export function createGrid(columns: number, rows: number, alpha = ALPHA): Grid {
  const magnets: Magnet[] = []
  for (let y = 0; y <= 2 * rows; y++)
    for (let x = 0; x <= 2 * columns; x++) {
      if ((x + y) % 2 === 0) continue
      // Two outer layers, one per sublattice, are hardened so the array edge cannot nucleate.
      magnets.push({
        x: x / 2,
        y: y / 2,
        sub: x % 2 ? 'a' : 'b',
        edge: x < 2 || y < 2 || x > 2 * columns - 2 || y > 2 * rows - 2,
      })
    }
  const neighbors = magnets.map((m) => {
    const list: Grid['neighbors'][number] = []
    for (let dy = -REACH; dy <= REACH; dy += 0.5)
      for (let dx = -REACH; dx <= REACH; dx += 0.5) {
        const r2 = dx * dx + dy * dy
        if (r2 === 0 || r2 > REACH * REACH) continue
        const id = magnetAt(columns, rows, m.x + dx, m.y + dy)
        if (id < 0) continue
        const u = axis(magnets[id].sub),
          r = Math.sqrt(r2),
          along = (3 * (u.x * dx + u.y * dy)) / r2
        list.push({
          id,
          hx: (alpha * (along * dx - u.x)) / (r2 * r),
          hy: (alpha * (along * dy - u.y)) / (r2 * r),
        })
      }
    return list
  })
  return { columns, rows, alpha, magnets, neighbors }
}

export const emptySpins = (grid: Grid): Spins => new Int8Array(grid.magnets.length).fill(-1)

/** Index of the magnet at a half-integer position, or -1. Magnets fill alternate sites row by row. */
function magnetAt(columns: number, rows: number, x: number, y: number): number {
  const i = 2 * x,
    j = 2 * y,
    width = 2 * columns + 1
  if (i < 0 || j < 0 || i >= width || j > 2 * rows || (i + j) % 2 === 0) return -1
  return (j * width + i - 1) / 2
}
export const findMagnet = (grid: Grid, x: number, y: number) =>
  magnetAt(grid.columns, grid.rows, x, y)

export function fieldVector(field: Field, { plus, minus }: Settings) {
  const strength = field === 'A' || field === 'B' ? plus : -minus
  const angle = field.toLowerCase() === 'a' ? CLOCK_ANGLE : -CLOCK_ANGLE
  return { x: strength * Math.cos(angle), y: strength * Math.sin(angle) }
}

/** Apply one clock pulse; the magnet furthest past its threshold flips first until none can. */
export function applyField(
  grid: Grid,
  before: Spins,
  field: Field,
  settings: Settings,
): { spins: Spins; flipped: number[] } {
  const spins = before.slice(),
    external = fieldVector(field, settings),
    n = spins.length
  const hx = new Float64Array(n).fill(external.x),
    hy = new Float64Array(n).fill(external.y)
  for (let i = 0; i < n; i++)
    for (const k of grid.neighbors[i]) {
      hx[i] += spins[k.id] * k.hx
      hy[i] += spins[k.id] * k.hy
    }
  const flipped = new Set<number>()
  for (let guard = 0; guard < 4 * n; guard++) {
    let best = -1,
      most = 1
    for (let i = 0; i < n; i++) {
      const { sub, edge } = grid.magnets[i],
        u = axis(sub)
      const parallel = hx[i] * u.x + hy[i] * u.y
      if (parallel * spins[i] >= 0) continue
      const hk = HK * (edge ? 10 : 1) * (settings.disorder?.[i] ?? 1)
      const perpendicular = hx[i] * u.y - hy[i] * u.x
      const crossing =
        Math.abs(parallel / (B * hk)) ** (2 / GAMMA) +
        Math.abs(perpendicular / (C * hk)) ** (2 / BETA)
      if (crossing > most) {
        most = crossing
        best = i
      }
    }
    if (best < 0) break
    spins[best] = -spins[best]
    if (!flipped.delete(best)) flipped.add(best)
    // Dipole coupling between two magnets depends on the source, so look it up from each receiver.
    const { x, y, sub } = grid.magnets[best],
      u = axis(sub)
    for (const { id } of grid.neighbors[best]) {
      const dx = x - grid.magnets[id].x,
        dy = y - grid.magnets[id].y,
        r2 = dx * dx + dy * dy,
        r3 = r2 * Math.sqrt(r2)
      const along = (3 * (u.x * dx + u.y * dy)) / r2
      hx[id] += (2 * spins[best] * grid.alpha * (along * dx - u.x)) / r3
      hy[id] += (2 * spins[best] * grid.alpha * (along * dy - u.y)) / r3
    }
  }
  return { spins, flipped: [...flipped] }
}

export const nextField = (last: Field | null): Field =>
  last ? CLOCK[(CLOCK.indexOf(last) + 1) % 4] : CLOCK[0]

/** One full clock cycle, picking up after the `last` pulse applied. */
export function runCycle(
  grid: Grid,
  spins: Spins,
  settings: Settings,
  last: Field | null = null,
): Spins {
  for (let i = 0, field = nextField(last); i < 4; i++, field = nextField(field))
    spins = applyField(grid, spins, field, settings).spins
  return spins
}

/** Fig. 2 snake: `length` magnets per sublattice. The mirrored snake is the same shape turned 180°. */
export function addSnake(
  grid: Grid,
  spins: Spins,
  direction: 'left' | 'right',
  length: number,
  x: number,
  row: number,
): Spins {
  const next = spins.slice(),
    side = direction === 'left' ? 0.5 : -0.5
  for (let k = 0; k < length; k++) {
    for (const id of [
      findMagnet(grid, x + k, row + 0.5),
      findMagnet(grid, x + k + side, row + 0.5 + side),
    ]) {
      if (id < 0) throw new Error('Snake does not fit on this grid.')
      next[id] = 1
    }
  }
  return next
}

export type Preset = 'left' | 'right' | 'short' | 'long' | 'pass' | 'collide' | 'block' | 'empty'
export const PRESETS: Record<
  Preset,
  { label: string; note: string; plus?: number; minus?: number }
> = {
  left: {
    label: 'Left-moving snake',
    note: 'The paper’s Fig. 2 glider: orange row on top, pink row below. The pointed head is on the left.',
  },
  right: {
    label: 'Right-moving snake',
    note: 'Same shape turned around: pink on top, orange below. Same clock, opposite direction.',
  },
  short: {
    label: 'Shortest snake here (length 2)',
    note: 'Two magnets per row. It needs a gentler negative field, so H− starts at 37 mT.',
    minus: 37,
  },
  long: {
    label: 'Long snake (length 9)',
    note: 'Only the head and tail do any work, so length does not change the speed.',
  },
  pass: {
    label: 'Two snakes passing',
    note: 'Opposite directions under one shared clock, four rows apart.',
  },
  collide: {
    label: 'Head-on collision',
    note: 'Two snakes on the same row. With these fields they destroy each other.',
  },
  block: {
    label: 'Square block (not a glider)',
    note: 'A counterexample: it has no head or tail, so it grows instead of travelling.',
  },
  empty: {
    label: 'Empty: draw your own',
    note: 'Tap magnets to reverse them, then run the glider test.',
  },
}

export function loadPreset(grid: Grid, preset: Preset): Spins {
  const blank = emptySpins(grid),
    row = Math.floor(grid.rows / 2),
    right = grid.columns - 3
  switch (preset) {
    case 'left':
      return addSnake(grid, blank, 'left', 5, right - 6, row)
    case 'right':
      return addSnake(grid, blank, 'right', 5, 5, row)
    case 'short':
      return addSnake(grid, blank, 'left', 2, right - 3, row)
    case 'long':
      return addSnake(grid, blank, 'left', 9, right - 10, row)
    case 'pass':
      return addSnake(
        grid,
        addSnake(grid, blank, 'left', 4, right - 5, row - 2),
        'right',
        4,
        5,
        row + 2,
      )
    case 'collide':
      return addSnake(grid, addSnake(grid, blank, 'left', 4, right - 5, row), 'right', 4, 5, row)
    case 'block':
      return blank.map((_, i) => {
        const { x, y } = grid.magnets[i]
        return Math.abs(x - grid.columns / 2) <= 1.5 && Math.abs(y - grid.rows / 2) <= 1.5 ? 1 : -1
      })
    default:
      return blank
  }
}

export type Verdict =
  | { kind: 'glider'; dx: number; dy: number; cycles: number }
  | { kind: 'still' | 'empty' | 'vanished' | 'edge' | 'changed' }

const reversed = (spins: Spins) => [...spins.keys()].filter((i) => spins[i] > 0)

/** A glider must return to exactly the same shape, displaced, and do it twice in a row. */
export function gliderTest(
  grid: Grid,
  start: Spins,
  settings: Settings,
  last: Field | null = null,
  maxPeriod = 4,
): Verdict {
  const origin = reversed(start)
  if (!origin.length) return { kind: 'empty' }
  const shift = (from: number[], to: number[]) => {
    if (from.length !== to.length) return null
    const p = grid.magnets[from[0]],
      q = grid.magnets[to[0]],
      dx = q.x - p.x,
      dy = q.y - p.y
    return from.every(
      (id, k) => findMagnet(grid, grid.magnets[id].x + dx, grid.magnets[id].y + dy) === to[k],
    )
      ? { dx, dy }
      : null
  }
  const frames = [origin]
  let state = start
  for (let cycle = 1; cycle <= 2 * maxPeriod; cycle++) {
    state = runCycle(grid, state, settings, last)
    const now = reversed(state)
    if (!now.length) return { kind: 'vanished' }
    frames.push(now)
    if (cycle % 2 === 0) {
      const half = cycle / 2,
        first = shift(origin, frames[half]),
        second = shift(frames[half], now)
      if (first && second && first.dx === second.dx && first.dy === second.dy) {
        return first.dx || first.dy ? { kind: 'glider', ...first, cycles: half } : { kind: 'still' }
      }
    }
    if (
      now.some((id) => {
        const { x, y } = grid.magnets[id]
        return x < 2 || y < 2 || x > grid.columns - 2 || y > grid.rows - 2
      })
    )
      return { kind: 'edge' }
  }
  return { kind: 'changed' }
}
