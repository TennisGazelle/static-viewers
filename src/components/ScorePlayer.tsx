import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent } from 'react'
import './ScorePlayer.css'

// start and end are in seconds. Measures that the recording does not contain have no times.
type Measure = { start?: number; end?: number }
// One image per system. A box is [system, x, y, width, height], the last four as fractions of the system.
type Layout = { systems: number[]; measures: [number, number, number, number, number][] }
type LayoutName = 'narrow' | 'wide'
type TimedMeasure = { index: number; start: number; end: number }
type Score = {
  title: string
  credit: string
  copyright: string
  links?: { label: string; url: string }[]
  audio: string
  measures: Measure[]
  layouts: Record<LayoutName, Layout>
}

const ZOOMS = [0.5, 0.75, 1, 1.5, 2, 3]
// Below this stage width the narrow engraving, with fewer measures per system, keeps staves readable.
const WIDE_STAGE = 760
const RATES = [0.5, 0.75, 1, 1.25]
const SEEK_TOLERANCE_SECONDS = 0.01

// The small allowance absorbs rounding when a seek lands on a barline.
function measureAt(timed: TimedMeasure[], time: number) {
  return (
    timed.find(
      (measure) =>
        time + SEEK_TOLERANCE_SECONDS >= measure.start &&
        time + SEEK_TOLERANCE_SECONDS < measure.end,
    )?.index ?? null
  )
}

