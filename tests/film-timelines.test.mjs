import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

for (const film of ['primer', 'azkaban', 'tenet']) {
  test(`${film} timeline references are complete`, async () => {
    const data = JSON.parse(await readFile(new URL(`../public/data/${film}.json`, import.meta.url)))
    const slots = new Set(data.slots.map((slot) => slot.id))
    const lanes = new Set(data.lanes.map((lane) => lane.id))
    const events = new Set(data.events.map((event) => event.id))
    assert.equal(events.size, data.events.length, 'event IDs must be unique')
    for (const lane of data.lanes)
      assert.ok(data.characters[lane.character], `unknown character for lane ${lane.id}`)
    for (const event of data.events) {
      assert.ok(slots.has(event.slot), `unknown slot for ${event.id}`)
      assert.ok(lanes.has(event.lane), `unknown lane for ${event.id}`)
    }
    for (const path of data.paths) {
      assert.ok(data.characters[path.character], `unknown character for ${path.id}`)
      assert.ok(path.events.length >= 2, `${path.id} needs a segment`)
      for (const event of path.events)
        assert.ok(events.has(event), `unknown event ${event} in ${path.id}`)
    }
    for (const [, slot] of data.layout.jumps)
      assert.ok(slots.has(slot), `unknown jump slot ${slot}`)
  })
}
