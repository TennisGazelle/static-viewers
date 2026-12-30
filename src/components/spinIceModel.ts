import type { RuleContext } from './spinIceRule'
export type V = [number, number, number]
export type Cell = { p: V; spins: number[]; a: boolean }
/** sub is the pyrochlore sublattice (0–3): each tetrahedron holds exactly one spin of each. */
export type Spin = { p: V; axis: V; cells: number[]; sign: number; initial: number; sub: number }
/** Crystal size 1–4 gives a cube; TRACK is a long bar along x for watching gliders travel. */
export const TRACK = 0
const dirs: V[] = [
  [1, 1, 1],
  [1, -1, -1],
  [-1, 1, -1],
  [-1, -1, 1],
]
const key = (p: V) => p.join(',')
/** Two ordered ice states. 'straight' magnetises every tetrahedron along x; 'striped' does so only in every other z layer, with alternating ±z rows between. */
export type Background = 'straight' | 'striped'
function backgroundSign(background: Background, p: V, sub: number): number {
  // p sits half an axis out from the centre of its up tetrahedron.
  const [x, , z] = p.map((v, i) => v - dirs[sub][i] / 2)
  if (background === 'straight' || z % 4 === 0) return sub < 2 ? 1 : -1
  return (sub === 0 || sub === 3) === (x % 4 === 0) ? 1 : -1
}
export function lattice(n: number, background: Background = 'straight') {
  const reach: V = n === TRACK ? [22, 5, 5] : [n * 3, n * 3, n * 3],
    span = n === TRACK ? 8 : n
  const cells: Cell[] = [],
    spins: Spin[] = [],
    byPosition = new Map<string, number>()
  // The centres form the diamond lattice; their shared corners form the pyrochlore lattice.
  for (let x = -span; x <= span; x++)
    for (let y = -span; y <= span; y++)
      for (let z = -span; z <= span; z++) {
        const a: V = [2 * (x + y), 2 * (y + z), 2 * (x + z)]
        for (const [p, up] of [
          [a, true],
          [[a[0] + 1, a[1] + 1, a[2] + 1], false],
        ] as [V, boolean][]) {
          if (p.some((v, i) => Math.abs(v) > reach[i])) continue
          cells.push({ p, spins: [], a: up })
        }
      }
  cells.forEach((cell, ci) =>
    dirs.forEach((d, di) => {
      const axis = d,
        p: V = [
          cell.p[0] + (cell.a ? d[0] : -d[0]) / 2,
          cell.p[1] + (cell.a ? d[1] : -d[1]) / 2,
          cell.p[2] + (cell.a ? d[2] : -d[2]) / 2,
        ]
      const k = key(p)
      let si = byPosition.get(k)
      if (si === undefined) {
        si = spins.length
        byPosition.set(k, si)
        const sign = backgroundSign(background, p, di)
        spins.push({ p, axis, cells: [], sign, initial: sign, sub: di })
      }
      spins[si].cells.push(ci)
      cell.spins.push(si)
    }),
  )
  return { cells, spins }
}

export type Model = ReturnType<typeof lattice>
export type Pattern = 'balanced' | 'pair' | 'separated' | 'two-pairs' | 'random' | GliderPattern
export type GliderPattern =
  | 'glider-left'
  | 'glider-right'
  | 'glider-long'
  | 'gliders-pass'
  | 'gliders-crash'
  | 'walker'
  | 'walker-pass'
  | 'walker-wreck'
