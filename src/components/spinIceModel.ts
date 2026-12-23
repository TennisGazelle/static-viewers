import type { RuleContext } from './spinIceRule'
export type V = [number, number, number]
export type Cell = { p: V; spins: number[]; a: boolean }
export type Spin = { p: V; axis: V; cells: number[]; sign: number; initial: number }
const dirs: V[] = [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]]
const key = (p: V) => p.join(',')
export function lattice(n: number) {
  const cells: Cell[] = [], spins: Spin[] = [], byPosition = new Map<string,number>()
  // The centres form the diamond lattice; their shared corners form the pyrochlore lattice.
  for (let x=-n; x<=n; x++) for (let y=-n; y<=n; y++) for (let z=-n; z<=n; z++) {
    const a: V = [2*(x+y),2*(y+z),2*(x+z)]
    for (const [p,up] of [[a,true], [[a[0]+1,a[1]+1,a[2]+1],false]] as [V,boolean][]) {
      if (p.some(v=>Math.abs(v)>n*3)) continue
      cells.push({p,spins:[],a:up})
    }
  }
  cells.forEach((cell,ci)=>dirs.forEach((d,di)=>{
    const axis = d, p: V = [cell.p[0]+(cell.a?d[0]:-d[0])/2,cell.p[1]+(cell.a?d[1]:-d[1])/2,cell.p[2]+(cell.a?d[2]:-d[2])/2]
    const k=key(p); let si=byPosition.get(k)
    if (si===undefined) { si=spins.length; byPosition.set(k,si); const sign=di<2?1:-1; spins.push({p,axis,cells:[],sign,initial:sign}) }
    spins[si].cells.push(ci); cell.spins.push(si)
  }))
  return {cells,spins}
}

