import { useEffect, useState } from 'react'

const fields = ['a', 'A', 'b', 'B'] as const
const descriptions = ['a: the A-sublattice tail shrinks', 'A: the A-sublattice head grows', 'b: the B-sublattice tail shrinks', 'B: the B-sublattice head grows']
const width = 24
const wrap = (x: number) => ((x % width) + width) % width

/** Idealized illustration of the paper's Fig. 3 head/tail rules, not a field solver. */
export default function SnakeGlider() {
 const [direction, setDirection] = useState<'left' | 'right'>('left')
 const [step, setStep] = useState(0)
 const [playing, setPlaying] = useState(false)
 useEffect(() => {
  if (!playing) return
  const timer = window.setInterval(() => setStep(value => value + 1), 600)
  return () => window.clearInterval(timer)
 }, [playing])
 const cycle = Math.floor(step / 4), phase = step % 4
 const sign = direction === 'left' ? -1 : 1
 const occupied = (row: number) => {
  const positions = [0, 1, 2, 3].map(i => wrap(10 + i + sign * cycle))
  const tail = () => direction === 'left' ? positions.pop() : positions.shift()
  const head = () => direction === 'left' ? positions.unshift(wrap(positions[0] - 1)) : positions.push(wrap(positions[positions.length - 1] + 1))
  if (row === 0 && phase >= 1) tail()
  if (row === 0 && phase >= 2) head()
  if (row === 1 && phase >= 3) tail()
  return new Set(positions)
 }
 const activeA = occupied(0), activeB = occupied(1)
 const reset = () => { setPlaying(false); setStep(0) }
 return <section className="snake-demo" aria-labelledby="snake-title">
  <h2 id="snake-title">Paper glider: the snake</h2>
  <p>Follow the paper’s two-sublattice head and tail rules, one clock pulse at a time. This is a schematic with wraparound edges, not a magnetic field simulation.</p>
  <div className="snake-controls">
   <label>Starting configuration <select value={direction} onChange={event => { setDirection(event.target.value as 'left' | 'right'); reset() }}><option value="left">Left-moving snake</option><option value="right">Right-moving snake</option></select></label>
   <button onClick={() => setPlaying(value => !value)}>{playing ? 'Pause' : 'Play'}</button>
   <button disabled={playing} onClick={() => setStep(value => value + 1)}>Next pulse</button>
   <button onClick={reset}>Reset</button>
  </div>
  <svg className="snake-diagram" viewBox="0 0 720 120" role="img" aria-label={`${direction}-moving snake after ${step} pulses; colored bars are reversed magnets`}>
   {[0, 1].flatMap(row => Array.from({length: width}, (_, column) => {
    const active = (row === 0 ? activeA : activeB).has(column)
    const a = direction === 'left' ? row === 0 : row === 1
    const color = active ? (a ? '#f5a23d' : '#f075b5') : (a ? '#428dc4' : '#4caa85')
    return <rect key={`${row}-${column}`} x={column * 30 + 5} y={row * 47 + 18} width="23" height="8" rx="4" fill={color} transform={`rotate(${a ? -35 : 35} ${column * 30 + 16.5} ${row * 47 + 22})`} />
   }))}
  </svg>
  <p aria-live="polite">{step === 0 ? 'Initial state' : `Pulse ${step}: ${descriptions[(step - 1) % 4]}`} · completed cycles: {cycle} · next: <strong>{fields[phase]}</strong></p>
  <p>Orange and pink are the reversed domain; blue and green are its background. The opposite orientation travels the other way under the same clock. <a href="https://www.nature.com/articles/s41467-025-62515-1">Read Penty et al. (2025)</a>.</p>
 </section>
}
