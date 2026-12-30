import { Link } from 'react-router-dom'
import viewerCards from '../data/viewer-cards.json'

type ViewerCard = { slug: string; label: string; description: string; section?: string }

const cards: ViewerCard[] = viewerCards
const scores = cards.filter((card) => card.section === 'scores')
const viewers = cards.filter((card) => card.section !== 'scores')

type Project = { title: string; href: string; image?: string; description?: string }

const liveProjects: Project[] = [
  {
    title: 'HexNets',
    href: 'https://hexnets.tennisgazelle.com',
    image: `${import.meta.env.BASE_URL}cards/hexnets.png`,
    description: 'Neural network research and experiments',
  },
  { title: 'Kroutt Bingo', href: 'https://kroutt.com', description: 'Bingo night dashboard' },
  { title: 'Solve for X', href: 'https://solver-x.com', description: 'Daily math puzzles' },
  {
    title: 'Piggy Bank',
    href: 'https://piggybank.tennisgazelle.com',
    description: 'NFC tap-to-save prototype',
  },
  {
    title: "What's in My Cookie Jar?",
    href: 'https://www.whatsinmycookiejar.com',
    description: 'Explore browser cookies',
  },
]

const repositories: Project[] = [
  {
    title: 'CUDA Capsule Networks',
    href: 'https://github.com/TennisGazelle/CUDA-CapsuleNetwork-Methods',
    image: 'https://opengraph.githubassets.com/1/TennisGazelle/CUDA-CapsuleNetwork-Methods',
  },
  {
    title: 'AI Skills',
    href: 'https://github.com/TennisGazelle/ai-skills',
    image: 'https://opengraph.githubassets.com/1/TennisGazelle/ai-skills',
  },
  {
    title: 'Grazing Buck',
    href: 'https://github.com/TennisGazelle/grazing-buck',
    image: 'https://opengraph.githubassets.com/1/TennisGazelle/grazing-buck',
  },
  {
    title: "Avaler's Adventure",
    href: 'https://github.com/TennisGazelle/Avalers-Adventure',
    image: 'https://opengraph.githubassets.com/1/TennisGazelle/Avalers-Adventure',
  },
]

function CardContent({
  title,
  description,
  image,
  external = false,
}: Project & { external?: boolean }) {
  return (
    <>
      <div className="project-card-image">
        {image && (
          <img
            src={image}
            alt=""
            loading="lazy"
            onError={(event) => {
              event.currentTarget.style.visibility = 'hidden'
            }}
          />
        )}
      </div>
      <div className="project-card-body">
        <div className="project-card-title">
          <span>{title}</span>
          <span aria-hidden="true">{external ? '↗' : '→'}</span>
        </div>
        {description && <p>{description}</p>}
      </div>
    </>
  )
}

function ViewerCards({ cards }: { cards: ViewerCard[] }) {
  return cards.map((card) => (
    <Link className="project-card" to={`/${card.slug}`} key={card.slug}>
      <CardContent
        title={card.label}
        href={`/${card.slug}`}
        description={card.description}
        image={`${import.meta.env.BASE_URL}cards/${card.slug}.png`}
      />
    </Link>
  ))
}

function Home() {
  return (
    <main className="home-page">
      <header className="home-header">
        <h1>Static viewers</h1>
        <p>Interactive visualizations and other projects.</p>
      </header>

      <section className="home-section" aria-labelledby="static-viewers-heading">
        <h2 id="static-viewers-heading">Static viewers</h2>
        <nav className="project-grid" aria-label="Static viewers">
          <ViewerCards cards={viewers} />
        </nav>
      </section>

      <section className="home-section" aria-labelledby="scores-heading">
        <h2 id="scores-heading">Scores</h2>
        <nav className="project-grid" aria-label="Scores">
          <ViewerCards cards={scores} />
        </nav>
      </section>

      <section className="home-section" aria-labelledby="live-projects-heading">
        <h2 id="live-projects-heading">Live projects</h2>
        <nav className="project-grid" aria-label="Live projects">
          {liveProjects.map((project) => (
            <a
              className="project-card"
              href={project.href}
              key={project.href}
              target="_blank"
              rel="noreferrer"
            >
              <CardContent {...project} external />
            </a>
          ))}
        </nav>
      </section>

      <section className="home-section" aria-labelledby="repos-heading">
        <h2 id="repos-heading">Repos</h2>
        <nav className="project-grid" aria-label="Project repositories">
          {repositories.map((project) => (
            <a
              className="project-card"
              href={project.href}
              key={project.href}
              target="_blank"
              rel="noreferrer"
            >
              <CardContent {...project} external />
            </a>
          ))}
        </nav>
      </section>

      <footer className="home-footer">
        <a href="https://buymeacoffee.com/tennisgazelle" target="_blank" rel="noreferrer">
          Buy me a coffee ↗
        </a>
      </footer>
    </main>
  )
}

export default Home