export type Model = ReturnType<typeof lattice>
export type Pattern = 'balanced' | 'pair' | 'separated' | 'two-pairs' | 'line' | 'cross' | 'ring' | 'glider-spark' | 'gun-spark' | 'snake-left' | 'snake-right' | 'random'
export function charge(model: Model, index: number): number {
 const cell=model.cells[index]
 return cell.spins.reduce((total,i)=>total+model.spins[i].sign*(cell.a?1:-1),0)/2
}
export function flipSpin(model: Model, id: number): Model {
 return {...model,spins:model.spins.map((s,i)=>i===id?{...s,sign:-s.sign}:s)}
}
export function loadPattern(size: number, pattern: Pattern, random: ()=>number = Math.random): Model {
 let model=lattice(size)
 if(pattern==='balanced')return model
 if(pattern==='random')return {...model,spins:model.spins.map(s=>({...s,sign:random()<.5?-1:1}))}
 const interior=model.spins.map((spin,id)=>({spin,id})).filter(({spin})=>spin.cells.length===2)
  .sort((a,b)=>Math.hypot(...a.spin.p)-Math.hypot(...b.spin.p))
 if(!interior.length)return model
 // Life-inspired arrangements select distinct shared magnets nearest these target points.
 // They are geometric starting states, not claims of oscillation or propulsion.
 const shapes: Partial<Record<Pattern,V[]>> = {
  line: [[-3,0,0],[-1,0,0],[1,0,0],[3,0,0]],
  cross: [[0,0,0],[-2,0,0],[2,0,0],[0,-2,0],[0,2,0]],
  ring: [[-2,-2,0],[0,-2,0],[2,-2,0],[-2,2,0],[0,2,0],[2,2,0]],
  'glider-spark': [[0,-2,0],[2,0,0],[-2,2,0],[0,2,0],[2,2,0]],
  'snake-left': [[-3,-1,0],[-1,-1,0],[1,-1,0],[3,-1,0],[-2,1,0],[0,1,0],[2,1,0],[4,1,0]],
  'snake-right': [[-4,-1,0],[-2,-1,0],[0,-1,0],[2,-1,0],[-3,1,0],[-1,1,0],[1,1,0],[3,1,0]],
  'gun-spark': [[-3,-2,0],[-3,0,0],[-3,2,0],[0,-1,0],[0,1,0],[3,-2,0],[3,0,0],[3,2,0]]
 }
 const targets=shapes[pattern]
 if(targets){
  const chosen=new Set<number>()
  for(const target of targets){
   const candidate=interior.filter(({id})=>!chosen.has(id)).reduce((best,item)=>{
    const distance=(p:V)=>Math.hypot(p[0]-target[0],p[1]-target[1],p[2]-target[2])
    return distance(item.spin.p)<distance(best.spin.p)?item:best
   })
   chosen.add(candidate.id)
  }
  for(const id of chosen)model=flipSpin(model,id)
  return model
 }
 const first=interior[0]
 model=flipSpin(model,first.id)
 if(pattern==='pair')return model
 if(pattern==='separated'){
  // Extend the flipped-spin path while preserving exactly one positive and one negative defect.
  const candidate=interior.find(({id,spin})=>id!==first.id && spin.cells.some(i=>first.spin.cells.includes(i)) && (()=>{
   const trial=flipSpin(model,id), charges=trial.cells.map((_,i)=>charge(trial,i)).filter(Boolean)
   return charges.length===2 && charges.includes(1) && charges.includes(-1) && !spin.cells.every(i=>first.spin.cells.includes(i))
  })())
  return candidate?flipSpin(model,candidate.id):model
 }
 const second=interior.slice().reverse().find(({spin})=>spin.cells.every(i=>!first.spin.cells.includes(i)))
 return second?flipSpin(model,second.id):model
}
// Neighbor magnets share either tetrahedron with this magnet (six for an interior spin).
export function neighborhood(model: Model, id: number): RuleContext {
 const spin=model.spins[id]
 const neighbors=new Set(spin.cells.flatMap(cell=>model.cells[cell].spins).filter(i=>i!==id))
 const on=[...neighbors].filter(i=>model.spins[i].sign>0).length
 const charges=spin.cells.map(i=>charge(model,i))
 const north=charges.filter(q=>q>0).length, south=charges.filter(q=>q<0).length
 const after=spin.cells.map((i,index)=>charges[index]-spin.sign*(model.cells[i].a?1:-1))
 const empty=charges.every(q=>q===0), single=charges.filter(q=>q!==0).length===1
 const opposite=charges.length===2 && charges[0]*charges[1]<0
 const same=charges.length===2 && charges[0]*charges[1]>0
 const annihilates=opposite && after.every(q=>q===0)
 const moves_charge=single && after.filter(q=>q!==0).length===1 && after[0]===charges[1] && after[1]===charges[0]
 return {on,off:neighbors.size-on,self:spin.sign>0?1:0,north,south,charged:north+south,empty,single,opposite,same,annihilates,moves_charge}
}
// Evaluate every interior spin against the same snapshot. Apply non-conflicting flips together.
export function evolve(model: Model, rule: (ctx: RuleContext)=>boolean, choose: number): Model {
 const proposals=model.spins.flatMap((spin,id)=>{
  if(spin.cells.length!==2)return []
  const ctx=neighborhood(model,id)
  return rule(ctx)?[{id,cells:spin.cells,annihilates:ctx.annihilates}]:[]
 })
 if(!proposals.length)return model
 // Rotate the candidates to vary ties across frames; annihilations always go first.
 const offset=Math.max(0,Math.min(proposals.length-1,Math.floor(choose*proposals.length)))
 const rotated=[...proposals.slice(offset),...proposals.slice(0,offset)]
 const ordered=[...rotated.filter(p=>p.annihilates),...rotated.filter(p=>!p.annihilates)]
 const used=new Set<number>(), flips=new Set<number>()
 for(const proposal of ordered){
  if(proposal.cells.some(cell=>used.has(cell)))continue
  proposal.cells.forEach(cell=>used.add(cell));flips.add(proposal.id)
 }
 return {...model,spins:model.spins.map((spin,id)=>flips.has(id)?{...spin,sign:-spin.sign}:spin)}
}