export function charge(model: Model, index: number): number {
  const cell = model.cells[index]
  return cell.spins.reduce((total, i) => total + model.spins[i].sign * (cell.a ? 1 : -1), 0) / 2
}
export function flipSpin(model: Model, id: number): Model {
  return { ...model, spins: model.spins.map((s, i) => (i === id ? { ...s, sign: -s.sign } : s)) }
}
export function loadPattern(
  size: number,
  pattern: Pattern,
  random: () => number = Math.random,
): Model {
  if (isGliderPattern(pattern)) return loadGliders(pattern)
  let model = lattice(size)
  if (pattern === 'balanced') return model
  if (pattern === 'random')
    return { ...model, spins: model.spins.map((s) => ({ ...s, sign: random() < 0.5 ? -1 : 1 })) }
  const interior = model.spins
    .map((spin, id) => ({ spin, id }))
    .filter(({ spin }) => spin.cells.length === 2)
    .sort((a, b) => Math.hypot(...a.spin.p) - Math.hypot(...b.spin.p))
  if (!interior.length) return model
  const first = interior[0]
  model = flipSpin(model, first.id)
  if (pattern === 'pair') return model
  if (pattern === 'separated') {
    // Extend the flipped-spin path while preserving exactly one positive and one negative defect.
    const candidate = interior.find(
      ({ id, spin }) =>
        id !== first.id &&
        spin.cells.some((i) => first.spin.cells.includes(i)) &&
        (() => {
          const trial = flipSpin(model, id),
            charges = trial.cells.map((_, i) => charge(trial, i)).filter(Boolean)
          return (
            charges.length === 2 &&
            charges.includes(1) &&
            charges.includes(-1) &&
            !spin.cells.every((i) => first.spin.cells.includes(i))
          )
        })(),
    )
    return candidate ? flipSpin(model, candidate.id) : model
  }
  const second = interior
    .slice()
    .reverse()
    .find(({ spin }) => spin.cells.every((i) => !first.spin.cells.includes(i)))
  return second ? flipSpin(model, second.id) : model
}
// Neighbor magnets share either tetrahedron with this magnet (six for an interior spin).
export function neighborhood(model: Model, id: number): RuleContext {
  const spin = model.spins[id]
  const neighbors = new Set(
    spin.cells.flatMap((cell) => model.cells[cell].spins).filter((i) => i !== id),
  )
  const on = [...neighbors].filter((i) => model.spins[i].sign > 0).length
  const charges = spin.cells.map((i) => charge(model, i))
  const north = charges.filter((q) => q > 0).length,
    south = charges.filter((q) => q < 0).length
  const after = spin.cells.map(
    (i, index) => charges[index] - spin.sign * (model.cells[i].a ? 1 : -1),
  )
  const empty = charges.every((q) => q === 0),
    single = charges.filter((q) => q !== 0).length === 1
  const opposite = charges.length === 2 && charges[0] * charges[1] < 0
  const same = charges.length === 2 && charges[0] * charges[1] > 0
  const annihilates = opposite && after.every((q) => q === 0)
  const moves_charge =
    single &&
    after.filter((q) => q !== 0).length === 1 &&
    after[0] === charges[1] &&
    after[1] === charges[0]
  return {
    on,
    off: neighbors.size - on,
    self: spin.sign > 0 ? 1 : 0,
    north,
    south,
    charged: north + south,
    empty,
    single,
    opposite,
    same,
    annihilates,
    moves_charge,
  }
}
// Evaluate every interior spin against the same snapshot. Apply non-conflicting flips together.
export function evolve(model: Model, rule: (ctx: RuleContext) => boolean, choose: number): Model {
  const proposals = model.spins.flatMap((spin, id) => {
    if (spin.cells.length !== 2) return []
    const ctx = neighborhood(model, id)
    return rule(ctx) ? [{ id, cells: spin.cells, annihilates: ctx.annihilates }] : []
  })
  if (!proposals.length) return model
  // Rotate the candidates to vary ties across frames; annihilations always go first.
  const offset = Math.max(0, Math.min(proposals.length - 1, Math.floor(choose * proposals.length)))
  const rotated = [...proposals.slice(offset), ...proposals.slice(0, offset)]
  const ordered = [
    ...rotated.filter((p) => p.annihilates),
    ...rotated.filter((p) => !p.annihilates),
  ]
  const used = new Set<number>(),
    flips = new Set<number>()
  for (const proposal of ordered) {
    if (proposal.cells.some((cell) => used.has(cell))) continue
    proposal.cells.forEach((cell) => used.add(cell))
    flips.add(proposal.id)
  }
  return {
    ...model,
    spins: model.spins.map((spin, id) => (flips.has(id) ? { ...spin, sign: -spin.sign } : spin)),
  }
}

// Nearest-neighbour spin ice: E = 2·J_eff·ΣQ². A pair costs 4 J_eff and a charge hop costs nothing
// (Jaubert & Holdsworth, https://doi.org/10.1038/nphys1227). Energies below are in units of J_eff.
export const flipCost = (model: Model, id: number) =>
  costOf(
    model,
    model.spins.map((s) => s.sign),
    id,
  )
function costOf(model: Model, signs: ArrayLike<number>, id: number): number {
  let cost = 0
  for (const c of model.spins[id].cells) {
    const cell = model.cells[c]
    let sum = 0
    for (const i of cell.spins) sum += signs[i]
    // Q goes from sum/2 to sum/2 - sign, on either kind of tetrahedron.
    cost += 2 * ((sum / 2 - signs[id]) ** 2 - (sum / 2) ** 2)
  }
  return cost
}
const withSigns = (model: Model, signs: ArrayLike<number>): Model => ({
  ...model,
  spins: model.spins.map((s, i) => (s.sign === signs[i] ? s : { ...s, sign: signs[i] })),
})

