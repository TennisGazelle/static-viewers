import { useEffect, useRef, useState } from 'react'
import './SpinIce.css'

type V = [number, number, number]
type Cell = { p: V; spins: number[]; a: boolean }
type Spin = { p: V; axis: V; cells: number[]; sign: number; initial: number }
const dirs: V[] = [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]]
const key = (p: V) => p.join(',')
function lattice(n: number) {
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
function SpinIce() {
 const [size,setSize]=useState(1), [model,setModel]=useState(()=>lattice(1))
 const [selected,setSelected]=useState<number|null>(null)
 const [renderError,setRenderError]=useState<string|null>(null)
 const canvas=useRef<HTMLCanvasElement>(null), hits=useRef<{x:number;y:number;id:number;depth:number}[]>([])
 const [view,setView]=useState({rx:-0.45,ry:0.65,zoom:1.9,panX:0,panY:0,depth:24})
 const drag=useRef<{x:number;y:number;rx:number;ry:number;moved:boolean}|null>(null)
 const exportPng=()=>{
  const element=canvas.current
  if (!element) return
  element.toBlob(blob=>{
   if (!blob) return
   const url=URL.createObjectURL(blob)
   const link=document.createElement('a')
   link.href=url
   link.download='spin-ice-lattice.png'
   link.click()
   window.setTimeout(()=>URL.revokeObjectURL(url),1000)
  },'image/png')
 }
 const exportDiagnostic=()=>{
  const blob=new Blob([`Spin ice viewer diagnostic\nRenderer: 2D canvas\nError: ${renderError ?? 'No renderer error detected'}\n`],{type:'text/plain'})
  const url=URL.createObjectURL(blob)
  const link=document.createElement('a')
  link.href=url
  link.download='spin-ice-diagnostic.txt'
  link.click()
  window.setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 const flip=(id:number)=>setModel(m=>({...m,spins:m.spins.map((s,i)=>i===id?{...s,sign:-s.sign}:s)}))
 useEffect(()=>{
  const el=canvas.current;if(!el)return
  const context=el.getContext('2d')
  if(!context){setRenderError('This browser could not start the 2D canvas renderer. Try another browser or update your graphics settings.');return}
  setRenderError(null)
  const charge=(c:Cell)=>c.spins.reduce((s,i)=>s+model.spins[i].sign*(c.a?1:-1),0)/2
  const draw=()=>{ const r=el.getBoundingClientRect(), dpr=window.devicePixelRatio||1; el.width=r.width*dpr;el.height=r.height*dpr
   const ctx=context;ctx.scale(dpr,dpr);ctx.fillStyle='#080e1b';ctx.fillRect(0,0,r.width,r.height)
   const scale=Math.min(r.width,r.height)/(size*9+4)*view.zoom
   const project=(p:V)=>{const cy=Math.cos(view.ry),sy=Math.sin(view.ry),cx=Math.cos(view.rx),sx=Math.sin(view.rx);const x=p[0]*cy+p[2]*sy,z=-p[0]*sy+p[2]*cy,y=p[1]*cx-z*sx;const depth=p[1]*sx+z*cx, perspective=30/Math.max(5,view.depth-depth);return {x:r.width/2+view.panX+x*scale*perspective,y:r.height/2+view.panY-y*scale*perspective,z:depth}}
   const sorted=model.cells.map((c,i)=>({c,i,p:project(c.p)})).sort((a,b)=>a.p.z-b.p.z)
   for(const {c,i} of sorted){
    const vertices=c.spins.map(spin=>project(model.spins[spin].p))
    const q=charge(c), active=selected!==null&&model.spins[selected].cells.includes(i)
    const rgb=q>0?'255,182,51':q<0?'40,229,240':'135,197,220'
    // Translucent triangular faces reveal the corner-sharing tetrahedral structure.
    for(const face of [[0,1,2],[0,1,3],[0,2,3],[1,2,3]]){
     ctx.beginPath();ctx.moveTo(vertices[face[0]].x,vertices[face[0]].y)
     for(const index of face.slice(1))ctx.lineTo(vertices[index].x,vertices[index].y)
     ctx.closePath();ctx.fillStyle=`rgba(${rgb},${q?0.09:active?0.075:0.018})`;ctx.fill()
    }
    ctx.strokeStyle=`rgba(${rgb},${q?0.8:active?0.7:0.28})`;ctx.lineWidth=q?1.2:0.7
    for(let a=0;a<4;a++)for(let b=a+1;b<4;b++){ctx.beginPath();ctx.moveTo(vertices[a].x,vertices[a].y);ctx.lineTo(vertices[b].x,vertices[b].y);ctx.stroke()}
   }
   hits.current=[]
   const visibleSpins=model.spins.map((s,id)=>({s,id,p:project(s.p)})).sort((a,b)=>a.p.z-b.p.z)
   for(const {s,id,p} of visibleSpins){
    const a=project([s.p[0]-s.axis[0]*s.sign*.105,s.p[1]-s.axis[1]*s.sign*.105,s.p[2]-s.axis[2]*s.sign*.105])
    const b=project([s.p[0]+s.axis[0]*s.sign*.105,s.p[1]+s.axis[1]*s.sign*.105,s.p[2]+s.axis[2]*s.sign*.105])
    const angle=Math.atan2(b.y-a.y,b.x-a.x), head=id===selected?7:5
    ctx.lineWidth=id===selected?3.5:2;ctx.strokeStyle='#49dce8';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()
    ctx.fillStyle='#ffcf54';ctx.beginPath();ctx.moveTo(b.x+Math.cos(angle)*head*.5,b.y+Math.sin(angle)*head*.5)
    ctx.lineTo(b.x-Math.cos(angle)*head-Math.sin(angle)*head*.6,b.y-Math.sin(angle)*head+Math.cos(angle)*head*.6)
    ctx.lineTo(b.x-Math.cos(angle)*head+Math.sin(angle)*head*.6,b.y-Math.sin(angle)*head-Math.cos(angle)*head*.6);ctx.closePath();ctx.fill()
    hits.current.push({x:p.x,y:p.y,id,depth:p.z})
   }
   // The halo is drawn above the lattice so a charge remains legible in a dense view.
   for(const {c,p} of sorted){
    const q=charge(c);if(!q)continue
    const rgb=q>0?'255,181,39':'36,235,246',radius=Math.max(20,Math.min(65,scale*.65))
    const halo=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,radius)
    halo.addColorStop(0,'rgba(255,255,255,1)');halo.addColorStop(.08,`rgba(${rgb},1)`);halo.addColorStop(.25,`rgba(${rgb},.65)`);halo.addColorStop(1,`rgba(${rgb},0)`)
    ctx.fillStyle=halo;ctx.beginPath();ctx.arc(p.x,p.y,radius,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#fff';ctx.font='bold 12px sans-serif';ctx.fillText(q>0?'N':'S',p.x+radius*.35,p.y-radius*.25)
   }
  };draw();const observer=new ResizeObserver(draw);observer.observe(el);return()=>observer.disconnect()
 },[model,view,selected,size])
 useEffect(()=>{const handle=(e:KeyboardEvent)=>{if(e.target instanceof HTMLElement && /INPUT|SELECT|BUTTON/.test(e.target.tagName))return;const k=e.key.toLowerCase();if(!['w','a','s','d','q','e','arrowup','arrowdown','arrowleft','arrowright'].includes(k))return;e.preventDefault();setView(v=>({...v,panX:v.panX+(['a','arrowleft'].includes(k)?-20:['d','arrowright'].includes(k)?20:0),panY:v.panY+(['w','arrowup'].includes(k)?-20:['s','arrowdown'].includes(k)?20:0),depth:Math.max(14,Math.min(90,v.depth+(k==='q'?-2:k==='e'?2:0)))}))};window.addEventListener('keydown',handle);return()=>window.removeEventListener('keydown',handle)},[])
 const selectedSpin=selected===null?null:model.spins[selected]
 return <div className="spin-ice"><header><h1>Spin ice</h1><p>Flip a shared magnetic moment and watch the neighbouring tetrahedra respond.</p></header><div className="spin-layout"><div className="spin-stage">{renderError && <div className="spin-error" role="alert"><h2>Unable to draw the lattice</h2><p>{renderError}</p><button onClick={exportDiagnostic}>Download diagnostic</button></div>}<canvas ref={canvas} aria-label="Interactive spin ice lattice" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,rx:view.rx,ry:view.ry,moved:false}}} onPointerMove={e=>{if(!drag.current)return;const dx=e.clientX-drag.current.x,dy=e.clientY-drag.current.y;if(Math.hypot(dx,dy)>4)drag.current.moved=true;setView(v=>({...v,rx:drag.current!.rx+dy*.01,ry:drag.current!.ry+dx*.01}))}} onPointerUp={e=>{if(!drag.current?.moved){const r=e.currentTarget.getBoundingClientRect();const matches=hits.current.filter(h=>Math.hypot(h.x-(e.clientX-r.left),h.y-(e.clientY-r.top))<16).sort((a,b)=>b.depth-a.depth);if(matches.length)setSelected(matches[0].id)}drag.current=null}} onWheel={e=>setView(v=>({...v,zoom:Math.max(.25,Math.min(5,v.zoom*(e.deltaY<0?1.1:1/1.1)))}))}/></div><aside><h2>Explore the lattice</h2><p>Drag to orbit. Scroll to zoom. W/A/S/D or arrow keys pan; Q/E move forward/back; the mouse wheel zooms.</p><label>Crystal size <select value={size} onChange={e=>{setSize(Number(e.target.value));setModel(lattice(Number(e.target.value)));setSelected(null)}}><option value="1">Small</option><option value="2">Large</option></select></label><label>Choose a magnet <select value={selected??''} onChange={e=>setSelected(e.target.value===''?null:Number(e.target.value))}><option value="">Select a magnet</option>{model.spins.map((s,i)=><option key={i} value={i}>Magnet {i+1}{s.cells.length===1?' (boundary)':''}</option>)}</select></label><button disabled={selected===null} onClick={()=>selected!==null&&flip(selected)}>Flip selected magnet</button><button onClick={()=>{setModel(m=>({...m,spins:m.spins.map(s=>({...s,sign:s.initial}))}))}}>Reset spins</button><button onClick={()=>setView({rx:-.45,ry:.65,zoom:1.9,panX:0,panY:0,depth:24})}>Reset view</button><button onClick={exportPng} disabled={renderError!==null}>Download view as PNG</button>{selectedSpin&&<div aria-live="polite"><h3>Magnet {selected!+1}</h3><p>Gold end: north · cyan end: south</p>{selectedSpin.cells.map(i=>{const c=model.cells[i], q=c.spins.reduce((total,j)=>total+model.spins[j].sign*(c.a?1:-1),0)/2, out=2+q;return <p key={i}>Tetrahedron {i+1}: {4-out} in / {out} out — {q===0?'balanced':q>0?'north-like':'south-like'}</p>})}{selectedSpin.cells.length===1&&<p>At the edge, the other tetrahedron lies outside the visible crystal.</p>}</div>}<p className="spin-note">Glowing points represent emergent magnetic charges inside the material, not isolated fundamental monopoles. This is an illustrative spin-ice model.</p></aside></div></div>
}
export default SpinIce
