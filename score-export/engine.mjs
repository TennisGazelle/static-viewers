// Runs webmscore on one converted score: node engine.mjs <score.mscz> <output directory>
// Writes N.svg per page, positions.json (measure boxes and times), ink.json (the drawn area
// of each page, as fractions) and score.mscx (what the engine actually loaded).
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'

const INK_PIXELS_PER_INCH = 120
const INK_THRESHOLD = 200

const [, , source, output] = process.argv
const write = (name, data) => writeFileSync(join(output, name), data)

function inkBox(svg, widthInches) {
  const image = new Resvg(svg, {
    background: 'white',
    fitTo: { mode: 'width', value: Math.round(widthInches * INK_PIXELS_PER_INCH) },
    font: { loadSystemFonts: false },
  }).render()
  const { width, height, pixels } = image
  let [left, top, right, bottom] = [width, height, 0, 0]
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4] >= INK_THRESHOLD) continue
      left = Math.min(left, x)
      right = Math.max(right, x + 1)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y + 1)
    }
  }
  if (right === 0) throw new Error('Blank page')
  return [left / width, top / height, right / width, bottom / height]
}

// With these globals present, webmscore takes Node for a browser and fails to load.
delete globalThis.navigator
delete globalThis.fetch
const { default: WebMscore } = await import('webmscore')
await WebMscore.ready
const score = await WebMscore.load('mscz', new Uint8Array(readFileSync(source)), [], true)
write('score.mscx', await score.saveMsc('mscx'))
const saved = await score.savePositions(false)
const positions = typeof saved === 'string' ? JSON.parse(saved) : saved
write('positions.json', JSON.stringify(positions))
const ink = []
for (let page = 0; page < (await score.npages()); page++) {
  const svg = await score.saveSvg(page, true)
  write(`${page + 1}.svg`, svg)
  ink.push(inkBox(svg, positions.pageSize.width / 360))
}
write('ink.json', JSON.stringify(ink))
// The engine keeps the process alive.
process.exit(0)
