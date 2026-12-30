import { useEffect, useMemo, useState, type KeyboardEvent, type MouseEvent } from 'react'
import './PinwheelPlayground.css'
import {
  CLOCK,
  PAPER_FIELDS,
  PRESETS,
  applyField,
  axis,
  createGrid,
  gliderTest,
  loadPreset,
  nextField,
  type Field,
  type Preset,
  type Spins,
  type Verdict,
} from './pinwheelModel'

const COLORS = { a: { on: '#f5a23d', off: '#3f7fe0' }, b: { on: '#f35fb4', off: '#2f9e6b' } }
const PULSES: Record<Field, { color: string; angle: number; effect: string }> = {
  a: { color: COLORS.a.off, angle: 158, effect: 'shrink orange' },
  A: { color: COLORS.a.on, angle: -22, effect: 'grow orange' },
  b: { color: COLORS.b.off, angle: -158, effect: 'shrink pink' },
  B: { color: COLORS.b.on, angle: 22, effect: 'grow pink' },
}
const grid = createGrid(26, 12)
const PAD = 0.6

type Frame = { spins: Spins; flipped: number[]; pulses: number; last: Field | null }
const start = (preset: Preset): Frame => ({
  spins: loadPreset(grid, preset),
  flipped: [],
  pulses: 0,
  last: null,
})

function describe(verdict: Verdict): string {
  switch (verdict.kind) {
    case 'glider': {
      const { dx, dy, cycles } = verdict
      const parts = [
        dx && `${Math.abs(dx)} ${dx < 0 ? 'left' : 'right'}`,
        dy && `${Math.abs(dy)} ${dy < 0 ? 'down' : 'up'}`,
      ]
        .filter(Boolean)
        .join(' and ')
      return `Yes, a glider: same shape, moved ${parts} every ${cycles === 1 ? 'clock cycle' : `${cycles} clock cycles`}.`
    }
    case 'still':
      return 'Not a glider: the shape survives but does not move.'
    case 'empty':
      return 'Nothing to test yet. Reverse some magnets first.'
    case 'vanished':
      return 'Not a glider: it disappeared.'
    case 'edge':
      return 'No answer: it reached the array edge before repeating. Start further from the edge.'
    case 'changed':
      return 'Not a glider: the shape kept changing (tested up to 4 cycles per repeat).'
  }
}

function gaussian() {
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random())
}

