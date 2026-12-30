import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import './SpinIce.css'

import {
  TRACK,
  charge,
  clockStep,
  evolve,
  flipSpin,
  isGliderPattern,
  loadPattern,
  loopFrames,
  metropolisSweep,
  type Cell,
  type Model,
  type V,
  type Pattern,
} from './spinIceModel'
import {
  compileRule,
  DEFAULT_RULE,
  DEFAULT_ACTIONS,
  ruleFromActions,
  type Action,
  type Actions,
  type Case,
} from './spinIceRule'

type Motion = 'clock' | 'random' | 'custom'
const OBJECT_URL_LIFETIME_MS = 1000

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), OBJECT_URL_LIFETIME_MS)
}

const homeView = (size: number) =>
  size === TRACK
    ? { rx: -0.3, ry: 0.2, zoom: 1, panX: 0, panY: 0, depth: 60 }
    : { rx: -0.45, ry: 0.65, zoom: 1.9, panX: 0, panY: 0, depth: 24 }
const SEED_NOTES: Partial<Record<Pattern, string>> = {
  'glider-left':
    'Four flipped magnets with a north charge at one end and a south charge at the other. The front charge lays the string down; the back charge erases it.',
  'glider-right': 'The mirror-direction shape. Same rule, same clock, opposite way.',
  'glider-long': 'Twelve magnets. The charges sit further apart but it moves at the same speed.',
  'gliders-pass':
    'Two gliders meet on neighbouring paths, tangle for a moment, and leave unharmed.',
  'gliders-crash': 'Shift one of them slightly and they wipe each other out completely.',
  walker:
    'A slower, more complex glider. It keeps changing shape and only repeats after 52 frames, three cells further right. It needs striped ice: every other layer of magnets points a different way.',
  'walker-pass':
    'The simple glider also runs on striped ice, about four times faster. Here it goes straight through the walker, and both carry on.',
  'walker-wreck':
    'Same two, slightly shifted. One pair of charges is destroyed. The other is pulled apart, trailing a long string.',
}

