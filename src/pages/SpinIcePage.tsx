import type { KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import PinwheelPlayground from '../components/PinwheelPlayground'
import SpinIce from '../components/SpinIce'

const tabs = [
  { id: 'lattice', label: '3D lattice' },
  { id: 'pinwheel', label: 'Pinwheel gliders' },
] as const

export default function SpinIcePage() {
  const [params, setParams] = useSearchParams()
  const active = params.get('tab') === 'pinwheel' ? 'pinwheel' : 'lattice'
  const select = (id: string) => setParams(id === 'pinwheel' ? { tab: id } : {}, { replace: true })
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    event.stopPropagation()
    const next = active === 'lattice' ? 'pinwheel' : 'lattice'
    select(next)
    document.getElementById(`tab-${next}`)?.focus()
  }
  return (
    <main>
      <div className="spin-tabs" role="tablist" aria-label="Spin ice viewers" onKeyDown={onKeyDown}>
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            id={`tab-${id}`}
            role="tab"
            aria-selected={active === id}
            aria-controls="spin-tabpanel"
            tabIndex={active === id ? 0 : -1}
            onClick={() => select(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div id="spin-tabpanel" role="tabpanel" aria-labelledby={`tab-${active}`}>
        {active === 'pinwheel' ? <PinwheelPlayground /> : <SpinIce />}
      </div>
    </main>
  )
}
