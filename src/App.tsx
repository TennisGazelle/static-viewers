import { useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import ThemeToggle from './components/ThemeToggle'
import Home from './pages/Home'
import FilmTimelines from './pages/FilmTimelines'
import ScorePage from './pages/ScorePage'
import SpinIcePage from './pages/SpinIcePage'
import OppenheimerPlotMap from './pages/OppenheimerPlotMap'
import ColorAtlasPage from './pages/ColorAtlasPage'
import StarWarsMusicalThemes from './pages/StarWarsMusicalThemes'
import viewerCards from './data/viewer-cards.json'
import { installInteractionTracking } from './analytics'
import { applyTheme, getInitialTheme, type ThemeMode } from './theme'

function App() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  useEffect(() => installInteractionTracking(), [])

  return (
    <>
      <ThemeToggle mode={theme} onChange={setTheme} />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/film-timelines" element={<FilmTimelines />} />
        <Route path="/spin-ice" element={<SpinIcePage />} />
        <Route path="/color-atlas" element={<ColorAtlasPage />} />
        <Route path="/star-wars-musical-themes" element={<StarWarsMusicalThemes />} />
        <Route path="/oppenheimer-plot-map" element={<OppenheimerPlotMap theme={theme} />} />
        {viewerCards
          .filter((card) => card.section === 'scores')
          .map((card) => (
            <Route
              key={card.slug}
              path={`/${card.slug}`}
              element={<ScorePage key={card.slug} slug={card.slug} title={card.title} />}
            />
          ))}
      </Routes>
    </>
  )
}

export default App
