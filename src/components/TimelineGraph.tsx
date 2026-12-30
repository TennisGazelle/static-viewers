import { useEffect, useMemo, useRef, useState } from 'react'

import { routeSegments } from './transitRoutes'

type Character = string
type Kind = 'forward' | 'reverse' | 'uncertain' | 'causal'
type StoryEvent = {
  id: string
  slot: number
  lane: string
  label: string[]
  detail: string
  source: string
  status: 'chapter' | 'outline' | 'hypothesis' | 'direction' | 'film'
  dy: number
}
type Data = {
  slots: { id: number; year: string; date: string; note: string }[]
  lanes: { id: string; label: string; y: number; character: Character }[]
  characters: Record<Character, { label: string; color: string }>
  events: StoryEvent[]
  paths: {
    id: string
    character: Character
    kind: Kind
    events: string[]
    label: string
    tag?: string
  }[]
  rails: { id: string; from: number; to: number; lane: string; label: string; kind: string }[]
  notes: string[]
  layout: {
    lockSlot?: number
    lockY?: number
    sourceBand?: { y: number; height: number }
    branches: { slot: number; from: string; to: string }[]
    breaks: number[]
    jumps: [string, number][]
  }
}
const LEFT = 245,
  STEP = 210
const x = (slot: number) => LEFT + slot * STEP
const statuses = {
  chapter: 'Chapter material',
  outline: 'Story outline',
  hypothesis: 'Working hypothesis',
  direction: 'Author direction',
  film: 'Film reconstruction',
}
const routeColor = (color: string) => `color-mix(in srgb, ${color} var(--route-weight), white)`
const dash: Record<Kind, string | undefined> = {
  forward: undefined,
  reverse: '9 5',
  uncertain: '3 8',
  causal: '2 5',
}

