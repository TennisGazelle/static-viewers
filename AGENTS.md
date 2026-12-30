# Agent onboarding — static-viewers

React + Vite SPA hosting standalone viewer pages. Read this file, then the **one** spoke your task touches.

**Harness stubs** (thin; all point at this hub + the rules):

| Harness | Stub |
|---------|------|
| Cursor | this file + [`.cursor/rules/`](.cursor/rules/) (auto-loaded) |
| Claude Code | [`CLAUDE.md`](CLAUDE.md) |
| Gemini CLI | [`GEMINI.md`](GEMINI.md) |
| GitHub Copilot | [`.github/copilot-instructions.md`](.github/copilot-instructions.md) |

## Rules

**Index:** [`.cursor/rules/README.md`](.cursor/rules/README.md) — read and apply [`rules.mdc`](.cursor/rules/rules.mdc) on every task (DRY, architecture conventions, no-assumptions policy, model policy, doc sync, licensing).

## Task router

| Your task touches | Read | Code lives in |
|--------------------|------|----------------|
| Adding/editing a viewer page or route | [`docs/ai/architecture.md`](docs/ai/architecture.md#routing) | `src/pages/`, `src/App.tsx` |
| Color Atlas rendering, daily discovery, source details, or datasets | [`docs/ai/architecture.md`](docs/ai/architecture.md#color-atlas) | `src/components/ColorAtlas.tsx`, `ColorDetails.tsx`, `colorDiscovery.ts`, `public/data/color-names/` |
| Spin-ice model, rules, controls, or seeds | [`docs/ai/architecture.md`](docs/ai/architecture.md#spin-ice) | `src/components/SpinIce*`, `src/components/pinwheelModel.ts`, `PinwheelPlayground.*`, `tests/spin-ice-model.test.mjs`, `tests/pinwheel-model.test.mjs` |
| Film timeline maps or data | [`docs/ai/architecture.md`](docs/ai/architecture.md#film-timelines) | `src/components/Timeline*`, `src/components/transitRoutes.ts`, `public/data/{primer,azkaban,tenet}.json` |
| Score player or score pages | [`docs/ai/architecture.md`](docs/ai/architecture.md#scores) | `src/components/ScorePlayer.*`, `src/pages/ScorePage.tsx`, `public/scores/` |
| Score export, MuseScore files or engraving | [`score-export/README.md`](score-export/README.md) | `score-export/`, `.github/workflows/scores.yml` |
| Home cards, share images, or deployment metadata | [`docs/ai/architecture.md`](docs/ai/architecture.md#project-cards-and-sharing) | `src/pages/Home.tsx`, `src/data/viewer-cards.json`, `scripts/` |
| Formatting, verification, or deployment | [`docs/ai/architecture.md`](docs/ai/architecture.md#development-and-verification) | `package.json`, `.prettierrc.json`, `tests/`, `.github/workflows/deploy.yml` |
| Graph rendering / d3-force layout | [`docs/ai/architecture.md`](docs/ai/architecture.md#graphs) | `src/components/*Graph.tsx` |
| Graph data shape/rendering (nodes, links, confidence, dedup) | [`docs/ai/architecture.md`](docs/ai/architecture.md#graphs) | `public/data/*.json` |
| Star Wars catalogue data *content* (which theme, taxonomy, source page) | [`STAR_WARS_DATA_MAPPING.md`](STAR_WARS_DATA_MAPPING.md) | `public/data/star-wars-*.json` |
| Graph node appearance | [`docs/ai/architecture.md`](docs/ai/architecture.md#graphs) | SVG circles and `TYPE_CONFIG` in `src/components/StarWarsGraph.tsx` |
| Source PDFs / reference material | — | `docs/reference/` |
| Repo-wide conventions, licensing, model policy | [`.cursor/rules/rules.mdc`](.cursor/rules/rules.mdc) | — |

## Skills

Reusable cross-tool skills are pinned as the [`ai-skills`](.agents/ai-skills) submodule. Cursor and Codex discover them under [`.agents/skills/`](.agents/skills/); Claude Code reaches the same set through [`.claude/skills`](.claude/skills).

After updating the submodule, rerun `./.agents/ai-skills/scripts/install-into-repo.sh` and commit any changed skill links. Clone with `--recurse-submodules` or run `git submodule update --init` after a plain clone. Neither fetches the large [`webmscore`](score-export/README.md#engine) submodule, which is only needed to read or rebuild the score engine.

## Doc split

| Audience | Location |
|----------|----------|
| Humans | [`README.md`](README.md) |
| Agents (how-to) | this file → [`docs/ai/`](docs/ai/README.md) |

## Quick paths

- Architecture / file map: [`docs/ai/architecture.md`](docs/ai/architecture.md)
- Rules: [`.cursor/rules/rules.mdc`](.cursor/rules/rules.mdc)
- Star Wars catalogue data provenance: [`STAR_WARS_DATA_MAPPING.md`](STAR_WARS_DATA_MAPPING.md)
