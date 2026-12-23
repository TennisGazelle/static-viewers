import test from 'node:test'
import { compileRule, DEFAULT_RULE, DEFAULT_ACTIONS, ruleFromActions } from '../src/components/spinIceRule.ts'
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
 const ctx={on:2,off:4,self:1,north:1,south:0,charged:1,empty:false,single:true,opposite:false,same:false,moves_charge:true,annihilates:false}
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

test('polarity aliases and generated case rules', () => {
 const ctx={on:2,off:4,self:1,north:1,south:0,charged:1,empty:false,single:true,opposite:false,same:false,moves_charge:true,annihilates:false}
 assert.equal(compileRule('when self == north')(ctx),compileRule('when self == true')(ctx))
 assert.equal(compileRule('when self == south')(ctx),compileRule('when self == false')(ctx))
 assert.equal(compileRule('when north')(ctx),true)
 assert.equal(compileRule('when south')(ctx),false)
 assert.equal(compileRule('when north > 0')(ctx),true)
 assert.equal(compileRule(ruleFromActions(DEFAULT_ACTIONS))(ctx),true)
 assert.equal(compileRule(ruleFromActions({...DEFAULT_ACTIONS,single:'keep'}))(ctx),false)
 assert.equal(compileRule(ruleFromActions({empty:'keep',single:'keep',opposite:'keep',same:'keep'}))(ctx),false)
})

test('default flip only moves or annihilates and preserves charge', () => {
 const rule=compileRule(DEFAULT_RULE)
 for (const size of [1,2]) for (const pattern of ['balanced','pair','separated','two-pairs','random']) {
  const model=loadPattern(size,pattern,()=>0.15)
  for (const [id,spin] of model.spins.entries()) {
   if(spin.cells.length!==2)continue
   const ctx=neighborhood(model,id)
   assert.equal([ctx.empty,ctx.single,ctx.opposite,ctx.same].filter(Boolean).length,1)
   if(!rule(ctx))continue
   const next=flipSpin(model,id)
   const before=spin.cells.map(i=>charge(model,i)), after=spin.cells.map(i=>charge(next,i))
   assert.equal(before[0]+before[1],after[0]+after[1])
   assert.ok(ctx.moves_charge || ctx.annihilates)
   if(ctx.moves_charge)assert.deepEqual(after,[before[1],before[0]])
   if(ctx.annihilates)assert.deepEqual(after,[0,0])
  }
 }
})

test('a full frame annihilates a neighboring pair for every ordering', () => {
 const rule=compileRule(DEFAULT_RULE)
 for(const size of [1,2]) for(const choice of [0,0.25,0.5,0.75,0.999]) {
  const before=loadPattern(size,'pair')
  const after=evolve(before,rule,choice)
  assert.equal(after.cells.filter((_,i)=>charge(after,i)!==0).length,0)
 }
})

test('a frame evaluates every interior spin and prevents conflicting flips', () => {
 for(const size of [1,2]) {
  const model=lattice(size)
  let evaluated=0
  const next=evolve(model,()=>{evaluated++;return true},0.5)
  assert.equal(evaluated,model.spins.filter(s=>s.cells.length===2).length)
  const flipped=model.spins.map((s,i)=>s.sign!==next.spins[i].sign?i:-1).filter(i=>i>=0)
  assert.ok(flipped.length>1)
  const touched=flipped.flatMap(i=>model.spins[i].cells)
  assert.equal(new Set(touched).size,touched.length)
 }
})

test('two independent pairs can annihilate in the same frame', () => {
 const rule=compileRule(DEFAULT_RULE)
 for(const size of [1,2]) {
  const before=loadPattern(size,'two-pairs')
  const next=evolve(before,rule,0.5)
  assert.equal(next.cells.filter((_,i)=>charge(next,i)!==0).length,0)
 }
})


test('XL and XXL lattice seeds preserve charge and a pair annihilates in one frame', () => {
 const rule=compileRule(DEFAULT_RULE)
 for (const size of [3,4]) {
  const balanced=lattice(size)
  assert.ok(balanced.cells.every((_,i)=>charge(balanced,i)===0))
  assert.equal(evolve(balanced,rule,0.5),balanced)
  const pair=loadPattern(size,'pair')
  assert.equal(pair.cells.filter((_,i)=>charge(pair,i)!==0).length,2)
  const next=evolve(pair,rule,0.5)
  assert.equal(next.cells.filter((_,i)=>charge(next,i)!==0).length,0)
 }
})

test('Life-inspired seeds flip distinct shared spins and preserve charge', () => {
 const seeds = [['line',4], ['cross',5], ['ring',6], ['glider-spark',5], ['gun-spark',8], ['snake-left',8], ['snake-right',8]]
 const rule = compileRule(DEFAULT_RULE)
 for (const size of [1,2,3,4]) for (const [seed,count] of seeds) {
  let model = loadPattern(size,seed)
  const changed = model.spins.filter(s=>s.sign!==s.initial)
  assert.equal(changed.length,count)
  assert.ok(changed.every(s=>s.cells.length===2))
  assert.equal(model.cells.reduce((sum,_,i)=>sum+charge(model,i),0),0)
  let magnitude=model.cells.reduce((sum,_,i)=>sum+Math.abs(charge(model,i)),0)
  assert.ok(magnitude>0)
  for(let frame=0;frame<3;frame++) {
   model=evolve(model,rule,0.5)
   const next=model.cells.reduce((sum,_,i)=>sum+Math.abs(charge(model,i)),0)
   assert.ok(next<=magnitude)
   magnitude=next
  }
 }
})