function clock(seconds: number) {
  const whole = Math.floor(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

export default function ScorePlayer({ slug }: { slug: string }) {
  const base = `${import.meta.env.BASE_URL}scores/${slug}/`
  const audioRef = useRef<HTMLAudioElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const userScroll = useRef(false)
  const shownSystem = useRef(-1)
  const [score, setScore] = useState<Score | null>(null)
  const [error, setError] = useState('')
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [layoutName, setLayoutName] = useState<LayoutName>('wide')
  const [expanded, setExpanded] = useState(false)
  const [rate, setRate] = useState(1)
  const [follow, setFollow] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${base}score.json`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.json() as Promise<Score>
      })
      .then(setScore)
      .catch((reason: Error) => {
        if (reason.name !== 'AbortError')
          setError('The score could not be loaded. Reload the page to try again.')
      })
    return () => controller.abort()
  }, [base])

  // timeupdate fires only a few times a second, which makes the cursor lag.
  useEffect(() => {
    if (!playing) return
    let frame = 0
    const tick = () => {
      if (audioRef.current) setTime(audioRef.current.currentTime)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing])

  const timed = useMemo(
    () =>
      (score?.measures ?? []).flatMap(({ start, end }, index): TimedMeasure[] =>
        start === undefined || end === undefined ? [] : [{ index, start, end }],
      ),
    [score],
  )
  const active = measureAt(timed, time)

  const layout = score?.layouts[layoutName]

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const observer = new ResizeObserver(() =>
      setLayoutName(stage.offsetWidth < WIDE_STAGE ? 'narrow' : 'wide'),
    )
    observer.observe(stage)
    return () => observer.disconnect()
  }, [score])

  const locate = useCallback(
    (index: number | null) => {
      const stage = stageRef.current
      const box = index === null ? undefined : layout?.measures[index]
      const sheet = box && stage?.querySelector<HTMLElement>(`[data-system="${box[0]}"]`)
      if (!stage || !box || !sheet) return null
      const left = sheet.offsetLeft + box[1] * sheet.offsetWidth
      const right = left + box[3] * sheet.offsetWidth
      const top = sheet.offsetTop
      const bottom = top + sheet.offsetHeight
      const { scrollLeft, scrollTop, clientWidth, clientHeight } = stage
      return {
        stage,
        left,
        top,
        system: box[0],
        whole: top >= scrollTop - 1 && bottom <= scrollTop + clientHeight + 1,
        fitsAcross:
          right - left > clientWidth
            ? left < scrollLeft + clientWidth * 0.75 && right > scrollLeft + clientWidth * 0.25
            : left >= scrollLeft - 1 && right <= scrollLeft + clientWidth + 1,
        // A system taller than the stage keeps whatever part the reader scrolled to, if any of it shows.
        fitsDown:
          bottom - top > clientHeight
            ? top < scrollTop + clientHeight * 0.75 && bottom > scrollTop + clientHeight * 0.25
            : top >= scrollTop - 1 && bottom <= scrollTop + clientHeight + 1,
      }
    },
    [layout],
  )

  const revealMeasure = useCallback(
    (index: number | null, behavior: ScrollBehavior) => {
      const place = locate(index)
      if (!place) return
      const { stage, left, top, fitsAcross } = place
      // Arriving at a system shows it from the top; within one, the reader's scroll position is kept.
      const fitsDown = place.whole || (place.fitsDown && place.system === shownSystem.current)
      shownSystem.current = place.system
      if (fitsAcross && fitsDown) return
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      userScroll.current = false
      stage.scrollTo({
        left: fitsAcross ? stage.scrollLeft : left - stage.clientWidth * 0.08,
        top: fitsDown ? stage.scrollTop : top,
        behavior: reduced ? 'auto' : behavior,
      })
    },
    [locate],
  )

  useEffect(() => {
    if (follow) revealMeasure(active, 'smooth')
  }, [active, follow, revealMeasure])

  // Keep the current measure in place when the engraving or its size changes.
  useEffect(() => {
    revealMeasure(measureAt(timed, audioRef.current?.currentTime ?? 0), 'auto')
  }, [zoom, expanded, timed, revealMeasure])

  useEffect(() => {
    if (!expanded) return
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
    }
  }, [expanded])

  // Looking around the system being played keeps following on; leaving it turns following off.
  const onScroll = () => {
    const place = userScroll.current ? locate(active) : null
    if (place && !(place.fitsAcross && place.fitsDown)) setFollow(false)
  }

  const togglePlay = () => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused)
      audio
        .play()
        .catch(() => setError('The audio could not be played. Reload the page to try again.'))
    else audio.pause()
  }

  const seek = (seconds: number) => {
    if (audioRef.current) audioRef.current.currentTime = seconds
    setTime(seconds)
  }

  const seekMeasure = (target?: TimedMeasure) => {
    if (!target) return
    seek(target.start)
    setFollow(true)
  }

  const onSystemClick = (event: MouseEvent<HTMLDivElement>, system: number) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width
    const index = layout?.measures.findIndex(
      (box) => box[0] === system && x >= box[1] && x < box[1] + box[3],
    )
    shownSystem.current = system
    seekMeasure(timed.find((measure) => measure.index === index))
  }

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest('button, input, select')) return
    if (event.key === 'Escape' && expanded) setExpanded(false)
    else if (event.key === ' ') togglePlay()
    else if (event.key === 'ArrowLeft')
      seekMeasure(
        timed.findLast(
          (measure) => measure.start < time - SEEK_TOLERANCE_SECONDS && measure.index !== active,
        ),
      )
    else if (event.key === 'ArrowRight')
      seekMeasure(timed.find((measure) => measure.start > time + SEEK_TOLERANCE_SECONDS))
    else return
    event.preventDefault()
  }

  if (error && !score)
    return (
      <p className="graph-message" role="alert">
        {error}
      </p>
    )
  if (!score || !layout)
    return (
      <p className="graph-message" role="status">
        Loading score…
      </p>
    )

  const current = active === null ? null : layout.measures[active]
  const position =
    active === null ? 'Not in the score' : `Measure ${active + 1} of ${score.measures.length}`
  const zoomIndex = ZOOMS.indexOf(zoom)

  return (
    <section
      className={`score-player${expanded ? ' is-expanded' : ''}`}
      aria-label={`${score.title} score player`}
      onKeyDown={onKeyDown}
    >
      <p className="score-credit">
        {score.credit}
        {score.links?.map((link) => (
          <a key={link.url} href={link.url} target="_blank" rel="noreferrer">
            {link.label} ↗
          </a>
        ))}
      </p>
      <div
        className="score-stage"
        ref={stageRef}
        tabIndex={0}
        role="group"
        aria-label="Score. Space plays or pauses; left and right arrows move by measure."
        onWheel={() => {
          userScroll.current = true
        }}
        onTouchMove={() => {
          userScroll.current = true
        }}
        onScroll={onScroll}
      >
        {layout.systems.map((aspect, system) => (
          <div
            className="score-sheet"
            key={`${layoutName}-${system}`}
            data-system={system}
            style={{ aspectRatio: aspect, width: `${zoom * 100}%` }}
            onClick={(event) => onSystemClick(event, system)}
          >
            <img
              src={`${base}${layoutName}-${system + 1}.svg`}
              alt={`Score system ${system + 1} of ${layout.systems.length}`}
              loading="lazy"
              draggable={false}
            />
            {current?.[0] === system && (
              <span
                className="score-cursor"
                aria-hidden="true"
                style={{
                  left: `${current[1] * 100}%`,
                  top: `${current[2] * 100}%`,
                  width: `${current[3] * 100}%`,
                  height: `${current[4] * 100}%`,
                }}
              />
            )}
          </div>
        ))}
      </div>

      <div className="score-controls">
        <button
          className="score-play"
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Pause' : 'Play'}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {playing ? <path d="M6 4h4v16H6zM14 4h4v16h-4z" /> : <path d="M7 4l13 8-13 8z" />}
          </svg>
        </button>
        <span className="score-time">
          {clock(time)} / {clock(duration)}
        </span>
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={0.1}
          value={Math.min(time, duration || 1)}
          disabled={!duration}
          aria-label="Playback position"
          aria-valuetext={`${clock(time)}, ${position}`}
          onChange={(event) => {
            seek(Number(event.target.value))
            setFollow(true)
          }}
        />
        <span className="score-measure">{position}</span>
        <label className="score-speed">
          Speed
          <select
            value={rate}
            onChange={(event) => {
              const next = Number(event.target.value)
              setRate(next)
              if (audioRef.current) audioRef.current.playbackRate = next
            }}
          >
            {RATES.map((value) => (
              <option key={value} value={value}>
                {value}×
              </option>
            ))}
          </select>
        </label>
        <div className="score-zoom" role="group" aria-label="Zoom">
          <button
            type="button"
            aria-label="Zoom out"
            disabled={zoomIndex === 0}
            onClick={() => setZoom(ZOOMS[zoomIndex - 1])}
          >
            −
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            disabled={zoomIndex === ZOOMS.length - 1}
            onClick={() => setZoom(ZOOMS[zoomIndex + 1])}
          >
            +
          </button>
        </div>
        <button type="button" aria-pressed={follow} onClick={() => setFollow(!follow)}>
          Follow
        </button>
        <button
          className="score-expand"
          type="button"
          aria-label={expanded ? 'Exit full screen' : 'Full screen'}
          aria-pressed={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d={
                expanded
                  ? 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6'
                  : 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6'
              }
            />
          </svg>
        </button>
      </div>
      <p className="score-copyright">{score.copyright}</p>
      {error && (
        <p className="score-error" role="alert">
          {error}
        </p>
      )}

      <audio
        ref={audioRef}
        src={`${base}${score.audio}`}
        preload="metadata"
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onPlay={() => {
          setPlaying(true)
          setError('')
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => setError('The audio could not be loaded. Reload the page to try again.')}
      />
    </section>
  )
}
