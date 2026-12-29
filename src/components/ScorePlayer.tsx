import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent } from 'react'
import './ScorePlayer.css'

// Positions and sizes are fractions of the page; start and end are in seconds.
// Measures that the recording does not contain have no times.
type Measure = { page: number; x: number; y: number; width: number; height: number; start?: number; end?: number }
type TimedMeasure = { index: number; start: number; end: number }
type Score = {
  title: string
  credit: string
  copyright: string
  links?: { label: string; url: string }[]
  audio: string
  pageCount: number
  pageAspect: number
  measures: Measure[]
}

const ZOOMS = [1, 1.5, 2, 3, 4]
const RATES = [0.5, 0.75, 1, 1.25]

// The small allowance absorbs rounding when a seek lands on a barline.
function measureAt(timed: TimedMeasure[], time: number) {
  return timed.find(measure => time + 0.01 >= measure.start && time + 0.01 < measure.end)?.index ?? null
}

function clock(seconds: number) {
  const whole = Math.floor(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

export default function ScorePlayer({ slug }: { slug: string }) {
  const base = `${import.meta.env.BASE_URL}scores/${slug}/`
  const audioRef = useRef<HTMLAudioElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [score, setScore] = useState<Score | null>(null)
  const [error, setError] = useState('')
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [zoom, setZoom] = useState(ZOOMS[0])
  const [rate, setRate] = useState(1)
  const [follow, setFollow] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${base}score.json`, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.json() as Promise<Score>
      })
      .then(setScore)
      .catch((reason: Error) => {
        if (reason.name !== 'AbortError') setError('The score could not be loaded. Reload the page to try again.')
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

  const timed = useMemo(() => (score?.measures ?? []).flatMap(({ start, end }, index): TimedMeasure[] =>
    start === undefined || end === undefined ? [] : [{ index, start, end }]), [score])
  const active = measureAt(timed, time)

  const revealMeasure = useCallback((index: number | null, behavior: ScrollBehavior) => {
    const stage = stageRef.current
    const measure = index === null ? undefined : score?.measures[index]
    const page = measure && stage?.querySelector<HTMLElement>(`[data-page="${measure.page}"]`)
    if (!stage || !measure || !page) return
    const left = page.offsetLeft + measure.x * page.offsetWidth
    const right = left + measure.width * page.offsetWidth
    const margin = stage.clientWidth * 0.08
    const top = page.offsetTop + measure.y * page.offsetHeight
    const height = measure.height * page.offsetHeight
    const fitsAcross = left >= stage.scrollLeft + margin && right <= stage.scrollLeft + stage.clientWidth - margin
    // A system taller than the stage keeps whatever part the reader scrolled to, if any of it shows.
    const fitsDown = height > stage.clientHeight
      ? top < stage.scrollTop + stage.clientHeight * 0.75 && top + height > stage.scrollTop + stage.clientHeight * 0.25
      : top >= stage.scrollTop && top + height <= stage.scrollTop + stage.clientHeight
    if (fitsAcross && fitsDown) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    stage.scrollTo({ left: fitsAcross ? stage.scrollLeft : left - margin, top: fitsDown ? stage.scrollTop : top - 16, behavior: reduced ? 'auto' : behavior })
  }, [score])

  useEffect(() => {
    if (follow) revealMeasure(active, 'smooth')
  }, [active, follow, revealMeasure])

  // Keep the current measure in place when the page size changes.
  useEffect(() => {
    revealMeasure(measureAt(timed, audioRef.current?.currentTime ?? 0), 'auto')
  }, [zoom, timed, revealMeasure])

  const togglePlay = () => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) audio.play().catch(() => setError('The audio could not be played. Reload the page to try again.'))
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

  const onPageClick = (event: MouseEvent<HTMLDivElement>, page: number) => {
    const box = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width
    const y = (event.clientY - box.top) / box.height
    // A page can hold several systems, so take the vertically nearest measure in this column.
    const distance = (m: Measure) => Math.max(m.y - y, y - m.y - m.height, 0)
    const column = (score?.measures ?? []).filter(m => m.page === page && x >= m.x && x < m.x + m.width)
    const hit = column.sort((a, b) => distance(a) - distance(b))[0]
    const index = hit ? score?.measures.indexOf(hit) : -1
    seekMeasure(timed.find(measure => measure.index === index))
  }

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if ((event.target as HTMLElement).closest('button, input, select')) return
    if (event.key === ' ') togglePlay()
    else if (event.key === 'ArrowLeft') seekMeasure(timed.findLast(measure => measure.start < time - 0.01 && measure.index !== active))
    else if (event.key === 'ArrowRight') seekMeasure(timed.find(measure => measure.start > time + 0.01))
    else return
    event.preventDefault()
  }

  const pages = useMemo(() => Array.from({ length: score?.pageCount ?? 0 }, (_, page) => page), [score])

  if (error && !score) return <p className="graph-message" role="alert">{error}</p>
  if (!score) return <p className="graph-message" role="status">Loading score…</p>

  const current = active === null ? null : score.measures[active]
  const position = active === null ? 'Not in the score' : `Measure ${active + 1} of ${score.measures.length}`
  const zoomIndex = ZOOMS.indexOf(zoom)

  return (
    <section className="score-player" aria-label={`${score.title} score player`} onKeyDown={onKeyDown}>
      <p className="score-credit">
        {score.credit}
        {score.links?.map(link => <a key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.label} ↗</a>)}
      </p>
      <div
        className="score-stage"
        ref={stageRef}
        tabIndex={0}
        role="group"
        aria-label="Score pages. Space plays or pauses; left and right arrows move by measure."
        onWheel={() => setFollow(false)}
        onTouchMove={() => setFollow(false)}
      >
        {pages.map(page => (
          <div
            className="score-sheet"
            key={page}
            data-page={page}
            style={{ aspectRatio: score.pageAspect, height: `${zoom * 100}%` }}
            onClick={event => onPageClick(event, page)}
          >
            <img src={`${base}page-${page + 1}.svg`} alt={`Score page ${page + 1} of ${score.pageCount}`} loading="lazy" draggable={false} />
            {current?.page === page && (
              <span
                className="score-cursor"
                aria-hidden="true"
                style={{ left: `${current.x * 100}%`, top: `${current.y * 100}%`, width: `${current.width * 100}%`, height: `${current.height * 100}%` }}
              />
            )}
          </div>
        ))}
      </div>

      <div className="score-controls">
        <button className="score-play" type="button" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{playing ? <path d="M6 4h4v16H6zM14 4h4v16h-4z" /> : <path d="M7 4l13 8-13 8z" />}</svg>
        </button>
        <span className="score-time">{clock(time)} / {clock(duration)}</span>
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={0.1}
          value={Math.min(time, duration || 1)}
          disabled={!duration}
          aria-label="Playback position"
          aria-valuetext={`${clock(time)}, ${position}`}
          onChange={event => { seek(Number(event.target.value)); setFollow(true) }}
        />
        <span className="score-measure">{position}</span>
        <label className="score-speed">
          Speed
          <select
            value={rate}
            onChange={event => {
              const next = Number(event.target.value)
              setRate(next)
              if (audioRef.current) audioRef.current.playbackRate = next
            }}
          >
            {RATES.map(value => <option key={value} value={value}>{value}×</option>)}
          </select>
        </label>
        <div className="score-zoom" role="group" aria-label="Zoom">
          <button type="button" aria-label="Zoom out" disabled={zoomIndex === 0} onClick={() => setZoom(ZOOMS[zoomIndex - 1])}>−</button>
          <button type="button" aria-label="Zoom in" disabled={zoomIndex === ZOOMS.length - 1} onClick={() => setZoom(ZOOMS[zoomIndex + 1])}>+</button>
        </div>
        <button type="button" aria-pressed={follow} onClick={() => setFollow(!follow)}>Follow</button>
      </div>
      <p className="score-copyright">{score.copyright}</p>
      {error && <p className="score-error" role="alert">{error}</p>}

      <audio
        ref={audioRef}
        src={`${base}${score.audio}`}
        preload="metadata"
        onLoadedMetadata={event => setDuration(event.currentTarget.duration)}
        onPlay={() => { setPlaying(true); setError('') }}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => setError('The audio could not be loaded. Reload the page to try again.')}
      />
    </section>
  )
}
