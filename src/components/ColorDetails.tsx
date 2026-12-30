import { useEffect, useRef } from 'react'

export type CatalogSource = {
  id: string
  label: string
  files: string[]
  license: string
  attribution?: string
  description: string
  sourceUrl: string
  datasetUrl?: string
}

export type NamedColor = {
  id: string
  name: string
  source: string
  originalSpace: 'sRGB'
  rgb: [number, number, number]
  hex: string
  catalog: CatalogSource
}

type Props = {
  color: NamedColor
  matchingNames: NamedColor[]
  hsl: [number, number, number]
  space: string
  projected: [number, number, number]
  onClose: () => void
  onRandom: () => void
  onView: () => void
}

export default function ColorDetails({
  color,
  matchingNames,
  hsl,
  space,
  projected,
  onClose,
  onRandom,
  onView,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    closeRef.current?.focus()
    return () => {
      if (dialog.open) dialog.close()
    }
  }, [])

  return (
    <dialog
      className="color-details"
      ref={dialogRef}
      aria-labelledby="color-details-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <div className="color-details-inner">
        <header className="color-details-header">
          <div>
            <p className="color-details-kicker">Color details</p>
            <h2 id="color-details-title">{color.name}</h2>
          </div>
          <button
            ref={closeRef}
            className="color-details-close"
            type="button"
            onClick={onClose}
            aria-label="Close color details"
          >
            ×
          </button>
        </header>
        <div
          className="color-details-scroll"
          role="region"
          aria-label="Color values and source details"
          tabIndex={0}
        >
          <div
            className="color-details-swatch"
            style={{ background: color.hex }}
            aria-label={`Color swatch ${color.hex}`}
          />
          <dl className="color-details-values">
            <div>
              <dt>Hex</dt>
              <dd>
                <code>{color.hex}</code>
              </dd>
            </div>
            <div>
              <dt>RGB</dt>
              <dd>{color.rgb.join(' · ')}</dd>
            </div>
            <div>
              <dt>HSL</dt>
              <dd>
                {Math.round(hsl[0] * 360)}° · {Math.round(hsl[1] * 100)}% ·{' '}
                {Math.round(hsl[2] * 100)}%
              </dd>
            </div>
            <div>
              <dt>{space.toUpperCase()} view</dt>
              <dd>{projected.map((value) => value.toFixed(3)).join(' · ')}</dd>
            </div>
          </dl>
          <p className="color-details-note">
            View coordinates are normalized for this visualization.
          </p>
          <section className="color-details-source" aria-labelledby="color-source-heading">
            <h3 id="color-source-heading">Where this record comes from</h3>
            <p>{color.catalog.description}</p>
            <dl>
              <div>
                <dt>Catalog</dt>
                <dd>{color.catalog.label}</dd>
              </div>
              <div>
                <dt>Original color space</dt>
                <dd>{color.originalSpace}</dd>
              </div>
              <div>
                <dt>Dataset license</dt>
                <dd>{color.catalog.license}</dd>
              </div>
              {color.catalog.attribution && (
                <div>
                  <dt>Attribution</dt>
                  <dd>{color.catalog.attribution}</dd>
                </div>
              )}
            </dl>
            <p className="color-details-note">
              The catalog does not record the historical origin of this individual name.
            </p>
            <p className="color-details-links">
              <a href={color.catalog.sourceUrl} target="_blank" rel="noreferrer">
                Explore source ↗
              </a>
              {color.catalog.datasetUrl && (
                <>
                  {' '}
                  ·{' '}
                  <a href={color.catalog.datasetUrl} target="_blank" rel="noreferrer">
                    Dataset ↗
                  </a>
                </>
              )}
            </p>
          </section>
          {matchingNames.length > 0 && (
            <section className="color-details-matches">
              <h3>Other records with this exact hex value</h3>
              <p>
                {matchingNames
                  .slice(0, 8)
                  .map((record) => `${record.name} (${record.catalog.label})`)
                  .join(' · ')}
                {matchingNames.length > 8 && ` · +${matchingNames.length - 8} more`}
              </p>
            </section>
          )}
        </div>
        <div className="color-details-actions">
          <button type="button" onClick={onView}>
            Find in color space
          </button>
          <button type="button" onClick={onRandom}>
            Random color
          </button>
        </div>
      </div>
    </dialog>
  )
}