function SpinIce() {
  const [size, setSize] = useState(TRACK)
  const [model, setModel] = useState(() => loadPattern(TRACK, 'glider-left'))
  const [seedModel, setSeedModel] = useState(model)
  const [motion, setMotion] = useState<Motion>('clock')
  const [temperature, setTemperature] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [renderError, setRenderError] = useState<string | null>(null)
  const [pattern, setPattern] = useState<Pattern>('glider-left')
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [ruleText, setRuleText] = useState(DEFAULT_RULE)
  const [actions, setActions] = useState<Actions>(DEFAULT_ACTIONS)
  const [customRule, setCustomRule] = useState(false)
  const setCase = (key: Case, action: Action) => {
    const next = { ...actions, [key]: action }
    setActions(next)
    setPlaying(false)
    setCustomRule(false)
    setRuleText(ruleFromActions(next))
  }
  const compiled = useMemo(() => {
    try {
      return { rule: compileRule(ruleText), error: '' }
    } catch (e) {
      return { rule: null, error: e instanceof Error ? e.message : 'Invalid rule' }
    }
  }, [ruleText])
  const [steps, setSteps] = useState(0)
  const canvas = useRef<HTMLCanvasElement>(null)
  const hits = useRef<{ x: number; y: number; id: number; depth: number }[]>([])
  const [view, setView] = useState(() => homeView(TRACK))
  const drag = useRef<{ x: number; y: number; rx: number; ry: number; moved: boolean } | null>(null)
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ distance: number; zoom: number } | null>(null)
  const clampZoom = (zoom: number) => Math.max(0.05, Math.min(5, zoom))
  const zoomBy = (factor: number) => setView((v) => ({ ...v, zoom: clampZoom(v.zoom * factor) }))
  const pinchDistance = () => {
    const points = [...fingers.current.values()]
    return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y)
  }
  const pointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    if (e.pointerType === 'touch') {
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (fingers.current.size === 2) {
        pinch.current = { distance: Math.max(1, pinchDistance()), zoom: view.zoom }
        drag.current = null
        return
      }
      if (fingers.current.size > 1) return
    }
    drag.current = { x: e.clientX, y: e.clientY, rx: view.rx, ry: view.ry, moved: false }
  }
  const pointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch' && fingers.current.has(e.pointerId)) {
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pinch.current && fingers.current.size === 2) {
        const zoom = clampZoom((pinch.current.zoom * pinchDistance()) / pinch.current.distance)
        setView((v) => ({ ...v, zoom }))
        return
      }
    }
    const start = drag.current
    if (!start) return
    const dx = e.clientX - start.x,
      dy = e.clientY - start.y
    if (Math.hypot(dx, dy) > 4) start.moved = true
    setView((v) => ({ ...v, rx: start.rx + dy * 0.01, ry: start.ry + dx * 0.01 }))
  }
  const pointerEnd = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.type === 'pointerup' && drag.current && !drag.current.moved && !pinch.current) {
      const r = e.currentTarget.getBoundingClientRect()
      const matches = hits.current
        .filter((h) => Math.hypot(h.x - (e.clientX - r.left), h.y - (e.clientY - r.top)) < 16)
        .sort((a, b) => b.depth - a.depth)
      if (matches.length) setSelected(matches[0].id)
    }
    drag.current = null
    if (e.pointerType === 'touch') {
      fingers.current.delete(e.pointerId)
      if (fingers.current.size < 2) pinch.current = null
    }
  }

  const exportPng = () => {
    const element = canvas.current
    if (!element) return
    element.toBlob((blob) => {
      if (!blob) return
      downloadBlob(blob, 'spin-ice-lattice.png')
    }, 'image/png')
  }
  const exportDiagnostic = () => {
    const blob = new Blob(
      [
        `Spin ice viewer diagnostic\nRenderer: 2D canvas\nError: ${renderError ?? 'No renderer error detected'}\n`,
      ],
      { type: 'text/plain' },
    )
    downloadBlob(blob, 'spin-ice-diagnostic.txt')
  }
  const applySeed = (next: Pattern, nextSize = size) => {
    if (isGliderPattern(next)) {
      nextSize = TRACK
      setMotion('clock')
    }
    if (nextSize !== size) {
      setSize(nextSize)
      setView(homeView(nextSize))
    }
    const initial = loadPattern(nextSize, next)
    setPattern(next)
    setPlaying(false)
    setSteps(0)
    setSelected(null)
    setModel(initial)
    setSeedModel(initial)
  }
  const resetSeed = () => {
    setPlaying(false)
    setSteps(0)
    setSelected(null)
    setModel(seedModel)
  }
  const flip = (id: number) => setModel((m) => flipSpin(m, id))
  const ready = motion !== 'custom' || compiled.rule !== null
  const advance = useCallback(
    (m: Model, frame: number) =>
      motion === 'clock'
        ? clockStep(m, frame)
        : motion === 'random'
          ? metropolisSweep(m, temperature)
          : compiled.rule
            ? evolve(m, compiled.rule, Math.random())
            : m,
    [motion, temperature, compiled.rule],
  )
  const step = () => {
    setModel((m) => advance(m, steps))
    setSteps((n) => n + 1)
  }
  useEffect(() => {
    if (!playing || !ready) return
    // Restart a glider seed once it has crossed the track.
    if (motion === 'clock' && isGliderPattern(pattern) && steps >= loopFrames(pattern)) {
      const rest = window.setTimeout(() => {
        setModel(seedModel)
        setSteps(0)
      }, 600)
      return () => window.clearTimeout(rest)
    }
    const timer = window.setTimeout(() => {
      setModel(advance(model, steps))
      setSteps(steps + 1)
    }, 150 / speed)
    return () => window.clearTimeout(timer)
  }, [playing, ready, advance, speed, model, steps, motion, pattern, seedModel])
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const context = el.getContext('2d')
    if (!context) {
      setRenderError(
        'This browser could not start the 2D canvas renderer. Try another browser or update your graphics settings.',
      )
      return
    }
    setRenderError(null)
    const cellCharge = (c: Cell) =>
      c.spins.reduce((s, i) => s + model.spins[i].sign * (c.a ? 1 : -1), 0) / 2
    const draw = () => {
      const r = el.getBoundingClientRect(),
        dpr = window.devicePixelRatio || 1
      el.width = r.width * dpr
      el.height = r.height * dpr
      const ctx = context
      ctx.scale(dpr, dpr)
      ctx.fillStyle = '#080e1b'
      ctx.fillRect(0, 0, r.width, r.height)
      const track = size === TRACK,
        scale =
          (track
            ? Math.min(r.width / 56, r.height / 16) * 2
            : Math.min(r.width, r.height) / (size * 9 + 4)) * view.zoom
      const project = (p: V) => {
        const cy = Math.cos(view.ry),
          sy = Math.sin(view.ry),
          cx = Math.cos(view.rx),
          sx = Math.sin(view.rx)
        const x = p[0] * cy + p[2] * sy,
          z = -p[0] * sy + p[2] * cy,
          y = p[1] * cx - z * sx
        const depth = p[1] * sx + z * cx,
          perspective = 30 / Math.max(5, view.depth - depth)
        return {
          x: r.width / 2 + view.panX + x * scale * perspective,
          y: r.height / 2 + view.panY - y * scale * perspective,
          z: depth,
        }
      }
      const sorted = model.cells
        .map((c, i) => ({ c, i, p: project(c.p) }))
        .sort((a, b) => a.p.z - b.p.z)
      for (const { c, i } of sorted) {
        const vertices = c.spins.map((spin) => project(model.spins[spin].p))
        const q = cellCharge(c),
          active = selected !== null && model.spins[selected].cells.includes(i)
        const rgb = q > 0 ? '255,182,51' : q < 0 ? '40,229,240' : '135,197,220'
        // Translucent triangular faces reveal the corner-sharing tetrahedral structure.
        for (const face of [
          [0, 1, 2],
          [0, 1, 3],
          [0, 2, 3],
          [1, 2, 3],
        ]) {
          ctx.beginPath()
          ctx.moveTo(vertices[face[0]].x, vertices[face[0]].y)
          for (const index of face.slice(1)) ctx.lineTo(vertices[index].x, vertices[index].y)
          ctx.closePath()
          ctx.fillStyle = `rgba(${rgb},${q ? 0.09 : active ? 0.075 : 0.018})`
          ctx.fill()
        }
        ctx.strokeStyle = `rgba(${rgb},${q ? 0.8 : active ? 0.7 : track ? 0.13 : 0.28})`
        ctx.lineWidth = q ? 1.2 : 0.7
        for (let a = 0; a < 4; a++)
          for (let b = a + 1; b < 4; b++) {
            ctx.beginPath()
            ctx.moveTo(vertices[a].x, vertices[a].y)
            ctx.lineTo(vertices[b].x, vertices[b].y)
            ctx.stroke()
          }
      }
      hits.current = []
      const visibleSpins = model.spins
        .map((s, id) => ({ s, id, p: project(s.p) }))
        .sort((a, b) => a.p.z - b.p.z)
      for (const { s, id, p } of visibleSpins) {
        // On the track, show the flipped string and let the unchanged magnets recede.
        const changed = track && s.sign !== s.initial
        ctx.globalAlpha = track && !changed && id !== selected ? 0.3 : 1
        // Half a unit along the axis reaches the tetrahedron centres, so flipped magnets join into one string.
        const reach = s.sign * (changed ? 0.5 : 0.105),
          end = (k: number) =>
            project([s.p[0] + s.axis[0] * k, s.p[1] + s.axis[1] * k, s.p[2] + s.axis[2] * k])
        const a = end(-reach),
          b = end(reach)
        const angle = Math.atan2(b.y - a.y, b.x - a.x),
          head =
            id === selected
              ? 7
              : changed
                ? Math.min(7, scale * 0.18)
                : track
                  ? Math.min(3, scale * 0.07)
                  : 5
        ctx.lineWidth = changed
          ? Math.max(2.5, Math.min(4, scale * 0.1))
          : id === selected
            ? 3.5
            : 2
        ctx.strokeStyle = changed ? '#ff5fb0' : '#49dce8'
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.stroke()
        ctx.fillStyle = '#ffcf54'
        ctx.beginPath()
        ctx.moveTo(b.x + Math.cos(angle) * head * 0.5, b.y + Math.sin(angle) * head * 0.5)
        ctx.lineTo(
          b.x - Math.cos(angle) * head - Math.sin(angle) * head * 0.6,
          b.y - Math.sin(angle) * head + Math.cos(angle) * head * 0.6,
        )
        ctx.lineTo(
          b.x - Math.cos(angle) * head + Math.sin(angle) * head * 0.6,
          b.y - Math.sin(angle) * head - Math.cos(angle) * head * 0.6,
        )
        ctx.closePath()
        ctx.fill()
        hits.current.push({ x: p.x, y: p.y, id, depth: p.z })
      }
      ctx.globalAlpha = 1
      // The halo is drawn above the lattice so a charge remains legible in a dense view.
      for (const { c, p } of sorted) {
        const q = cellCharge(c)
        if (!q) continue
        const rgb = q > 0 ? '255,181,39' : '36,235,246',
          radius = track
            ? Math.max(11, Math.min(40, scale * 0.55))
            : Math.max(20, Math.min(65, scale * 0.65))
        const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius)
        halo.addColorStop(0, 'rgba(255,255,255,1)')
        halo.addColorStop(0.08, `rgba(${rgb},1)`)
        halo.addColorStop(0.25, `rgba(${rgb},.65)`)
        halo.addColorStop(1, `rgba(${rgb},0)`)
        ctx.fillStyle = halo
        ctx.beginPath()
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#fff'
        ctx.font = 'bold 12px sans-serif'
        ctx.fillText(q > 0 ? 'N' : 'S', p.x + radius * 0.35, p.y - radius * 0.25)
      }
    }
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(el)
    return () => observer.disconnect()
  }, [model, view, selected, size])
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLElement &&
        (/^(INPUT|SELECT|BUTTON|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable)
      )
        return
      const k = e.key.toLowerCase()
      if (
        !['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(
          k,
        )
      )
        return
      e.preventDefault()
      setView((v) => ({
        ...v,
        panX:
          v.panX +
          (['a', 'arrowleft'].includes(k) ? -20 : ['d', 'arrowright'].includes(k) ? 20 : 0),
        panY:
          v.panY + (['w', 'arrowup'].includes(k) ? -20 : ['s', 'arrowdown'].includes(k) ? 20 : 0),
        depth: Math.max(14, Math.min(300, v.depth + (k === 'q' ? -2 : k === 'e' ? 2 : 0))),
      }))
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [])
  const selectedSpin = selected === null ? null : model.spins[selected]
  return (
    <div className="spin-ice">
      <header>
        <h1>Spin Ice Simulator</h1>
        <p>Flip a shared magnetic moment and watch the neighbouring tetrahedra respond.</p>
      </header>
      <div className="spin-toolbar" role="group" aria-label="Simulation and zoom controls">
        <button disabled={!ready} onClick={() => setPlaying((p) => !p)}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <button onClick={step} disabled={playing || !ready}>
          Step
        </button>
        <button onClick={() => zoomBy(1 / 1.4)} aria-label="Zoom out">
          −
        </button>
        <button onClick={() => zoomBy(1.4)} aria-label="Zoom in">
          +
        </button>
        <label>
          Speed{' '}
          <select
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            aria-label="Playback speed"
          >
            {[1, 2, 3, 4, 8, 10].map((rate) => (
              <option key={rate} value={rate}>
                {rate}×
              </option>
            ))}
          </select>
        </label>
        <label>
          Starting configuration{' '}
          <select value={pattern} onChange={(e) => applySeed(e.target.value as Pattern)}>
            <optgroup label="Gliders">
              <option value="glider-left">Glider, moving left</option>
              <option value="glider-right">Glider, moving right</option>
              <option value="glider-long">Long glider</option>
              <option value="gliders-pass">Two gliders passing</option>
              <option value="gliders-crash">Two gliders annihilating</option>
            </optgroup>
            <optgroup label="Walker (striped ice)">
              <option value="walker">Walker</option>
              <option value="walker-pass">Walker meets a fast glider</option>
              <option value="walker-wreck">Walker gets wrecked</option>
            </optgroup>
            <optgroup label="Ice states">
              <option value="balanced">Balanced ice</option>
              <option value="pair">Neighbouring pair</option>
              <option value="separated">Separated pair</option>
              <option value="two-pairs">Two pairs</option>
              <option value="random">Random spins</option>
            </optgroup>
          </select>
        </label>
        <button onClick={resetSeed}>Reset seed</button>
        <span>Frame: {steps}</span>
      </div>
      <div className="spin-layout">
        <div className="spin-stage">
          {renderError && (
            <div className="spin-error" role="alert">
              <h2>Unable to draw the lattice</h2>
              <p>{renderError}</p>
              <button onClick={exportDiagnostic}>Download diagnostic</button>
            </div>
          )}
          <canvas
            ref={canvas}
            aria-label="Interactive spin ice lattice"
            onPointerDown={pointerDown}
            onPointerMove={pointerMove}
            onPointerUp={pointerEnd}
            onPointerCancel={pointerEnd}
            onWheel={(e) => zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1)}
          />
        </div>
        {SEED_NOTES[pattern] && <p>{SEED_NOTES[pattern]}</p>}
        <aside className="spin-details">
          <section className="spin-panel">
            <h2>Explore the lattice</h2>
            <p>
              Drag to orbit; pinch or use + and − to zoom. W/A/S/D or arrow keys pan; Q/E move
              forward/back; the mouse wheel zooms.
            </p>
            <label>
              Crystal size{' '}
              <select value={size} onChange={(e) => applySeed('balanced', Number(e.target.value))}>
                <option value={TRACK}>Glider track</option>
                <option value="1">Small</option>
                <option value="2">Large</option>
                <option value="3">XL</option>
                <option value="4">XXL</option>
              </select>
            </label>
          </section>
          <section className="spin-patterns spin-panel">
            <h2>Motion rule</h2>
            <label>
              How magnets flip{' '}
              <select
                value={motion}
                onChange={(e) => {
                  setPlaying(false)
                  setMotion(e.target.value as Motion)
                }}
              >
                <option value="clock">Spin ice, ordered clock</option>
                <option value="random">Spin ice, random (realistic)</option>
                <option value="custom">Custom rule</option>
              </select>
            </label>
            {motion !== 'custom' && (
              <>
                <p>
                  Real spin-ice energy: creating a pair of charges costs 4 units, moving a charge
                  costs 0, and annihilating a pair gives 4 back. A magnet flips when that costs
                  nothing.
                </p>
                {motion === 'clock' ? (
                  <p>
                    <strong>Ordered clock:</strong> each frame offers the flip to one of the four
                    sublattices in turn. This is what makes gliders possible. Switch to random and
                    watch one fall apart.
                  </p>
                ) : (
                  <>
                    <p>
                      <strong>Random:</strong> magnets are tried one at a time in random order, the
                      usual way to simulate the real material. Charges wander instead of gliding.
                    </p>
                    <label>
                      Temperature: {temperature.toFixed(1)} (0 = no new charges){' '}
                      <input
                        type="range"
                        min="0"
                        max="3"
                        step="0.1"
                        value={temperature}
                        onChange={(e) => setTemperature(Number(e.target.value))}
                      />
                    </label>
                  </>
                )}
              </>
            )}
            <button onClick={() => applySeed('random')}>Randomize spins</button>
            {motion === 'custom' && (
              <div className="case-builder">
                <h3>When this magnet connects…</h3>
                <p>Choose what happens if the flip produces the selected result.</p>
                {customRule && (
                  <p>
                    Custom text is active. Changing a dropdown replaces it with the choices below.
                  </p>
                )}
                <label>
                  Neutral + neutral{' '}
                  <select
                    value={actions.empty}
                    onChange={(e) => setCase('empty', e.target.value as Action)}
                  >
                    <option value="keep">Do nothing</option>
                    <option value="flip">Flip (may create stronger charges)</option>
                  </select>
                </label>
                <label>
                  One charge + neutral{' '}
                  <select
                    value={actions.single}
                    onChange={(e) => setCase('single', e.target.value as Action)}
                  >
                    <option value="move">Move charge if possible</option>
                    <option value="keep">Do nothing</option>
                    <option value="flip">Flip (may create stronger charges)</option>
                  </select>
                </label>
                <label>
                  North + south{' '}
                  <select
                    value={actions.opposite}
                    onChange={(e) => setCase('opposite', e.target.value as Action)}
                  >
                    <option value="annihilate">Annihilate if possible</option>
                    <option value="keep">Do nothing</option>
                    <option value="flip">Flip (may create stronger charges)</option>
                  </select>
                </label>
                <label>
                  North + north, or south + south{' '}
                  <select
                    value={actions.same}
                    onChange={(e) => setCase('same', e.target.value as Action)}
                  >
                    <option value="keep">Do nothing</option>
                    <option value="flip">Flip (may create stronger charges)</option>
                  </select>
                </label>
              </div>
            )}
          </section>
          {motion === 'custom' && (
            <section className="spin-panel spin-rule">
              <h2>Rule editor</h2>
              <label>
                Flip rule{' '}
                <textarea
                  rows={4}
                  value={ruleText}
                  onChange={(e) => {
                    setPlaying(false)
                    setCustomRule(true)
                    setRuleText(e.target.value)
                  }}
                  spellCheck={false}
                />
              </label>
              <p>
                The text and dropdowns apply immediately. Each step checks all shared magnets
                against the same frame; boundary magnets stay fixed during play.
              </p>
              <p>
                <code>empty</code>, <code>single</code>, <code>opposite</code>, <code>same</code>{' '}
                describe the adjacent charges. <code>moves_charge</code> and{' '}
                <code>annihilates</code> check the result of a flip.
              </p>
              <p>
                <code>on</code> / <code>off</code> count neighboring magnets; <code>north</code> /{' '}
                <code>south</code> count adjacent charged tetrahedra. <code>self</code> describes
                the magnet's orientation relative to its local axis: <code>self == true</code> or{' '}
                <code>self == north</code> means 1; <code>self == false</code> or{' '}
                <code>self == south</code> means 0. These do not mean the magnet is a monopole.
              </p>
              <p>Use ==, !=, &lt;, &gt;, &lt;=, &gt;=, and, or, not, and parentheses.</p>
              {compiled.error && <p role="alert">Rule error: {compiled.error}</p>}
              <p>
                Each frame evaluates the entire lattice from the same starting state. If eligible
                flips share a tetrahedron, annihilations take priority and only one of those
                conflicting flips is applied. Other eligible flips happen together; ties vary
                between frames. Boundary magnets stay fixed during play. This is an exploratory
                cellular automaton, not a physical spin-ice simulation.
              </p>
            </section>
          )}
          <section className="spin-panel">
            <h2>Inspect a magnet</h2>
            <p>
              North-like: {model.cells.filter((_, i) => charge(model, i) > 0).length} · South-like:{' '}
              {model.cells.filter((_, i) => charge(model, i) < 0).length}
            </p>
            <label>
              Choose a magnet{' '}
              <select
                value={selected ?? ''}
                onChange={(e) => setSelected(e.target.value === '' ? null : Number(e.target.value))}
              >
                <option value="">Select a magnet</option>
                {model.spins.map((s, i) => (
                  <option key={i} value={i}>
                    Magnet {i + 1}
                    {s.cells.length === 1 ? ' (boundary)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <button
              disabled={selected === null}
              onClick={() => selected !== null && flip(selected)}
            >
              Flip selected magnet
            </button>
            <button onClick={() => setView(homeView(size))}>Reset view</button>
            <button onClick={exportPng} disabled={renderError !== null}>
              Download view as PNG
            </button>
            {selectedSpin && (
              <div aria-live="polite">
                <h3>Magnet {selected! + 1}</h3>
                <p>Gold end: north · cyan end: south</p>
                {selectedSpin.cells.map((i) => {
                  const c = model.cells[i],
                    q =
                      c.spins.reduce(
                        (total, j) => total + model.spins[j].sign * (c.a ? 1 : -1),
                        0,
                      ) / 2,
                    out = 2 + q
                  return (
                    <p key={i}>
                      Tetrahedron {i + 1}: {4 - out} in / {out} out —{' '}
                      {q === 0 ? 'balanced' : q > 0 ? 'north-like' : 'south-like'}
                    </p>
                  )
                })}
                {selectedSpin.cells.length === 1 && (
                  <p>At the edge, the other tetrahedron lies outside the visible crystal.</p>
                )}
              </div>
            )}
          </section>
          <p className="spin-note">
            Counts cover the whole modeled cluster; some charges can lie outside the camera view.
            Manual flips on boundary magnets can change the cluster’s net charge. Glowing points
            represent emergent magnetic charges inside the material, not isolated fundamental
            monopoles. This is an illustrative spin-ice model.
          </p>
        </aside>
      </div>
    </div>
  )
}
export default SpinIce
