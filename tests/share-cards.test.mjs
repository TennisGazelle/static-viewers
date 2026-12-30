import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const cards = JSON.parse(
  await readFile(new URL('../src/data/viewer-cards.json', import.meta.url), 'utf8'),
)
const base = 'https://tennisgazelle.github.io/static-viewers/'

for (const card of [{ slug: '', title: 'Static Viewers' }, ...cards]) {
  test(`share metadata and image for ${card.slug || 'home'}`, async () => {
    const html = await readFile(
      new URL(`../dist/${card.slug ? `${card.slug}/` : ''}index.html`, import.meta.url),
      'utf8',
    )
    const filename = card.slug || 'static-viewers'
    const image = await readFile(new URL(`../dist/cards/${filename}.png`, import.meta.url))
    assert.match(html, /<div id="root"><\/div>/)
    assert.ok(html.includes(`content="${base}cards/${filename}.png"`), 'absolute preview URL')
    assert.ok(
      html.includes(`content="${base}${card.slug ? `${card.slug}/` : ''}"`),
      'canonical page URL',
    )
    assert.ok(html.includes('name="twitter:card" content="summary_large_image"'))
    assert.deepEqual([...image.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
    assert.equal(image.readUInt32BE(16), 1200)
    assert.equal(image.readUInt32BE(20), 630)
  })
}
