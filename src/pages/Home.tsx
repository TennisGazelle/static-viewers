import { Link } from 'react-router-dom'

function Home() {
  return (
    <main className="home-page">
      <header className="home-header">
        <p className="eyebrow">Tennis Gazelle</p>
        <h1>Static viewers</h1>
        <p>Small, interactive maps for stories, scores, and strange structures.</p>
      </header>

      <section className="home-section" aria-labelledby="static-viewers-heading">
        <h2 id="static-viewers-heading">Static viewers</h2>
        <nav className="viewer-list" aria-label="Static viewers">
          <Link to="/film-timelines"><span>Film timelines</span><span aria-hidden="true">&rarr;</span></Link>
          <Link to="/spin-ice"><span>Spin ice</span><span aria-hidden="true">&rarr;</span></Link>
          <Link to="/color-atlas"><span>Color atlas</span><span aria-hidden="true">&rarr;</span></Link>
          <Link to="/star-wars-musical-themes"><span>Star Wars musical themes</span><span aria-hidden="true">&rarr;</span></Link>
          <Link to="/oppenheimer-plot-map"><span>Oppenheimer plot map</span><span aria-hidden="true">&rarr;</span></Link>
        </nav>
      </section>

      <section className="home-section" aria-labelledby="live-projects-heading">
        <h2 id="live-projects-heading">Live projects</h2>
        <nav className="viewer-list" aria-label="Live projects">
          <a href="https://hexnets.tennisgazelle.com" target="_blank" rel="noreferrer"><span>HexNets</span><span aria-hidden="true">↗</span></a>
          <a href="https://kroutt.com" target="_blank" rel="noreferrer"><span>Kroutt Bingo</span><span aria-hidden="true">↗</span></a>
          <a href="https://solver-x.com" target="_blank" rel="noreferrer"><span>Solve for X</span><span aria-hidden="true">↗</span></a>
          <a href="https://piggybank.tennisgazelle.com" target="_blank" rel="noreferrer"><span>Piggy Bank</span><span aria-hidden="true">↗</span></a>
          <a href="https://www.whatsinmycookiejar.com" target="_blank" rel="noreferrer"><span>What's in My Cookie Jar?</span><span aria-hidden="true">↗</span></a>
        </nav>
      </section>

      <section className="home-section" aria-labelledby="repos-heading">
        <h2 id="repos-heading">Repos</h2>
        <nav className="viewer-list" aria-label="Project repositories">
          <a href="https://github.com/TennisGazelle/CUDA-CapsuleNetwork-Methods" target="_blank" rel="noreferrer"><span>CUDA Capsule Networks</span><span aria-hidden="true">↗</span></a>
          <a href="https://github.com/TennisGazelle/ai-skills" target="_blank" rel="noreferrer"><span>AI Skills</span><span aria-hidden="true">↗</span></a>
          <a href="https://github.com/TennisGazelle/grazing-buck" target="_blank" rel="noreferrer"><span>Grazing Buck</span><span aria-hidden="true">↗</span></a>
          <a href="https://github.com/TennisGazelle/Avalers-Adventure" target="_blank" rel="noreferrer"><span>Avaler's Adventure</span><span aria-hidden="true">↗</span></a>
        </nav>
      </section>

      <footer className="home-footer">
        <a href="https://buymeacoffee.com/tennisgazelle" target="_blank" rel="noreferrer">Buy me a coffee ↗</a>
      </footer>
    </main>
  )
}

export default Home
