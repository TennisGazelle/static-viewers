import { useEffect, useMemo, useRef, useState } from 'react'

import ColorDetails, { type CatalogSource, type NamedColor } from './ColorDetails'
import { DAY_MS, dailyColorIndex, randomColorIndex } from './colorDiscovery'

type Space = 'rgb' | 'hsl' | 'xyz' | 'lab' | 'lch' | 'oklab' | 'oklch'

type Point3 = [number, number, number]

const MAX_VISIBLE_RESULTS = 250
const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))
const clampPoint = (p: number[]): Point3 => p.map((v) => clamp(v)) as Point3

function rgbToHsl([r8, g8, b8]: Point3): Point3 {
  const r = r8 / 255,
    g = g8 / 255,
    b = b8 / 255
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b)
  const light = (max + min) / 2
  const delta = max - min
  if (delta === 0) return [0, 0, light]
  const saturation = delta / (1 - Math.abs(2 * light - 1))
  let hue =
    max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  hue = (hue * 60 + 360) % 360
  return [hue / 360, saturation, light]
}

function srgbToLinear(v: number) {
  const c = v / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function rgbToXyz([r8, g8, b8]: Point3): Point3 {
  const r = srgbToLinear(r8),
    g = srgbToLinear(g8),
    b = srgbToLinear(b8)
  return [
    (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047,
    0.2126729 * r + 0.7151522 * g + 0.072175 * b,
    (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883,
  ]
}
function xyzToLab([x, y, z]: Point3): Point3 {
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116)
  const fx = f(x),
    fy = f(y),
    fz = f(z)
  return [(116 * fy - 16) / 100, (500 * (fx - fy) + 128) / 255, (200 * (fy - fz) + 128) / 255]
}
function labToLch([l, aN, bN]: Point3): Point3 {
  const a = aN * 255 - 128,
    b = bN * 255 - 128
  return [l, Math.hypot(a, b) / 181.02, (((Math.atan2(b, a) * 180) / Math.PI + 360) % 360) / 360]
}
function rgbToOklab([r8, g8, b8]: Point3): Point3 {
  const r = srgbToLinear(r8),
    g = srgbToLinear(g8),
    b = srgbToLinear(b8)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [L, a / 0.8 + 0.5, bb / 0.8 + 0.5]
}

function coordinates(color: NamedColor, space: Space): Point3 {
  if (space === 'rgb') return color.rgb.map((v) => v / 255) as Point3
  if (space === 'hsl') return rgbToHsl(color.rgb)
  const xyz = clampPoint(rgbToXyz(color.rgb))
  if (space === 'xyz') return xyz
  const lab = clampPoint(xyzToLab(xyz))
  if (space === 'lab') return lab
  if (space === 'lch') return clampPoint(labToLch(lab))
  const ok = clampPoint(rgbToOklab(color.rgb))
  if (space === 'oklab') return ok
  return clampPoint(labToLch(ok))
}

function ColorAtlas() {
  const [colors, setColors] = useState<NamedColor[]>([])
  const [loadError, setLoadError] = useState('')
  const [day, setDay] = useState(() => Math.floor(Date.now() / DAY_MS))
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [manualSelection, setSelected] = useState<NamedColor | null>(null)
  const [space, setSpace] = useState<Space>('rgb')
  const [rotation, setRotation] = useState({ x: -0.35, y: 0.65 })
  const [hovered, setHovered] = useState<{ color: NamedColor; x: number; y: number } | null>(null)
  const hitRef = useRef<{ color: NamedColor; x: number; y: number; r: number }[]>([])
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<{
    image: HTMLCanvasElement
    visible: NamedColor[]
    space: Space
    rotation: { x: number; y: number }
    width: number
    height: number
    ratio: number
  } | null>(null)
  const dragRef = useRef<{ x: number; y: number; rx: number; ry: number } | null>(null)

  useEffect(() => {
    let timer: number
    const updateDay = () => {
      const now = Date.now()
      setDay(Math.floor(now / DAY_MS))
      window.clearTimeout(timer)
      timer = window.setTimeout(updateDay, DAY_MS - (now % DAY_MS) + 25)
    }
    updateDay()
    document.addEventListener('visibilitychange', updateDay)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', updateDay)
    }
  }, [])

  useEffect(() => {
    const base = import.meta.env.BASE_URL
    const controller = new AbortController()
    const getJson = async (path: string) => {
      const response = await fetch(path, { signal: controller.signal })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.json()
    }
    getJson(`${base}data/color-names/manifest.json`)
      .then(async (manifest: { sources: CatalogSource[] }) => {
        const shards = await Promise.all(
          manifest.sources.flatMap((catalog) =>
            catalog.files.map(async (file) => {
              const path = file.startsWith('../')
                ? `${base}data/${file.slice(3)}`
                : `${base}data/color-names/${file}`
              const records = (await getJson(path)) as Omit<NamedColor, 'catalog'>[]
              return records.map((record) => ({ ...record, catalog }))
            }),
          ),
        )
        if (!controller.signal.aborted) setColors(shards.flat())
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setLoadError('Unable to load the color catalog. Please refresh to try again.')
      })
    return () => controller.abort()
  }, [])

  const daily = colors[dailyColorIndex(colors.length, day)]
  const selected = manualSelection ?? daily ?? null
  const matchingNames = useMemo(
    () =>
      selected
        ? colors.filter(
            (color) =>
              color.id !== selected.id && color.hex.toLowerCase() === selected.hex.toLowerCase(),
          )
        : [],
    [colors, selected],
  )
  const showColor = (color: NamedColor) => {
    setSelected(color)
    setDetailsOpen(true)
  }
  const showRandom = () => {
    const index = randomColorIndex(
      colors.length,
      colors.findIndex((color) => color.id === selected?.id),
    )
    if (index >= 0) showColor(colors[index])
  }
  const viewOnCanvas = () => {
    setDetailsOpen(false)
    requestAnimationFrame(() => {
      canvasRef.current?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
        block: 'center',
      })
      canvasRef.current?.focus({ preventScroll: true })
    })
  }

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return needle
      ? colors.filter((c) =>
          [c.name, c.hex, c.source].some((v) => v.toLowerCase().includes(needle)),
        )
      : colors
  }, [colors, query])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return
    const ratio = window.devicePixelRatio || 1
    const width = canvas.clientWidth,
      height = canvas.clientHeight
    canvas.width = width * ratio
    canvas.height = height * ratio
    context.scale(ratio, ratio)
    context.clearRect(0, 0, width, height)

    const rotate = ([x0, y0, z0]: Point3): Point3 => {
      let x = x0 - 0.5,
        y = y0 - 0.5,
        z = z0 - 0.5
      const cy = Math.cos(rotation.y),
        sy = Math.sin(rotation.y)
      ;[x, z] = [x * cy - z * sy, x * sy + z * cy]
      const cx = Math.cos(rotation.x),
        sx = Math.sin(rotation.x)
      ;[y, z] = [y * cx - z * sx, y * sx + z * cx]
      return [x, y, z]
    }
    const scale = Math.min(width, height) * 0.68
    const project = (p: Point3) => {
      const [x, y, z] = rotate(p)
      const perspective = 1 / (1.8 - z * 0.55)
      return {
        x: width / 2 + x * scale * perspective,
        y: height / 2 - y * scale * perspective,
        z,
        perspective,
      }
    }

    let scene = sceneRef.current
    if (
      !scene ||
      scene.visible !== visible ||
      scene.space !== space ||
      scene.rotation !== rotation ||
      scene.width !== width ||
      scene.height !== height ||
      scene.ratio !== ratio
    ) {
      const image = document.createElement('canvas')
      image.width = width * ratio
      image.height = height * ratio
      const layer = image.getContext('2d')
      if (!layer) return
      layer.scale(ratio, ratio)
      const corners: Point3[] = [
        [0, 0, 0],
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
        [1, 1, 0],
        [1, 0, 1],
        [0, 1, 1],
        [1, 1, 1],
      ]
      const edges = [
        [0, 1],
        [0, 2],
        [0, 3],
        [1, 4],
        [1, 5],
        [2, 4],
        [2, 6],
        [3, 5],
        [3, 6],
        [4, 7],
        [5, 7],
        [6, 7],
      ]
      layer.strokeStyle = 'rgba(128,128,128,.45)'
      layer.lineWidth = 1
      edges.forEach(([a, b]) => {
        const p = project(corners[a]),
          q = project(corners[b])
        layer.beginPath()
        layer.moveTo(p.x, p.y)
        layer.lineTo(q.x, q.y)
        layer.stroke()
      })
      const points = visible
        .map((color) => ({ color, p: project(coordinates(color, space)) }))
        .sort((a, b) => a.p.z - b.p.z)
      hitRef.current = points.map(({ color, p }) => ({ color, x: p.x, y: p.y, r: 12 }))
      points.forEach(({ color, p }) => {
        layer.beginPath()
        layer.arc(p.x, p.y, 5 * p.perspective * 1.7, 0, Math.PI * 2)
        layer.fillStyle = color.hex
        layer.fill()
        layer.strokeStyle = 'rgba(255,255,255,.85)'
        layer.stroke()
      })
      scene = { image, visible, space, rotation, width, height, ratio }
      sceneRef.current = scene
    }
    // Reuse the unchanged scene when only the selected color changes.
    context.drawImage(scene.image, 0, 0, width, height)
    // Draw the selection last so it remains visible through dense or filtered points.
    if (selected) {
      const point = project(coordinates(selected, space))
      context.beginPath()
      context.arc(point.x, point.y, 12, 0, Math.PI * 2)
      context.strokeStyle = '#000'
      context.lineWidth = 5
      context.stroke()
      context.strokeStyle = '#fff'
      context.lineWidth = 2
      context.stroke()
      context.beginPath()
      context.arc(point.x, point.y, 6, 0, Math.PI * 2)
      context.fillStyle = selected.hex
      context.fill()
      context.font = 'bold 14px system-ui'
      const labelX = Math.max(
        2,
        Math.min(point.x + 17, width - context.measureText(selected.name).width - 3),
      )
      const labelY = Math.max(16, point.y - 12)
      context.lineWidth = 4
      context.strokeStyle = '#000'
      context.strokeText(selected.name, labelX, labelY)
      context.fillStyle = '#fff'
      context.fillText(selected.name, labelX, labelY)
    }
  }, [visible, selected, space, rotation])

  const pointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { x: event.clientX, y: event.clientY, rx: rotation.x, ry: rotation.y }
  }
  const pointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const start = dragRef.current
    if (!start) {
      const rect = event.currentTarget.getBoundingClientRect(),
        x = event.clientX - rect.left,
        y = event.clientY - rect.top
      const hit = [...hitRef.current].reverse().find((p) => Math.hypot(p.x - x, p.y - y) <= p.r)
      setHovered(hit ? { color: hit.color, x, y } : null)
      return
    }
    setHovered(null)
    setRotation({
      x: start.rx + (event.clientY - start.y) * 0.008,
      y: start.ry + (event.clientX - start.x) * 0.008,
    })
  }

  return (
    <section className="color-atlas">
      <section className="color-discovery" aria-labelledby="daily-color-heading">
        <div className="color-discovery-copy">
          <h2 id="daily-color-heading">Color name of the day</h2>
          <p>One catalog entry each day · changes at midnight UTC</p>
        </div>
        {loadError ? (
          <p role="alert">{loadError}</p>
        ) : daily ? (
          <button type="button" className="daily-color" onClick={() => showColor(daily)}>
            <span className="daily-color-swatch" style={{ background: daily.hex }} />
            <span>
              <strong>{daily.name}</strong>
              <small>
                {daily.catalog.label} · {daily.hex}
              </small>
            </span>
            <span aria-hidden="true">→</span>
          </button>
        ) : (
          <p role="status">Loading colors…</p>
        )}
        <button
          type="button"
          className="random-color-button"
          onClick={showRandom}
          disabled={!colors.length}
        >
          Random color
        </button>
      </section>
      <div className="color-atlas-toolbar">
        <div className="color-atlas-tabs" aria-label="Color-space view">
          {(['rgb', 'hsl', 'xyz', 'lab', 'lch', 'oklab', 'oklch'] as Space[]).map((mode) => (
            <button
              key={mode}
              className={space === mode ? 'active' : ''}
              onClick={() => setSpace(mode)}
            >
              {mode === 'rgb' ? 'RGB' : mode.toUpperCase()}
            </button>
          ))}
        </div>
        <input
          aria-label="Search named colors"
          placeholder="Search name, hex, or source…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="color-atlas-layout">
        <div className="color-atlas-stage">
          <canvas
            ref={canvasRef}
            tabIndex={0}
            aria-label={
              'Interactive three-dimensional ' +
              space.toUpperCase() +
              ' color space. Drag to rotate.' +
              (selected ? ` ${selected.name} is highlighted.` : '')
            }
            onPointerDown={pointerDown}
            onPointerMove={pointerMove}
            onPointerUp={() => (dragRef.current = null)}
            onPointerCancel={() => (dragRef.current = null)}
          />
          {hovered && (
            <div className="color-tooltip" style={{ left: hovered.x + 18, top: hovered.y + 18 }}>
              <span className="color-tooltip-swatch" style={{ background: hovered.color.hex }} />
              <strong>{hovered.color.name}</strong>
              <code>{hovered.color.hex}</code>
              <span>
                {space.toUpperCase()}{' '}
                {coordinates(hovered.color, space)
                  .map((v) => v.toFixed(3))
                  .join(' · ')}
              </span>
              <small>{hovered.color.source}</small>
            </div>
          )}
          <p className="color-atlas-hint">Drag to rotate · hover a point to inspect</p>
        </div>
        <aside className="color-atlas-sidebar">
          <p className="eyebrow">{visible.length} named points</p>
          <div className="color-name-list">
            {visible.slice(0, MAX_VISIBLE_RESULTS).map((color) => (
              <button key={color.id} onClick={() => setSelected(color)}>
                <span className="color-swatch" style={{ background: color.hex }} />
                <span>
                  <strong>{color.name}</strong>
                  <small>
                    {color.hex} · {color.source}
                  </small>
                </span>
              </button>
            ))}
          </div>
          {visible.length > MAX_VISIBLE_RESULTS && (
            <small className="color-list-limit">
              Showing the first {MAX_VISIBLE_RESULTS} matches. Search to narrow the atlas.
            </small>
          )}
          {selected && (
            <div className="color-inspector">
              <div className="color-inspector-chip" style={{ background: selected.hex }} />
              <h2>{selected.name}</h2>
              <code>{selected.hex}</code>
              <p>RGB {selected.rgb.join(' · ')}</p>
              <p>
                {space.toUpperCase()}{' '}
                {coordinates(selected, space)
                  .map((v) => v.toFixed(3))
                  .join(' · ')}
              </p>
              <small>
                Catalog: {selected.catalog.label} · {selected.originalSpace}
              </small>
              {query.trim() && !visible.some((color) => color.id === selected.id) && (
                <p>Selected color is highlighted outside the current search.</p>
              )}
              <button
                type="button"
                className="color-inspector-details"
                onClick={() => setDetailsOpen(true)}
              >
                View details
              </button>
            </div>
          )}
        </aside>
      </div>
      {detailsOpen && selected && (
        <ColorDetails
          color={selected}
          matchingNames={matchingNames}
          hsl={rgbToHsl(selected.rgb)}
          space={space}
          projected={coordinates(selected, space)}
          onClose={() => setDetailsOpen(false)}
          onRandom={showRandom}
          onView={viewOnCanvas}
        />
      )}
    </section>
  )
}
export default ColorAtlas
