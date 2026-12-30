import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile, access } from 'node:fs/promises'
import { DAY_MS, dailyColorIndex, randomColorIndex } from '../src/components/colorDiscovery.ts'

test('daily selection is stable for a UTC day and handles an empty catalog', () => {
  const beforeMidnight = Date.parse('2026-12-22T23:59:59.999Z')
  const afterMidnight = Date.parse('2026-12-23T00:00:00.000Z')
  const beforeDay = Math.floor(beforeMidnight / DAY_MS)
  const afterDay = Math.floor(afterMidnight / DAY_MS)
  assert.equal(afterDay, beforeDay + 1)
  assert.equal(dailyColorIndex(0, beforeDay), -1)
  assert.equal(dailyColorIndex(1, beforeDay), 0)
  const today = dailyColorIndex(32879, beforeDay)
  assert.equal(
    today,
    dailyColorIndex(32879, Math.floor(Date.parse('2026-12-22T00:00:00Z') / DAY_MS)),
  )
  assert.notEqual(today, dailyColorIndex(32879, afterDay))
  for (let day = beforeDay; day < beforeDay + 365; day++) {
    const index = dailyColorIndex(32879, day)
    assert.ok(index >= 0 && index < 32879)
  }
})

test('random selection covers the other entries without immediately repeating', () => {
  assert.equal(
    randomColorIndex(0, -1, () => 0),
    -1,
  )
  assert.equal(
    randomColorIndex(1, 0, () => 0),
    0,
  )
  assert.equal(
    randomColorIndex(5, -1, () => 0.999),
    4,
  )
  for (let current = 0; current < 5; current++) {
    const picks = Array.from({ length: 4 }, (_, i) =>
      randomColorIndex(5, current, () => (i + 0.5) / 4),
    )
    assert.equal(new Set(picks).size, 4)
    assert.ok(picks.every((index) => index !== current && index >= 0 && index < 5))
  }
})

test('every catalog source supplies provenance and readable shards', async () => {
  const manifestUrl = new URL('../public/data/color-names/manifest.json', import.meta.url)
  const manifest = JSON.parse(await readFile(manifestUrl, 'utf8'))
  assert.ok(manifest.sources.length > 0)
  for (const source of manifest.sources) {
    for (const key of ['id', 'label', 'license', 'description', 'sourceUrl'])
      assert.ok(source[key], `${source.id} is missing ${key}`)
    assert.equal(new URL(source.sourceUrl).protocol, 'https:')
    assert.ok(source.files.length > 0)
    for (const file of source.files) await access(new URL(file, manifestUrl))
  }
})
