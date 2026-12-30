// GitHub Pages serves these static documents to crawlers and the same SPA to people.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

const base = process.env.SITE_URL
  ? process.env.SITE_URL.replace(/\/$/, '') + '/'
  : 'https://tennisgazelle.github.io/static-viewers/'
const cards = JSON.parse(
  await readFile(new URL('../src/data/viewer-cards.json', import.meta.url), 'utf8'),
)
const dist = resolve('dist')
const template = await readFile(resolve(dist, 'index.html'), 'utf8')
const escape = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')

async function writePage({ slug, title, description }) {
  const pageUrl = base + (slug ? `${slug}/` : '')
  const image = base + (slug ? `cards/${slug}.png` : 'card.png')
  const tags = [
    ['name', 'description', description],
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', 'Static Viewers'],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:url', pageUrl],
    ['property', 'og:image', image],
    ['property', 'og:image:width', '1200'],
    ['property', 'og:image:height', '630'],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', description],
    ['name', 'twitter:image', image],
  ]
    .map(
      ([attribute, key, value]) =>
        `    <meta ${attribute}="${escape(key)}" content="${escape(value)}" />`,
    )
    .join('\n')
  const html = template.replace(/<title>.*?<\/title>/, `<title>${escape(title)}</title>\n${tags}`)
  const directory = slug ? resolve(dist, slug) : dist
  await mkdir(directory, { recursive: true })
  await writeFile(resolve(directory, 'index.html'), html)
}

await writePage({
  slug: '',
  title: 'Static Viewers',
  description: 'Interactive visualizations and other projects.',
})
for (const card of cards) await writePage(card)
