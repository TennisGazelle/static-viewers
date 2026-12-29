import { Link } from 'react-router-dom'
import ScorePlayer from '../components/ScorePlayer'

function Bennu() {
  return (
    <main className="viewer-page score-page">
      <header className="viewer-hero">
        <Link className="back-link" to="/">← All viewers</Link>
        <h1>Bennu</h1>
      </header>
      <ScorePlayer slug="bennu" />
    </main>
  )
}

export default Bennu
