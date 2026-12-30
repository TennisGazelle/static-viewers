import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CLOCK,
  PAPER_FIELDS,
  PRESETS,
  addSnake,
  applyField,
  createGrid,
  emptySpins,
  findMagnet,
  gliderTest,
  loadPreset,
  runCycle,
} from '../src/components/pinwheelModel.ts'

const grid = createGrid(26, 12)
const run = (spins, settings, cycles) => {
  for (let i = 0; i < cycles; i++) spins = runCycle(grid, spins, settings)
  return spins
}
const count = (spins) => spins.filter((s) => s > 0).length
const settingsFor = (preset) => ({
  plus: PRESETS[preset].plus ?? PAPER_FIELDS.plus,
  minus: PRESETS[preset].minus ?? PAPER_FIELDS.minus,
})

test('magnet lookup matches the stored order', () => {
  grid.magnets.forEach((m, i) => assert.equal(findMagnet(grid, m.x, m.y), i))
  assert.equal(findMagnet(grid, 1, 1), -1)
  assert.equal(findMagnet(grid, -0.5, 1), -1)
})

test('each pulse of the Fig. 2 snake flips one magnet: tail, head, tail, head', () => {
  for (const [direction, sign] of [
    ['left', -1],
    ['right', 1],
  ]) {
    let spins = addSnake(grid, emptySpins(grid), direction, 5, 10, 6)
    const start = spins
    const expected = [
      [-1, 'a'],
      [1, 'a'],
      [-1, 'b'],
      [1, 'b'],
    ]
    CLOCK.forEach((field, i) => {
      const result = applyField(grid, spins, field, PAPER_FIELDS)
      assert.equal(result.flipped.length, 1, `${direction} ${field}`)
      assert.deepEqual(
        [result.spins[result.flipped[0]], grid.magnets[result.flipped[0]].sub],
        expected[i],
      )
      spins = result.spins
    })
    const midway = applyField(grid, start, 'a', PAPER_FIELDS).spins
    assert.equal(gliderTest(grid, midway, PAPER_FIELDS, 'a').kind, 'glider')
    assert.deepEqual(spins, addSnake(grid, emptySpins(grid), direction, 5, 10 + sign, 6))
    assert.deepEqual(gliderTest(grid, start, PAPER_FIELDS), {
      kind: 'glider',
      dx: sign,
      dy: 0,
      cycles: 1,
    })
  }
})

test('the preprint parameters also produce the snake', () => {
  const preprint = createGrid(26, 12, 2.5)
  const snake = addSnake(preprint, emptySpins(preprint), 'left', 5, 12, 6)
  assert.equal(gliderTest(preprint, snake, { plus: 45, minus: 32.9 }).kind, 'glider')
})

test('presets behave as their notes say', () => {
  for (const preset of ['left', 'right', 'short', 'long'])
    assert.equal(
      gliderTest(grid, loadPreset(grid, preset), settingsFor(preset)).kind,
      'glider',
      preset,
    )
  const block = loadPreset(grid, 'block')
  assert.notEqual(gliderTest(grid, block, PAPER_FIELDS).kind, 'glider')
  assert.ok(count(run(block, PAPER_FIELDS, 3)) > count(block))
  assert.equal(count(run(loadPreset(grid, 'collide'), PAPER_FIELDS, 14)), 0)
  const passed = run(loadPreset(grid, 'pass'), PAPER_FIELDS, 11)
  assert.deepEqual(
    passed,
    addSnake(grid, addSnake(grid, emptySpins(grid), 'left', 4, 7, 4), 'right', 4, 16, 8),
  )
  assert.equal(gliderTest(grid, loadPreset(grid, 'empty'), PAPER_FIELDS).kind, 'empty')
})

test('field balance matters: equal strengths erase the snake and weak fields freeze it', () => {
  const snake = loadPreset(grid, 'left')
  assert.equal(gliderTest(grid, snake, { plus: 46, minus: 46 }).kind, 'vanished')
  assert.equal(gliderTest(grid, snake, { plus: 40, minus: 30 }).kind, 'still')
})

test('positive pulses only grow the head and negative pulses only shrink the tail', () => {
  let spins = loadPreset(grid, 'left')
  const pulse = (field) => {
    spins = applyField(grid, spins, field, PAPER_FIELDS).spins
  }
  for (const f of ['A', 'B']) pulse(f)
  assert.equal(count(spins), 12)
  for (const f of ['a', 'b']) pulse(f)
  assert.equal(count(spins), 10)
})
