import test from 'node:test'
import { compileRule, DEFAULT_RULE } from '../src/components/spinIceRule.ts'
import assert from 'node:assert/strict'
import { lattice, loadPattern, charge, flipSpin, evolve, neighborhood } from '../src/components/spinIceModel.ts'

for (const size of [1, 2]) {
  test(`spin ice presets and conservation, size ${size}`, () => {
    for (const [pattern, expected] of [['balanced', 0], ['pair', 2], ['separated', 2], ['two-pairs', 4]]) {
      const model = loadPattern(size, pattern)
      const charges = model.cells.map((_, i) => charge(model, i))
      assert.equal(charges.filter(Boolean).length, expected)
      assert.equal(charges.reduce((a, b) => a + b, 0), 0)
    }
    const pair = loadPattern(size, 'pair')
    const separated = loadPattern(size, 'separated')
    assert.notDeepEqual(pair.spins.map(s => s.sign), separated.spins.map(s => s.sign))
    const balanced = lattice(size)
    const shared = balanced.spins.findIndex(s => s.cells.length === 2)
    const once = flipSpin(balanced, shared)
    assert.deepEqual(flipSpin(once, shared).spins, balanced.spins)
    const boundary = balanced.spins.findIndex(s => s.cells.length === 1)
    assert.notEqual(charge(flipSpin(balanced, boundary), balanced.spins[boundary].cells[0]), 0)
    assert.equal(evolve(balanced, compileRule('when on > 6'), 0.5), balanced)
    const changed = evolve(balanced, compileRule('when on >= 0'), 0.5)
    assert.notEqual(changed, balanced)
    const charges = changed.cells.map((_, i) => charge(changed, i))
    assert.equal(charges.reduce((a, b) => a + b, 0), 0)
    const neighbors = neighborhood(balanced, shared)
    assert.equal(neighbors.on + neighbors.off, 6)
    assert.equal(neighbors.charged, 0)
    const random = loadPattern(size, 'random', () => 0.25)
    assert.ok(random.spins.every(s => s.sign === -1))
  })
}

test('rule language parses conditions without executing code', () => {
 const ctx={on:2,off:4,self:1,north:1,south:0,charged:1}
 assert.equal(compileRule(DEFAULT_RULE)(ctx),true)
 assert.equal(compileRule('when charged > 0 and on >= 3')(ctx),false)
 assert.equal(compileRule('when not (self == 0) and (on == 2 or south > 0)')(ctx),true)
 assert.equal(compileRule('when self == 0 or on == 2 and off == 4')(ctx),true)
 for(const bad of ['', 'on = 2', 'window.alert(1)', 'on == 2 or', '(on == 2', 'on == -1', 'on == 2; self == 1']) assert.throws(()=>compileRule(bad))
})

test('default rule leaves balanced ice unchanged and responds to a pair', () => {
 const rule=compileRule(DEFAULT_RULE)
 for(const size of [1,2]) {
  const blank=lattice(size)
  const ids=blank.spins.map((spin,i)=>spin.cells.length===2?i:-1).filter(i=>i>=0)
  for(let i=0;i<ids.length;i++) assert.equal(evolve(blank,rule,(i+0.5)/ids.length),blank)
  const pair=loadPattern(size,'pair')
  assert.ok(ids.some(id=>rule(neighborhood(pair,id))), 'existing charges can trigger the default rule')
 }
})
