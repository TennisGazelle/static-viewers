# static-viewers

A React + Vite single-page app hosting standalone visual explainers and exploratory viewers.

**Live site:** https://tennisgazelle.github.io/static-viewers/

## Pages

- [`/film-timelines`](https://tennisgazelle.github.io/static-viewers/film-timelines/) — interactive, spoiler-filled timeline maps for Primer, Harry Potter and the Prisoner of Azkaban, and Tenet
- [`/spin-ice`](https://tennisgazelle.github.io/static-viewers/spin-ice/) — an interactive spin-ice lattice and rule explorer, plus a pinwheel-ice glider playground
- [`/color-atlas`](https://tennisgazelle.github.io/static-viewers/color-atlas) — named colors across mathematical color spaces
- [`/star-wars-musical-themes`](https://tennisgazelle.github.io/static-viewers/star-wars-musical-themes)
- [`/oppenheimer-plot-map`](https://tennisgazelle.github.io/static-viewers/oppenheimer-plot-map)
- [`/bennu`](https://tennisgazelle.github.io/static-viewers/bennu/), [`/beem`](https://tennisgazelle.github.io/static-viewers/beem/), [`/dance-of-the-shadows`](https://tennisgazelle.github.io/static-viewers/dance-of-the-shadows/), [`/the-fox-and-the-balloon`](https://tennisgazelle.github.io/static-viewers/the-fox-and-the-balloon/), [`/logans-memory`](https://tennisgazelle.github.io/static-viewers/logans-memory/), [`/hansons-theme`](https://tennisgazelle.github.io/static-viewers/hansons-theme/), [`/the-mountain-villagers`](https://tennisgazelle.github.io/static-viewers/the-mountain-villagers/) — full scores with synchronized playback

The home page (`/`) groups viewer cards, scores, live projects, and repositories. Viewer share images can be regenerated with `npm run cards:generate` after installing `scripts/requirements-cards.txt`; see [the card guide](docs/ai/architecture.md#project-cards-and-sharing).

Project intent is indexed in [`docs/ai/viewer-visions.md`](./docs/ai/viewer-visions.md). Color Atlas has a dedicated sourcing and product vision in [`docs/ai/color-atlas-vision.md`](./docs/ai/color-atlas-vision.md).

## Development and checks

```sh
npm ci
npm run dev
npm run lint
npm run format:check
npm run build
node --test tests/*.test.mjs
```

Run the tests after the build: the share-card test checks generated files in `dist/`. Tests importing TypeScript directly need a Node version with native type stripping, such as Node 24. The deployment build uses Node 20. Use `npm run format` to apply the checked JavaScript, TypeScript, CSS and HTML formatting. The card generator is formatted with Black at a 100-character line length. The current Pages deployment, fallback, and share metadata are described in [the architecture guide](docs/ai/architecture.md#routing).

The score pages are generated from MuseScore files; see [`score-export/`](score-export/README.md).

## Star Wars musical-theme data

The Star Wars viewer is being populated from Frank Lehman's **Complete Catalogue of the Musical Themes of Star Wars**, revised June 19, 2023.

Canonical catalogue page: https://franklehman.com/starwars/

The source PDF is intentionally treated as the authority for names, taxonomy, relationships, and analytical uncertainty. See [`STAR_WARS_DATA_MAPPING.md`](./STAR_WARS_DATA_MAPPING.md) for the page-by-page translation plan and the conventions future agents should follow when expanding the JSON data under `public/data/`.

The data is split into source-aligned JSON files rather than one giant graph fixture. The viewer currently merges the 62 parent Skywalker Saga leitmotif families, 80 explicit lettered/subcomponent nodes, all 116 numbered incidental motifs, every set-piece theme explicitly named in the catalogue's notable/sampling section, the complete lettered Battle of Hoth case study, and the catalogue's thematic-relationship section. The relationship data includes associative progression nodes, the confirmed/probable/speculative worked examples, the transformation taxonomy, and the ESB associative-tonality tables as structured metadata.

The set-piece section itself is a sampling rather than a claim to enumerate every cue-specific idea in the scores. Likewise, numeric relationship confidence values are visualization weights; Lehman's categorical wording remains authoritative.

The source PDF lives in [`docs/reference/`](./docs/reference/) alongside the Oppenheimer screenplay. Keep the mapping document pointed at the exact revision date because the catalogue is continually revised.

## Oppenheimer plot map

The Oppenheimer viewer is a git-style visualization of the film's non-linear narrative structure, built with [@gitgraph/react](https://gitgraphjs.com/).

The screenplay interleaves two framing timelines—colour (the 1954 AEC security hearing, codenamed "fission") and black-and-white (the 1959 Senate confirmation hearing, codenamed "fusion")—with flashbacks that branch off and merge back. The graph maps this structure:

- **Fission family** (warm amber): the colour timeline and its flashback branches (Cambridge, Europe, Berkeley)
- **Fusion family** (cool steel): the B&W timeline and its flashback branch (IAS)

Commits represent scenes in screenplay order; merges show where flashbacks return to their framing hearing. The source screenplay PDF lives in [`docs/reference/`](./docs/reference/).

## License

Code and other original content are licensed under CC BY-NC 4.0 — see [LICENSE](./LICENSE). The music (compositions, score images and recordings) under `public/scores/` and `score-export/sources/` is **not** covered: all rights reserved — see [public/scores/LICENSE](./public/scores/LICENSE).

## Contributing / agents

Working on this repo with an AI coding agent? Start at [`AGENTS.md`](./AGENTS.md).