export default function PinwheelPlayground() {
  const [preset, setPreset] = useState<Preset>('left')
  const [frame, setFrame] = useState(() => start('left'))
  const [fields, setFields] = useState(PAPER_FIELDS)
  const [noise, setNoise] = useState({ percent: 0, sample: 0 })
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(4)
  const [cursor, setCursor] = useState<number | null>(null)
  const [verdict, setVerdict] = useState<string | null>(null)

  const settings = useMemo(
    () => ({
      ...fields,
      disorder: noise.percent
        ? Float64Array.from(grid.magnets, () =>
            Math.max(0.1, 1 + (noise.percent / 100) * gaussian()),
          )
        : undefined,
    }),
    [fields, noise],
  )

  const next = nextField(frame.last)
  const advance = (old: Frame, field: Field): Frame => ({
    ...applyField(grid, old.spins, field, settings),
    pulses: old.pulses + 1,
    last: field,
  })
  const pulse = (field: Field) => {
    setVerdict(null)
    setFrame((old) => advance(old, field))
  }
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(
      () =>
        setFrame((old) => {
          const field = nextField(old.last)
          return {
            ...applyField(grid, old.spins, field, settings),
            pulses: old.pulses + 1,
            last: field,
          }
        }),
      1000 / speed,
    )
    return () => window.clearInterval(timer)
  }, [playing, speed, settings])

  const load = (id: Preset) => {
    setPlaying(false)
    setPreset(id)
    setVerdict(null)
    setFrame(start(id))
    setFields({
      plus: PRESETS[id].plus ?? PAPER_FIELDS.plus,
      minus: PRESETS[id].minus ?? PAPER_FIELDS.minus,
    })
  }
  const flip = (id: number) => {
    setPlaying(false)
    setVerdict(null)
    setCursor(id)
    setFrame((old) => {
      const spins = old.spins.slice()
      spins[id] = -spins[id]
      return { ...old, spins, flipped: [id] }
    })
  }
  const nearest = (x: number, y: number) =>
    grid.magnets.reduce(
      (best, m, i) => {
        const d = (m.x - x) ** 2 + (m.y - y) ** 2
        return d < best.d ? { d, i } : best
      },
      { d: Infinity, i: 0 },
    ).i
  const onClick = (event: MouseEvent<SVGSVGElement>) => {
    const matrix = event.currentTarget.getScreenCTM()
    if (!matrix) return
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    flip(nearest(p.x, grid.rows - p.y))
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const step = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0.5, 0.5],
      ArrowDown: [-0.5, -0.5],
    }[event.key]
    const current = cursor ?? nearest(grid.columns / 2, grid.rows / 2)
    if (step) {
      event.preventDefault()
      const { x, y } = grid.magnets[current]
      setCursor(nearest(x + step[0], y + step[1]))
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      flip(current)
    }
  }
  const runTest = () => {
    setPlaying(false)
    setVerdict(describe(gliderTest(grid, frame.spins, settings, frame.last)))
  }

  const flipped = new Set(frame.flipped)
  const reversed = frame.spins.reduce((n, s) => n + (s > 0 ? 1 : 0), 0)
  const cursorMagnet = cursor === null ? null : grid.magnets[cursor]

  return (
    <div className="pinwheel">
      <h1>Pinwheel glider playground</h1>
      <p>
        A <strong>glider</strong> is a shape that moves and comes back identical. Press Play and
        watch the snake.
      </p>
      <div className="pinwheel-row">
        <label>
          Start with{' '}
          <select value={preset} onChange={(e) => load(e.target.value as Preset)}>
            {Object.entries(PRESETS).map(([id, p]) => (
              <option key={id} value={id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <button
          className="primary"
          onClick={() => {
            setVerdict(null)
            setPlaying((p) => !p)
          }}
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        <button onClick={() => load(preset)}>Reset</button>
        <label>
          Speed{' '}
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
            {[1, 2, 4, 8].map((v) => (
              <option key={v} value={v}>
                {v} pulses/s
              </option>
            ))}
          </select>
        </label>
      </div>
      <p>{PRESETS[preset].note}</p>
      <svg
        className="pinwheel-stage"
        viewBox={`${-PAD} ${-PAD} ${grid.columns + 2 * PAD} ${grid.rows + 2 * PAD}`}
        role="application"
        tabIndex={0}
        aria-label={`Pinwheel lattice, ${reversed} magnets reversed. Arrow keys move the cursor, Enter flips a magnet.`}
        onClick={onClick}
        onKeyDown={onKeyDown}
      >
        {grid.magnets.map(({ x, y, sub, edge }, i) => {
          const u = axis(sub),
            cy = grid.rows - y,
            on = frame.spins[i] > 0,
            d = 0.24
          const line = {
            x1: x - d * u.x,
            y1: cy + d * u.y,
            x2: x + d * u.x,
            y2: cy - d * u.y,
            strokeLinecap: 'round' as const,
          }
          return (
            <g key={i} opacity={on ? 1 : edge ? 0.25 : 0.6}>
              {flipped.has(i) && <line {...line} stroke="#fff" strokeWidth={0.36} />}
              <line
                {...line}
                stroke={COLORS[sub][on ? 'on' : 'off']}
                strokeWidth={on ? 0.24 : 0.17}
              />
            </g>
          )
        })}
        {cursorMagnet && (
          <circle
            cx={cursorMagnet.x}
            cy={grid.rows - cursorMagnet.y}
            r={0.48}
            fill="none"
            stroke="#fff"
            strokeWidth={0.06}
            strokeDasharray="0.15 0.1"
          />
        )}
      </svg>
      <div className="pinwheel-row pinwheel-pulses" role="group" aria-label="Clock pulses">
        {CLOCK.map((field) => (
          <button
            key={field}
            className="pinwheel-pulse"
            disabled={playing}
            aria-current={field === next ? 'step' : undefined}
            onClick={() => pulse(field)}
          >
            <svg width="26" height="26" viewBox="-13 -13 26 26" aria-hidden="true">
              <path
                d="M-10 0H8M3-5 9 0 3 5"
                transform={`rotate(${PULSES[field].angle})`}
                fill="none"
                stroke={PULSES[field].color}
                strokeWidth="3"
              />
            </svg>
            <strong>{field}</strong> {PULSES[field].effect}
          </button>
        ))}
      </div>
      <div className="pinwheel-row">
        <button onClick={runTest}>Is this a glider?</button>
        <span>
          Pulses: {frame.pulses} · Reversed magnets: {reversed}
        </span>
      </div>
      <p role="status">{verdict && <strong>{verdict}</strong>}</p>
      <div className="pinwheel-panels">
        <section>
          <h2>Break it on purpose</h2>
          <label>
            Grow strength H+: {fields.plus} mT
            <input
              type="range"
              min="40"
              max="54"
              step="0.5"
              value={fields.plus}
              onChange={(e) => {
                setVerdict(null)
                setFields((f) => ({ ...f, plus: Number(e.target.value) }))
              }}
            />
          </label>
          <label>
            Shrink strength H−: {fields.minus} mT
            <input
              type="range"
              min="28"
              max="54"
              step="0.5"
              value={fields.minus}
              onChange={(e) => {
                setVerdict(null)
                setFields((f) => ({ ...f, minus: Number(e.target.value) }))
              }}
            />
          </label>
          <label>
            Manufacturing disorder: {noise.percent}%
            <input
              type="range"
              min="0"
              max="5"
              step="0.5"
              value={noise.percent}
              onChange={(e) => {
                setVerdict(null)
                setNoise((n) => ({ percent: Number(e.target.value), sample: n.sample + 1 }))
              }}
            />
          </label>
          <ul>
            <li>
              <strong>H− = 46</strong> (equal): the snake is erased.
            </li>
            <li>
              <strong>H+ = 52:</strong> it explodes.
            </li>
            <li>
              <strong>40 and 30:</strong> it freezes.
            </li>
          </ul>
          <button onClick={() => setFields(PAPER_FIELDS)}>Paper’s fields</button>
        </section>
        <section>
          <h2>How it moves</h2>
          <ol>
            <li>
              <strong>a</strong> cuts the orange tail.
            </li>
            <li>
              <strong>A</strong> adds an orange head.
            </li>
            <li>
              <strong>b</strong> cuts the pink tail.
            </li>
            <li>
              <strong>B</strong> adds a pink head.
            </li>
          </ol>
          <p>
            One flip per pulse. After four, it is the same snake one step over. The field covers
            every magnet; only the ones at the head and tail are loose enough to flip.
          </p>
          <p>
            Try pressing only <strong>A</strong> and <strong>B</strong> to make it longer, or only{' '}
            <strong>a</strong> and <strong>b</strong> to make it shorter.
          </p>
        </section>
        <section>
          <h2>What this models</h2>
          <p>
            Every pulse is calculated from the magnets’ own fields and their switching thresholds.
            The motion is not scripted. White outlines mark the last flips, and the faint border is
            hardened so the edge stays quiet.
          </p>
          <p>
            Setup and parameters:{' '}
            <a href="https://doi.org/10.1038/s41467-025-62515-1">Penty et al., 2025</a>. This is an
            independent implementation. The paper also reports a snake of length one; the shortest
            that works here is two.
          </p>
        </section>
      </div>
    </div>
  )
}