/** Order in which the clock visits sublattices. Alternating the two background signs is what permits gliders. */
export const CLOCK_ORDER = [0, 2, 1, 3] as const
/** One clock phase: every interior spin of one sublattice flips if that does not cost energy. No two of them share a tetrahedron. */
export function clockStep(model: Model, phase: number): Model {
  const signs = model.spins.map((s) => s.sign),
    next = signs.slice(),
    sub = CLOCK_ORDER[phase % 4]
  model.spins.forEach((spin, id) => {
    if (spin.sub === sub && spin.cells.length === 2 && costOf(model, signs, id) <= 0)
      next[id] = -signs[id]
  })
  return withSigns(model, next)
}
/** One Metropolis sweep at a temperature in units of J_eff: random spins, one at a time, as in simulations of real spin ice. */
export function metropolisSweep(
  model: Model,
  temperature: number,
  random: () => number = Math.random,
): Model {
  const signs = model.spins.map((s) => s.sign),
    interior = model.spins.flatMap((s, id) => (s.cells.length === 2 ? [id] : []))
  for (let n = 0; n < interior.length; n++) {
    const id = interior[Math.floor(random() * interior.length)],
      cost = costOf(model, signs, id)
    if (cost <= 0 || (temperature > 0 && random() < Math.exp(-cost / temperature)))
      signs[id] = -signs[id]
  }
  return withSigns(model, signs)
}

/**
 * Helical strings of 4 × `links` magnets that glide along x under clockStep, one cubic cell (4 units) per four phases.
 * The two directions come from the two shapes, not from two rules.
 */
type GliderShape = 'left' | 'right' | 'walker'
const SHAPES: Record<GliderShape, V[]> = {
  left: [
    [0.5, 0.5, 0.5],
    [-0.5, 0.5, -0.5],
    [-1.5, 1.5, -0.5],
    [-2.5, 1.5, 0.5],
  ],
  right: [
    [-0.5, -0.5, 0.5],
    [-1.5, -0.5, 1.5],
    [-2.5, 0.5, 1.5],
    [-3.5, 0.5, 0.5],
  ],
  // Only on the striped background, where `at` must be a multiple of 4 in x and z: 3 cubic cells right every 13 cycles,
  // changing shape on the way.
  walker: [
    [3.5, -0.5, 0.5],
    [2.5, 2.5, 0.5],
    [1.5, 1.5, 0.5],
    [2.5, 0.5, 2.5],
    [2.5, -0.5, 1.5],
    [1.5, 0.5, 1.5],
    [3.5, 2.5, 1.5],
    [3.5, 1.5, 2.5],
  ],
}
export function addGlider(model: Model, shape: GliderShape, at: V, links = 1): Model {
  for (let link = 0; link < links; link++)
    for (const p of SHAPES[shape]) {
      const target = [p[0] + at[0] - 4 * link, p[1] + at[1], p[2] + at[2]]
      const id = model.spins.findIndex((s) => s.p.every((v, i) => v === target[i]))
      if (id < 0 || model.spins[id].cells.length !== 2)
        throw new Error('Glider does not fit inside this crystal.')
      model = flipSpin(model, id)
    }
  return model
}

/** Glider seeds always use the TRACK crystal: they need an unbroken run along x. `frames` is when playback restarts. */
type GliderSeed = { background: Background; frames: number; shapes: [GliderShape, V, number][] }
const GLIDERS: Record<GliderPattern, GliderSeed> = {
  'glider-left': { background: 'straight', frames: 48, shapes: [['left', [16, 0, 0], 1]] },
  'glider-right': { background: 'straight', frames: 48, shapes: [['right', [-16, 0, 0], 1]] },
  'glider-long': { background: 'straight', frames: 48, shapes: [['left', [16, 0, 0], 3]] },
  'gliders-pass': {
    background: 'straight',
    frames: 48,
    shapes: [
      ['left', [16, 0, 0], 1],
      ['right', [-16, 0, 0], 1],
    ],
  },
  'gliders-crash': {
    background: 'straight',
    frames: 48,
    shapes: [
      ['left', [16, 0, 0], 1],
      ['right', [-14, 0, -2], 1],
    ],
  },
  walker: { background: 'striped', frames: 164, shapes: [['walker', [-20, 0, 0], 1]] },
  'walker-pass': {
    background: 'striped',
    frames: 164,
    shapes: [
      ['walker', [-20, 0, 0], 1],
      ['left', [16, 0, 0], 1],
    ],
  },
  'walker-wreck': {
    background: 'striped',
    frames: 120,
    shapes: [
      ['walker', [-20, 0, 0], 1],
      ['left', [16, 2, 2], 1],
    ],
  },
}
export const isGliderPattern = (pattern: Pattern): pattern is GliderPattern => pattern in GLIDERS
export const loopFrames = (pattern: GliderPattern) => GLIDERS[pattern].frames
function loadGliders(pattern: GliderPattern): Model {
  const { background, shapes } = GLIDERS[pattern]
  return shapes.reduce(
    (model, [shape, at, links]) => addGlider(model, shape, at, links),
    lattice(TRACK, background),
  )
}
