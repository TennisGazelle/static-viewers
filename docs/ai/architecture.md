# Architecture

← [`docs/ai/README.md`](./README.md) · rules: [`.cursor/rules/rules.mdc`](../../.cursor/rules/rules.mdc)

## File map

| File | Role | Change here when… |
|------|------|--------------------|
| [`src/main.tsx`](../../src/main.tsx) | React root; applies the initial theme and mounts `<BrowserRouter>` | Changing startup behavior, router type, or adding a global provider |
| [`src/App.tsx`](../../src/App.tsx) | Route table and global theme control | Adding, removing, or renaming a page's route, or changing the app shell |
| [`src/theme.ts`](../../src/theme.ts) | Light/dark preference initialization, application, and persistence | Changing theme behavior or storage |
| [`src/components/ThemeToggle.tsx`](../../src/components/ThemeToggle.tsx) | Persistent light/dark toggle | Changing the theme control's behavior or label |
| [`src/pages/Home.tsx`](../../src/pages/Home.tsx) | Landing page; groups viewer, live-project and GitHub preview cards, with a support link in the footer | Adding a viewer page or updating project links |
| [`src/pages/ColorAtlasPage.tsx`](../../src/pages/ColorAtlasPage.tsx) | Named-color space viewer shell | Color Atlas layout/copy |
| [`src/components/ColorAtlas.tsx`](../../src/components/ColorAtlas.tsx), [`ColorDetails.tsx`](../../src/components/ColorDetails.tsx), [`colorDiscovery.ts`](../../src/components/colorDiscovery.ts) | Color-space rendering, selection, daily/random discovery and source details | Color Atlas rendering/interactions; run [`color-discovery.test.mjs`](../../tests/color-discovery.test.mjs) |
| [`public/data/color-names/manifest.json`](../../public/data/color-names/manifest.json) and [`color-names.json`](../../public/data/color-names.json) | Color-source shards and CSS seed | Adding licensed/public color-name sources; follow [`color-atlas-vision.md`](./color-atlas-vision.md) source policy |
| [`src/pages/SpinIcePage.tsx`](../../src/pages/SpinIcePage.tsx), [`SpinIce.tsx`](../../src/components/SpinIce.tsx), [`SpinIce.css`](../../src/components/SpinIce.css) | Spin-ice page, projected canvas and controls | Changing the display or interactions |
| [`spinIceModel.ts`](../../src/components/spinIceModel.ts), [`spinIceRule.ts`](../../src/components/spinIceRule.ts) | Lattice, frame updates, seeds and rule parser | Changing model or rule semantics; run [`spin-ice-model.test.mjs`](../../tests/spin-ice-model.test.mjs) |
| [`src/pages/FilmTimelines.tsx`](../../src/pages/FilmTimelines.tsx), [`TimelineGraph.tsx`](../../src/components/TimelineGraph.tsx), [`transitRoutes.ts`](../../src/components/transitRoutes.ts) | Film selector and deterministic transit-style maps | Changing timeline rendering, routing or interaction |
| [`public/data/primer.json`](../../public/data/primer.json), [`azkaban.json`](../../public/data/azkaban.json), [`tenet.json`](../../public/data/tenet.json) | Film timeline events and paths | Editing a reconstruction; run [`film-timelines.test.mjs`](../../tests/film-timelines.test.mjs) |
| [`src/data/viewer-cards.json`](../../src/data/viewer-cards.json), [`scripts/make_cards.py`](../../scripts/make_cards.py), [`scripts/build_share_pages.mjs`](../../scripts/build_share_pages.mjs) | Viewer-card manifest, image generation and share metadata | Adding or updating a viewer and its previews; run [`share-cards.test.mjs`](../../tests/share-cards.test.mjs) after building |
| [`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml) | GitHub Pages build, 404 fallback, deploy and release | Changing delivery or build configuration |
| [`src/pages/Bennu.tsx`](../../src/pages/Bennu.tsx), [`ScorePlayer.tsx`](../../src/components/ScorePlayer.tsx), [`ScorePlayer.css`](../../src/components/ScorePlayer.css) | Score page and reusable score player | Changing score display or playback; adding another score |
| [`public/scores/`](../../public/scores/) | Per-score page SVGs, audio and `score.json` | Re-exporting or adding a score |
| [`src/pages/StarWarsMusicalThemes.tsx`](../../src/pages/StarWarsMusicalThemes.tsx) | Star Wars viewer page | That page's layout/copy |
| [`src/pages/OppenheimerPlotMap.tsx`](../../src/pages/OppenheimerPlotMap.tsx) | Oppenheimer viewer page | That page's layout/copy |
| [`src/components/StarWarsGraph.tsx`](../../src/components/StarWarsGraph.tsx) | Observable-style D3 force graph, controls, and coordinated catalogue tables | Graph layout, interactions, visual type mappings, table columns, or loaded data shards |
| [`public/data/star-wars-*.json`](../../public/data) (12 shards — see `DATA_FILES` in `StarWarsGraph.tsx`) | Graph topology and catalogue-derived records, fetched and merged at runtime | Adding/editing nodes, links, census counts, or confidence values. For *what* to add/how it maps to the source catalogue, see [`STAR_WARS_DATA_MAPPING.md`](../../STAR_WARS_DATA_MAPPING.md) |
| [`src/index.css`](../../src/index.css) | Black-and-gold theme tokens, global base styles, and shared `.viewer-page` shell | Site-wide styles or viewer presentation |
| [`docs/reference/`](../../docs/reference/) | Source PDFs (Oppenheimer screenplay, Star Wars catalogue) | Adding reference material |

## Routing

Routes are `<Route path=".." element={<Page />} />` entries in [`src/App.tsx`](../../src/App.tsx), rendered inside the `<BrowserRouter>` from [`src/main.tsx`](../../src/main.tsx). To add a page: create `src/pages/<Name>.tsx`, add its `<Route>`, and add its card to [`src/data/viewer-cards.json`](../../src/data/viewer-cards.json); the home page and share build read that manifest.

The production build creates a static `index.html` for each manifest route with route-specific share metadata. [`deploy.yml`](../../.github/workflows/deploy.yml) also copies the home `dist/index.html` to `dist/404.html` as a fallback for other SPA paths; GitHub Pages has no server-side SPA fallback.

## Theme

The site uses one black-and-gold theme family with explicit light and dark modes. `App.tsx` owns the mode so the toggle remains available across routes; `src/theme.ts` initializes it from local storage or the operating-system preference and applies `data-theme` to the root element. Shared semantic CSS tokens in `src/index.css` style the home page and both viewer shells. Viewer-specific colors are reserved for data categories and timeline branches, where color carries meaning.

## Color Atlas

`ColorAtlas.tsx` owns the current projected 3D renderer and color-space transforms. Named records are loaded from `public/data/color-names/manifest.json` and its source-specific shards (plus the original CSS seed); the source value remains canonical and alternate coordinates are derived at runtime. Asset URLs use Vite's `BASE_URL` so GitHub Pages subpath deployment works. Current selectable spaces are RGB, HSL, XYZ, CIELAB, LCH, OKLab, and OKLCH.

Pointer dragging rotates the projected space. Projected point positions are retained for hover hit-testing; the tooltip reports name, swatch, hex, active-space coordinates, and source. The sidebar provides the non-pointer path for selection and inspection.

The daily pick is deterministic for a UTC calendar day and current manifest/catalog order; it updates at midnight UTC and when a backgrounded page becomes visible. Random picks draw from the full catalog and avoid an immediate repeat when possible. The initial selection is the daily color; using either control selects a color and opens a native detail dialog. The dialog presents values, source metadata from the manifest, same-hex records, and links to the source; it does not claim a name's history when the dataset does not provide it. Selecting a color draws its marker and label on top of the canvas even if a search excludes that entry. The unselected canvas scene is cached and reused when only the selection changes; filter, view, rotation, size and pixel-ratio changes invalidate it. “Find in color space” closes the dialog and moves focus to the highlighted view. The dialog is keyboard accessible and Escape closes it. A catalog update or reordering can change which color is assigned to a given day. Test the date and random-index rules with `node --test tests/color-discovery.test.mjs` on Node with native TypeScript stripping, such as Node 24.

The current canvas renderer is a framework, not the final geometry. As the atlas grows, cylindrical/polar spaces should receive appropriate geometry and dense point clouds may require WebGL/WebGPU rendering. Data-source and licensing decisions belong in [`color-atlas-vision.md`](./color-atlas-vision.md), not implicit code comments.

## Graphs

`StarWarsGraph.tsx` adapts Observable's force-directed graph component pattern to React:

1. Fetch source-aligned JSON shards from `public/data/`. Merge nodes by `id` and links by `source|target|kind|label`; merge duplicate node properties rather than replacing the earlier record wholesale.
2. Expand compact Appendix 3 `census` records into `used-in-count` edges between each parent leitmotif family and each Skywalker Saga film where it occurs. The edge retains `statementCount` and `sourcePage`; its stroke width uses the square root of the count so large values remain legible.
3. React owns fetched data, filters, search, hover/pin state, the inspector, and semantic HTML tables. A D3 effect owns the SVG graph layer: cloned simulation data, `forceLink`, `forceManyBody`, `forceCenter`, a warm-start `forceRadial` (seeded on a circle, strength eases off as alpha cools), `forceCollide`, node/link joins, tick updates, zoom, and drag. The stage is full-bleed (`100svh`) behind an overlaid toolbar, similar to the [d3-force](https://d3js.org/d3-force) docs hero.
4. A `ResizeObserver` makes the viewBox responsive to the full-bleed graph stage’s width and height. Rebuilding after a resize, data-type toggle, or source-data change stops the previous simulation in effect cleanup.
5. Hover or keyboard focus updates shared React state. A small follow-up D3 effect applies active/neighbor/dimmed classes to the SVG while React applies the same active/dimmed state to table rows. Clicking a node or row toggles it in a multi-pin set; a Reset pins control clears the set. On load, only `work` and `leitmotif-family` types are enabled. The canvas is full-bleed behind frosted overlay panes: hero (top-left), and a right sidebar (~20%) with search, type checkboxes, and independently scrolling tables.
6. Visual categories are derived from `kind` plus `category`. `TYPE_CONFIG` is the single source of truth for each category's label, color, and node radius. This lets leitmotif families, components, incidental motifs, set pieces, works, subjects, and analysis remain visually distinct without duplicating presentation colors throughout the JSON.
7. The bottom catalogue is grouped in the same visual-type order as the graph legend. `columnsFor` supplies type-specific columns: films summarize release and census totals, subjects show semantic associations, and musical/analysis rows expose their relevant catalogue metadata.

D3 receives clones because simulations mutate nodes and replace string link endpoints with object references. Never reuse those mutated objects as canonical application data.

## Accessibility and interaction

- Graph nodes are keyboard-focusable buttons. Enter or Space pins a node.
- The SVG has an accessible summary; each node has an `aria-label` and native title.
- Legend controls use `aria-pressed`, and at least one visual type always remains enabled.
- Hover is an enhancement: search, keyboard focus, type toggles, and the complete tables expose the same information without precise pointer movement.

## Spin ice

[`spinIceModel.ts`](../../src/components/spinIceModel.ts) generates a finite corner-sharing tetrahedral lattice; [`SpinIce.tsx`](../../src/components/SpinIce.tsx) renders it on a projected canvas. Shared magnetic moments are stored once, and tetrahedron charges are derived from their current directions. Boundary moments show only the tetrahedron inside the displayed cluster. Glider track, small, large, XL and XXL lattice sizes are available; the glider track is the default. The camera starts close to the lattice with perspective; translucent tetrahedral faces and glowing charge halos distinguish cells from their smaller moment arrows. The page supports mouse and touch-drag orbit, pinch and button zoom, keyboard panning, selection by pointer or list, spin flips and resets, plus a PNG download of the current canvas. If canvas initialization fails, the viewer displays an error with a downloadable text diagnostic. This is an illustrative model rather than a thermodynamic simulation.

Spin-ice seeds and full-lattice frame updates live in `spinIceModel.ts`; `spinIceRule.ts` parses the user-authored condition without executing JavaScript. Playback offers 1×, 2×, 3×, 4×, 8× and 10× update rates; Step evaluates every interior shared spin against the same frame using the six neighboring spins and charges of the adjacent tetrahedra. Allowed flips are applied together if they do not share a tetrahedron; annihilations take priority, with ties varied by a randomly rotated ordering. Spins with sign +1 are called on, relative to the model's fixed local axes. The default permits flips only when they move a single charge to a neutral neighbor or annihilate opposite charges. A case builder generates the same editable DSL text; hand-editing enters custom mode until a dropdown is changed. `self == north` and `self == true` are equivalent local-axis orientation tests, as are `self == south` and `self == false`; `north` and `south` on the left of a comparison retain their charge-count meanings. Boundary spins remain fixed during automatic steps. This exploratory automaton is not a physical dynamics model.

The **How magnets flip** control chooses between that custom automaton and two physical modes, both using the nearest-neighbour spin-ice energy E = 2·J_eff·ΣQ² ([Jaubert & Holdsworth](https://doi.org/10.1038/nphys1227)): making a pair costs 4 J_eff, moving a charge costs 0, annihilating returns 4. `clockStep` offers a flip to one sublattice per frame, in the order `CLOCK_ORDER`, and accepts it when it costs nothing; a tetrahedron holds one spin of each sublattice, so a phase never conflicts. `metropolisSweep` tries random spins one at a time at a chosen temperature, the standard simulation of the real material. The energies are physical in both; the ordered clock is an idealisation, and long-range dipolar forces are omitted.

Glider seeds run on the `TRACK` crystal, a bar along x. Each is a helical string of 4, 8 or 12 flipped magnets with opposite charges at its ends that moves one cubic cell (4 units) per four frames. An offline exhaustive search of single strings up to 12 magnets, for all six cyclic sublattice orders on the balanced background, found this family and no other; orders that do not alternate the two background signs gave none. Gliders need the clock: random order disperses them. No generator can exist under these zero-temperature rules, because energy never increases. Playback loops glider seeds at frame 48. The tests in `spin-ice-model.test.mjs` check exact displacement and both collision outcomes.

### Pinwheel glider tab

`/spin-ice?tab=pinwheel` shows [`PinwheelPlayground.tsx`](../../src/components/PinwheelPlayground.tsx), a separate 2D lattice from [Penty et al. (2025)](https://doi.org/10.1038/s41467-025-62515-1). `SpinIcePage.tsx` owns the tabs and mounts only the active one, so switching tabs resets the other. [`pinwheelModel.ts`](../../src/components/pinwheelModel.ts) is a point-dipole model with long-range forces, unlike the 3D tab: each pulse adds the clock field to the dipolar field from neighbours within 10 spacings, then flips the magnet furthest past its switching threshold until none qualifies. Threshold constants, clock angles (±22°), pulse order (a, A, b, B), the two hardened edge layers and default fields (46 / 40.5 mT, coupling 0.001627) are the paper's; the preprint set (45 / 32.9 mT, 0.0025) also works through `createGrid`'s `alpha`. The paper reports a working snake of length one; in this implementation the shortest is two, at a lower negative field. Preset notes are assertions checked by [`pinwheel-model.test.mjs`](../../tests/pinwheel-model.test.mjs); change them together. `gliderTest` requires the same shape to reappear displaced twice in a row.

## Film timelines

`/film-timelines` offers the Primer, Prisoner of Azkaban, and Tenet reconstructions. [`FilmTimelines.tsx`](../../src/pages/FilmTimelines.tsx) provides the film selector; [`TimelineGraph.tsx`](../../src/components/TimelineGraph.tsx) and [`transitRoutes.ts`](../../src/components/transitRoutes.ts) are adapted from the original Can You Hear Me causality atlas, using deterministic React/SVG positions rather than a force layout. Each `public/data/{primer,azkaban,tenet}.json` supplies its own character colors, lane assignments, events, paths, annotations and jump points. Path arrows follow personal time; reverse and causal paths are dashed or dotted. Map dates and spacing are schematic. JSON is fetched using Vite's base URL. Styles and the SIL OFL Jost fonts are scoped to this page. The page and SVG use light/dark theme tokens, including route color contrast and map backgrounds. On narrow screens, character filters, the key and jump links are grouped behind the Filters & navigation control, while the map remains horizontally scrollable at a readable size. Primer's novel-specific bridge and private story data are excluded.

## Scores

`ScorePlayer` takes a `slug` and loads `public/scores/<slug>/score.json`, which gives the credit, audio filename, page count and aspect ratio, and one entry per measure: zero-based page, bounding box as fractions of the page, and `start`/`end` times in seconds. Measures absent from the recording have no times: they cannot be sought, and the cursor hides while the audio plays material that is not in the score. Pages are `page-1.svg` onward. The cursor and page following derive from the audio element's current time. Clicking a measure seeks to it; scrolling by wheel or touch turns following off until the next seek. Repeats are not handled: each measure is assumed to play once, in order.

The `bennu` assets were exported offline from a MuseScore 4.7.8 file with npm `webmscore` 1.2.1 (built on MuseScore 4.0), which is not a dependency of this site. A working copy was marked as format 4.00 so its page style was honoured and switched from continuous to page view; the title frame, footer and part excerpts were omitted. Audio is the composer's recording, which follows the score's tempo map, so measure times come directly from the score. A replacement `audio.mp3` with different timing needs new times in `score.json`.

## Project cards and sharing

[`src/data/viewer-cards.json`](../../src/data/viewer-cards.json) supplies the viewer titles, routes, descriptions and artwork type used by the homepage, image generator and share-page build. [`scripts/make_cards.py`](../../scripts/make_cards.py) adapts the Cairo-based 1200×630 generator from HexNets; install `scripts/requirements-cards.txt`, then run `npm run cards:generate`. It writes the static viewer and home images to `public/cards/`. HexNets uses its existing project card; the other external projects have blank image areas unless an image is explicitly supplied, and GitHub repositories use GitHub's social-preview images. Failed external images leave an empty card image area.

`npm run build` invokes [`scripts/build_share_pages.mjs`](../../scripts/build_share_pages.mjs) after Vite to create static HTML under each viewer route, including absolute Open Graph and Twitter image URLs. These files load the same SPA and allow GitHub Pages and link-preview crawlers to serve route-specific metadata. The existing 404 fallback remains for other paths. Run `node --test tests/share-cards.test.mjs` after the build to check metadata and image dimensions.

Possible future artwork for blank external cards: Kroutt Bingo could use a bingo grid and dauber; Solve for X could use an equation and puzzle tiles; Piggy Bank could show a pig silhouette and NFC waves; Cookie Jar could use a cookie jar with browser data icons. These are ideas, not existing project artwork.

The Spin Ice toolbar exposes the seed selector, playback, zoom, and a reset that restores the exact loaded seed, including a random seed, without resetting the rule or camera. Supporting controls are arranged in responsive panels below the canvas. Keyboard navigation ignores editable fields.
