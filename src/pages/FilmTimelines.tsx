import { useState } from 'react'
import { Link } from 'react-router-dom'
import TimelineGraph from '../components/TimelineGraph'
import '../components/TimelineAtlas.css'

const maps = [
  { id: 'primer', label: 'Primer' },
  { id: 'azkaban', label: 'Harry Potter and the Prisoner of Azkaban' },
  { id: 'tenet', label: 'Tenet' },
] as const

type MapId = (typeof maps)[number]['id']

export default function FilmTimelines() {
  const [map, setMap] = useState<MapId>('primer')
  return (
    <div className="timeline-atlas-page">
      <main>
        <header className="masthead">
          <Link to="/">← STATIC VIEWERS</Link>
          <span>FILM TIMELINES / CAUSALITY ATLAS</span>
        </header>
        <section className="intro">
          <h1>Time Travel Story Visualizer</h1>
          <p className="dek">Explore character paths and time travel in three films.</p>
          <p className="notice">
            <strong>Spoilers ahead.</strong> These are schematic reconstructions. Horizontal spacing
            is editorial, not proportional; arrows follow personal time.
          </p>
        </section>
        <nav className="map-tabs" aria-label="Choose a film map">
          {maps.map((item) => (
            <button
              key={item.id}
              aria-pressed={map === item.id}
              data-analytics-event="film_map_select"
              data-analytics-label={item.id}
              onClick={() => setMap(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <TimelineGraph key={map} mode={map} />
        <footer>
          Film timeline reconstructions · Primer (2004), Harry Potter and the Prisoner of Azkaban
          (2004), Tenet (2020)
        </footer>
      </main>
    </div>
  )
}
