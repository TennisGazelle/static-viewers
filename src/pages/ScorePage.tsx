import { Link } from 'react-router-dom'
import ScorePlayer from '../components/ScorePlayer'

function ScorePage({ slug, title }: { slug: string; title: string }) {
  return (
    <main className="viewer-page score-page">
      <header className="viewer-hero">
        <Link className="back-link" to="/">
          ← All viewers
        </Link>
        <h1>{title}</h1>
      </header>
      <ScorePlayer slug={slug} />
    </main>
  )
}

export default ScorePage
