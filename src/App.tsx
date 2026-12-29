import { useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import ThemeToggle from './components/ThemeToggle'
import Home from './pages/Home'
import FilmTimelines from './pages/FilmTimelines'
import Bennu from './pages/Bennu'
import SpinIcePage from './pages/SpinIcePage'
import OppenheimerPlotMap from './pages/OppenheimerPlotMap'
import ColorAtlasPage from './pages/ColorAtlasPage'
import StarWarsMusicalThemes from './pages/StarWarsMusicalThemes'
import { applyTheme, getInitialTheme, type ThemeMode } from './theme'

function App() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  return (
    <>
      <ThemeToggle mode={theme} onChange={setTheme} />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/film-timelines" element={<FilmTimelines />} />
        <Route path="/spin-ice" element={<SpinIcePage />} />
        <Route path="/color-atlas" element={<ColorAtlasPage />} />
        <Route
          path="/star-wars-musical-themes"
          element={<StarWarsMusicalThemes />}
        />
        <Route
          path="/oppenheimer-plot-map"
          element={<OppenheimerPlotMap theme={theme} />}
        />
        <Route path="/bennu" element={<Bennu />} />
      </Routes>
    </>
  )
}

export default App
