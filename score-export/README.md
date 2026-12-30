# Score export

← [Repository](../README.md) · [Score player](../docs/ai/architecture.md#scores)

Turns the composer's MuseScore files into what the score pages load: one SVG per system and the `layouts` in `public/scores/<slug>/score.json`. The site itself does not depend on anything here.

| Path | Contents |
|---|---|
| `sources/<slug>/score.mscz` | MuseScore file, all rights reserved ([notice](../public/scores/LICENSE)) |
| `sources/<slug>/recording.wav` | Lossless recording, stored with Git LFS ([not added yet](#recordings)) |
| `export.py` | Converts a file, runs the engine, checks the result, trims and writes the output |
| `engine.mjs` | Runs `webmscore` on one converted file |
| `webmscore/` | Submodule: source of the engine |

## Engine

[`webmscore`](https://github.com/LibreScore/webmscore) 1.2.1 is LibreScore's WebAssembly build of MuseScore 4.0's engraving code. It is GPL-licensed, used only for this offline step and not shipped with the site. The MuseScore application is not needed.

**Download:** `npm ci` in this folder installs the prebuilt engine from the [npm registry](https://www.npmjs.com/package/webmscore/v/1.2.1) (about 24 MB unpacked), with its checksum in `package-lock.json`. It also installs [`@resvg/resvg-js`](https://github.com/thx/resvg-js), which draws each page to find where the music ends.

**Source:** the submodule is pinned to the `v1.2.1` tag that the npm release was made from. It is a fork of all of MuseScore (about 440 MB checked out) and is only needed to read or rebuild the engine, so ordinary submodule commands skip it. To fetch it:

```bash
git submodule update --init --checkout score-export/webmscore
```

When changing the version, move the npm dependency and the submodule together; CI checks that they match.

## Run

Needs Node 22 or later, Python 3.10 or later, and `ffprobe` (part of FFmpeg) only when adding a score.

```bash
cd score-export
npm ci
python3 export.py            # every score, about a minute
python3 export.py bennu      # one score
```

The output is repeatable, so an unchanged source leaves no diff.

## CI

[`scores.yml`](../.github/workflows/scores.yml) runs when a source, the exporter or a generated file changes. It downloads the engine, regenerates every score and fails if the result differs from what is committed. On failure it uploads the regenerated `public/scores/` as an artifact, so a new `score.mscz` can be pushed without running the export locally: copy the artifact's files into the branch.

## Add or update a score

1. Save the file as `sources/<slug>/score.mscz`.
2. Make the page's audio: `ffmpeg -i recording.wav -b:a 192k public/scores/<slug>/audio.mp3`.
3. For a new score, add its card to [`viewer-cards.json`](../src/data/viewer-cards.json) with `"section": "scores"`, then generate [its image](../docs/ai/architecture.md#project-cards-and-sharing).
4. Run the export. A new `score.json` gets the card's title, the standard credit and measure times from the score's tempo markings. Add any outbound `links` to it.
5. Play the page and check that the highlighted measure matches the sound.

Existing `score.json` text and times are kept. If the number of measures changes, the export stops, because the times no longer fit.

**Measure times.** Every recording except *Dance of the Shadows* follows its score's tempo markings, so the engine's times are correct. *Dance of the Shadows* was mixed to a different tempo map; its times came from a one-off alignment of the recording with a synthesized version, and that alignment is not part of this tool. A recording with different timing needs new `start` and `end` values.

## Engraving

The settings are the constants at the top of `export.py` and are shared by all scores, so staves appear at the same size: every instrument in the first system, only those playing afterwards, transposed (written) pitch, and one system per image. `narrow` has fewer measures per system, for phones. If a larger ensemble does not fit, raise `PAGE_HEIGHT_IN` for all scores. All images in a layout share one left and right edge, which keeps the scale constant.

## Conversion

The engine reads the MuseScore 4.0 format and silently ignores newer elements, so `export.py` works on a copy:

- It renames elements that 4.1 and later write differently, and removes `LastEID`, which makes the engine load an empty score.
- It leaves out the title frame and the part copies (`Excerpts/`).
- It sets each transposing staff's key from the non-transposing staves. The sources of *Beem*, *Logan's Memory* and *Hanson's Theme* store wrong keys on their transposing staves.
- It transposes chord symbols on those staves if the file was saved in concert pitch. Notes already carry both spellings.

After loading, it compares key signatures, element counts and every note's pitch and spelling with the copy, and stops if anything was lost. A future MuseScore version may need new translations in `to_format_4_0`; add any new element to `CHECKED`.

## Sources

The files are as the composer supplied them, except that *Logan's Memory* has a leftover note about a different piece removed from the score and its parts.

### Recordings

The page audio in `public/scores/` was made from lossless WAV files, which are not in the repository yet. Two exceed GitHub's 100 MB limit for ordinary files, so [`.gitattributes`](../.gitattributes) sends `sources/**/*.wav` to [Git LFS](https://git-lfs.com). To add one:

```bash
git lfs install
cp <recording>.wav score-export/sources/<slug>/recording.wav
git add score-export/sources && git commit && git push
```

The export and CI do not need them.