function Worldline({
  data,
  enabled,
  causal,
  selected,
  onSelect,
  prefix,
}: {
  data: Data
  enabled: Set<Character>
  causal: boolean
  selected: string | null
  onSelect: (id: string) => void
  prefix: string
}) {
  const people = data.characters
  const order = Object.keys(people)
  const characterOf = (lane: string) => data.lanes.find((l) => l.id === lane)!.character
  const lanes = useMemo(() => new Map(data.lanes.map((l) => [l.id, l.y])), [data.lanes])
  const segments = useMemo(() => routeSegments(data.events, data.paths, lanes, x), [data, lanes])
  const visiblePaths = data.paths.filter(
    (p) => enabled.has(p.character) && (causal || p.kind !== 'causal'),
  )
  const drawingOrder = { causal: 0, uncertain: 1, reverse: 2, forward: 2 }
  visiblePaths.sort((a, b) => drawingOrder[a.kind] - drawingOrder[b.kind])
  const y = (e: StoryEvent) => lanes.get(e.lane)!
  const width = x(data.slots.length - 1) + 190
  const height = Math.max(...data.lanes.map((l) => l.y)) + 100
  const { lockSlot, lockY = 405, sourceBand, branches, breaks } = data.layout
  return (
    <svg
      className="worldline"
      width={width}
      height={height}
      viewBox={'0 0 ' + width + ' ' + height}
      role="group"
      aria-label="Chronological worldline map. Select an event for its story source and explanation."
    >
      <defs>
        {order.map((c) => (
          <marker
            key={c}
            id={prefix + '-arrow-' + c}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerUnits="userSpaceOnUse"
            markerWidth="10"
            markerHeight="10"
            orient="auto"
          >
            <path d="M 0 0 L 10 5 L 0 10 Z" fill={routeColor(people[c].color)} />
          </marker>
        ))}
      </defs>
      {sourceBand && (
        <rect
          x={0}
          y={sourceBand.y}
          width={width}
          height={sourceBand.height}
          fill="var(--map-band)"
        />
      )}
      {lockSlot !== undefined && (
        <rect
          x={x(lockSlot)}
          y={lockY}
          width={width - x(lockSlot)}
          height={height - lockY}
          fill="var(--map-lock-band)"
          opacity=".7"
        />
      )}
      {data.slots.map((s, i) => (
        <g key={s.id}>
          <line
            x1={x(s.id)}
            x2={x(s.id)}
            y1={76}
            y2={height - 30}
            stroke="var(--map-grid)"
            strokeDasharray="2 5"
          />
          <text x={x(s.id)} y={36} className="axis-year">
            {i === 0 || data.slots[i - 1].year !== s.year ? s.year : ''}
          </text>
          <text x={x(s.id)} y={61} className="axis-date">
            {s.date}
          </text>
          {breaks.includes(s.id) && (
            <text x={x(s.id) - STEP / 2} y={61} className="axis-break">
              ∕∕
            </text>
          )}
        </g>
      ))}
      <line
        x1={LEFT - 20}
        x2={width - 30}
        y1={76}
        y2={76}
        stroke="var(--map-axis)"
        strokeWidth="1.5"
      />
      <text x={18} y={61} className="lane-label">
        CALENDAR TIME →
      </text>
      {data.lanes.map((l) => (
        <g key={l.id}>
          <line x1={LEFT - 24} x2={width - 35} y1={l.y} y2={l.y} stroke="var(--map-grid)" />
          <text x={18} y={l.y + 5} className="lane-label">
            {l.label}
          </text>
        </g>
      ))}
      {branches.map((branch, i) => {
        const start = lanes.get(branch.from)!,
          end = lanes.get(branch.to)!,
          bx = x(branch.slot)
        return (
          <path
            key={i}
            d={
              'M ' +
              bx +
              ' ' +
              start +
              ' C ' +
              (bx - 65) +
              ' ' +
              start +
              ', ' +
              (bx - 65) +
              ' ' +
              end +
              ', ' +
              bx +
              ' ' +
              end
            }
            stroke="var(--map-muted)"
            strokeWidth="3"
            fill="none"
          />
        )
      })}
      {data.rails.map((r) => (
        <g key={r.id}>
          <line
            x1={x(r.from)}
            x2={x(r.to)}
            y1={lanes.get(r.lane)}
            y2={lanes.get(r.lane)}
            stroke={
              r.kind === 'fixed'
                ? 'var(--map-fixed)'
                : r.kind === 'source' || r.kind === 'uncertain'
                  ? 'var(--map-muted)'
                  : 'var(--map-line)'
            }
            strokeWidth={r.kind === 'fixed' ? 7 : 4}
            strokeDasharray={r.kind === 'uncertain' ? '6 9' : undefined}
          />
          <text x={(x(r.from) + x(r.to)) / 2} y={lanes.get(r.lane)! - 14} className="rail-label">
            {r.label}
          </text>
        </g>
      ))}
      {lockSlot !== undefined && (
        <g>
          <line
            x1={x(lockSlot)}
            x2={x(lockSlot)}
            y1={lockY}
            y2={height - 35}
            stroke="var(--map-muted)"
            strokeWidth="2"
            strokeDasharray="5 6"
          />
          <text x={x(lockSlot) + 12} y={lockY + 25} className="lock-label">
            CAUSALITY LOCK
          </text>
        </g>
      )}
      {visiblePaths.map((p) => {
        const width = p.kind === 'causal' ? 2.8 : p.kind === 'uncertain' ? 3.4 : 5.2
        return (
          <g key={p.id} fill="none" strokeLinecap="round" strokeLinejoin="round">
            <title>{p.label}</title>
            {segments.get(p.id)!.map((segment, i) => (
              <g key={i}>
                <path d={segment.d} stroke="var(--map-background)" strokeWidth={width + 4} />
                <path
                  d={segment.d}
                  stroke={routeColor(people[p.character].color)}
                  strokeWidth={width}
                  strokeDasharray={dash[p.kind]}
                  markerEnd={'url(#' + prefix + '-arrow-' + p.character + ')'}
                />
              </g>
            ))}
          </g>
        )
      })}
      {visiblePaths
        .filter((p) => p.tag)
        .map((p) => {
          const { tag } = segments.get(p.id)![0]
          return (
            <text
              key={p.id}
              className="rail-label route-tag"
              x={tag.x}
              y={tag.y}
              style={{ fill: routeColor(people[p.character].color) }}
            >
              {p.tag}
            </text>
          )
        })}
      {data.events
        .filter((e) => enabled.has(characterOf(e.lane)))
        .map((e) => {
          const color = routeColor(people[characterOf(e.lane)].color)
          return (
            <g
              key={e.id}
              transform={'translate(' + x(e.slot) + ' ' + y(e) + ')'}
              className={'event ' + (selected === e.id ? 'selected' : '')}
              role="button"
              tabIndex={0}
              aria-label={e.label.join(' ') + ', ' + statuses[e.status]}
              onClick={() => onSelect(e.id)}
              onKeyDown={(ev) => {
                if (ev.key === 'Enter' || ev.key === ' ') {
                  ev.preventDefault()
                  onSelect(e.id)
                }
              }}
            >
              <title>{e.detail}</title>
              <circle className="station-target" r={22} fill="none" pointerEvents="all" />
              {selected === e.id && (
                <circle r={17} fill="none" stroke="var(--map-selection)" strokeWidth="2" />
              )}
              {e.status === 'hypothesis' ? (
                <path
                  d="M0 -12 L12 0 0 12 -12 0 Z"
                  fill="var(--map-background)"
                  stroke={color}
                  strokeWidth="3.5"
                />
              ) : (
                <circle r={10.5} fill="var(--map-background)" stroke={color} strokeWidth="3.5" />
              )}
              {['direction', 'chapter', 'film'].includes(e.status) && (
                <circle r={5.5} fill={color} />
              )}
              <text className="event-label" y={e.dy < 0 ? -19 - 16 * (e.label.length - 1) : 31}>
                {e.label.map((line, i) => (
                  <tspan key={i} x={0} dy={i ? 16 : 0}>
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          )
        })}
    </svg>
  )
}

export default function TimelineGraph({ mode }: { mode: 'primer' | 'azkaban' | 'tenet' }) {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [enabled, setEnabled] = useState<Set<Character>>(new Set())
  const [causal, setCausal] = useState(true)
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const controller = new AbortController()
    fetch(import.meta.env.BASE_URL + 'data/' + mode + '.json', { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status)
        return r.json()
      })
      .then((next: Data) => {
        setData(next)
        setEnabled(new Set(Object.keys(next.characters)))
        setSelected(next.events[0]?.id ?? null)
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(String(e))
      })
    return () => controller.abort()
  }, [mode])
  const jump = (slot: number) =>
    scroller.current?.scrollTo({
      left: Math.max(0, x(slot) - 240),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    })
  const toggle = (c: Character) =>
    setEnabled((old) => {
      const next = new Set(old)
      if (next.has(c)) next.delete(c)
      else next.add(c)
      return next
    })
  const active = data?.events.find((e) => e.id === selected)
  const characterOf = (lane: string) => data!.lanes.find((l) => l.id === lane)!.character
  const titles = {
    primer: 'Primer',
    azkaban: 'Harry Potter and the Prisoner of Azkaban',
    tenet: 'Tenet',
  }
  const available = Object.keys(data?.characters ?? {})
  return (
    <section className="atlas">
      <div className="controls">
        <div>
          <h2>{titles[mode]}</h2>
          <p>
            Choose a character to isolate their journey. Select any event for context. Arrows follow
            personal time.
          </p>
        </div>
        <button
          className="options-toggle"
          aria-expanded={optionsOpen}
          aria-controls="timeline-options"
          onClick={() => setOptionsOpen((open) => !open)}
        >
          Filters &amp; navigation {optionsOpen ? '−' : '+'}
        </button>
        <div id="timeline-options" className="options-content" data-expanded={optionsOpen}>
          <div className="filters" aria-label="Character filters">
            {available.map((c) => (
              <button key={c} aria-pressed={enabled.has(c)} onClick={() => toggle(c)}>
                <i style={{ background: routeColor(data!.characters[c].color) }} />
                {data!.characters[c].label}
              </button>
            ))}
            <button onClick={() => setEnabled(new Set(available))}>Show all</button>
          </div>
          <div className="legend">
            <span>━ Forward</span>
            <span>┄ Reverse / time travel</span>
            <span>┈ Uncertain / information</span>
            <span>◉ Film reconstruction</span>
            <span>◇ Hypothesis</span>
            <label>
              <input
                type="checkbox"
                checked={causal}
                onChange={(e) => setCausal(e.target.checked)}
              />{' '}
              Causal cross-links
            </label>
          </div>
          <nav aria-label="Jump along timeline" className="jumps">
            {data?.layout.jumps.map(([label, slot]) => (
              <button key={label} onClick={() => jump(slot)}>
                {label}
              </button>
            ))}
          </nav>
        </div>
      </div>
      {error ? (
        <p role="alert">Unable to load the map: {error}</p>
      ) : !data ? (
        <p role="status">Loading map…</p>
      ) : (
        <>
          {active && (
            <aside className="inspector" aria-live="polite">
              <div>
                <span className="eyebrow">
                  {statuses[active.status]} / {data.slots[active.slot].year}{' '}
                  {data.slots[active.slot].date}
                </span>
                <h3>{active.label.join(' ')}</h3>
              </div>
              <div>
                <p>{active.detail}</p>
                <small>Source: {active.source}</small>
              </div>
              <button
                onClick={() => {
                  setEnabled((old) => new Set([...old, characterOf(active.lane)]))
                  jump(active.slot)
                }}
              >
                Locate →
              </button>
            </aside>
          )}
          <p className="scroll-hint">Scroll horizontally to explore the full chronology →</p>
          <div
            className="graph-scroll"
            ref={scroller}
            tabIndex={0}
            aria-label="Scrollable timeline"
          >
            <Worldline
              prefix={mode}
              data={data}
              enabled={enabled}
              causal={causal}
              selected={selected}
              onSelect={setSelected}
            />
          </div>
          <section className="notes">
            <h2>Reconstruction notes</h2>
            <ol>
              {data.notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ol>
          </section>
        </>
      )}
    </section>
  )
}
