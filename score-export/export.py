"""Export MuseScore files to the images and score.json used by the score pages.

    python3 export.py [slug ...]      (default: every folder in sources/)

Needs Python 3.10+, Node 20+ and `npm ci` in this folder. See README.md.
"""

import collections
import json
import re
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCES = HERE / "sources"
PUBLIC = HERE.parent / "public" / "scores"
CARDS = HERE.parent / "src" / "data" / "viewer-cards.json"

UNITS_PER_INCH = 360  # of the engine's positions
STAFF_SPACE_MM = 1.75
STAFF_SPACE = STAFF_SPACE_MM / 25.4 * UNITS_PER_INCH
PAGE_HEIGHT_IN = 25.5
SIDE_MARGIN_IN = 0.3
LAYOUT_WIDTHS_IN = {"narrow": 8, "wide": 21}
RECORDING_TAIL_S = 1  # keeps the last measure active until the audio has ended

# The same for every score, so staves appear at the same size.
STYLE = {
    "Spatium": STAFF_SPACE_MM,
    "concertPitch": 0,
    "hideEmptyStaves": 1,
    "dontHideStavesInFirstSystem": 1,
    "enableVerticalSpread": 0,
    # Further apart than a page is tall, which puts each system on its own page.
    "minSystemDistance": 400,
    "maxSystemDistance": 400,
    "lastSystemFillLimit": 0,
    "minMeasureWidth": 5,
    "showHeader": 0,
    "showFooter": 0,
    "showPageNumber": 0,
    "pageHeight": PAGE_HEIGHT_IN,
    "pageOddLeftMargin": SIDE_MARGIN_IN,
    "pageEvenLeftMargin": SIDE_MARGIN_IN,
    "pageOddTopMargin": 0.6,
    "pageEvenTopMargin": 0.6,
    "pageOddBottomMargin": 0.1,
    "pageEvenBottomMargin": 0.1,
}

# Notation the engine must still hold after loading; it drops what it cannot read silently.
# Accidentals are left out because it redraws them from the keys and spellings.
CHECKED = (
    "Measure Chord Rest Note Tie Tuplet Harmony Tremolo Articulation Arpeggio Glissando "
    "Dynamic Tempo RehearsalMark StaffText SystemText Clef TimeSig Fermata Breath"
).split()


def replace_in(tag, change, text):
    """Apply change to the text of every <tag> element."""
    return re.sub(rf"<{tag}>.*?</{tag}>", lambda m: change(m[0]), text, flags=re.S)


def key_of(element):
    return int(element.findtext("concertKey") or element.findtext("accidental") or 0)


def staff_shifts(score):
    """Each staff's transposition in fifths, and whether it is pitched."""
    shifts, pitched = [], []
    for part in score.findall("Part"):
        instrument = part.find("Instrument")
        diatonic = int(instrument.findtext("transposeDiatonic") or 0)
        chromatic = int(instrument.findtext("transposeChromatic") or 0)
        for _ in part.findall("Staff"):
            shifts.append(-chromatic * 7 + diatonic * 12)
            pitched.append(instrument.find("useDrumset") is None)
    return shifts, pitched


def concert_keys(score, shifts, pitched):
    """Concert key by measure number, taken from the non-transposing staves."""
    keys = {}
    for staff, shift, is_pitched in zip(score.findall("Staff"), shifts, pitched):
        if shift or not is_pitched:
            continue
        for number, measure in enumerate(staff.findall("Measure"), 1):
            for signature in measure.iter("KeySig"):
                key = key_of(signature)
                if keys.setdefault(number, key) != key:
                    raise ValueError(
                        f"Non-transposing staves disagree on the key of measure {number}"
                    )
    return keys


def transpose(text, saved_in_concert_pitch):
    """Give transposing staves their written keys, and written chord symbols if they lack them.

    Notes already carry both spellings. A staff's own key is only trusted when it is the
    concert key or its enharmonic: some sources store wrong ones.
    """
    score = ET.fromstring(text).find("Score")
    shifts, pitched = staff_shifts(score)
    keys = concert_keys(score, shifts, pitched)
    head, *staves = re.split(r"(?=\n    <Staff id=)", text)
    if len(staves) != len(shifts):
        raise ValueError("Unexpected staff layout")

    def written(staff, shift):
        measures = re.split(r"(?=<Measure[ >])", staff)
        for number in range(1, len(measures)):

            def signature(old):
                stored = re.search(r"<(?:concertKey|accidental)>(-?\d+)<", old)
                own = int(stored[1]) if stored else 0
                concert = keys.get(number, 0)
                key = (own if (own - concert) % 12 == 0 else concert) + shift
                key += 12 * ((key < -7) - (key > 7))
                return f"<KeySig><accidental>{key}</accidental></KeySig>"

            def chord_symbol(old):
                return re.sub(
                    r"<(root|bass|base)>(-?\d+)<",
                    lambda m: f"<{m[1]}>{int(m[2]) + shift}<",
                    old,
                )

            measures[number] = replace_in("KeySig", signature, measures[number])
            if saved_in_concert_pitch:
                measures[number] = replace_in("Harmony", chord_symbol, measures[number])
        if keys.get(1, 0) + shift and "<KeySig>" not in measures[1]:
            raise ValueError("A transposing staff has no opening key signature")
        return "".join(measures)

    return head + "".join(written(s, shift) if shift else s for s, shift in zip(staves, shifts))


def to_format_4_0(text):
    """Rename what MuseScore 4.1 and later write differently, and drop the title frame."""

    def harmony(old):
        old = re.sub(r"</?harmonyInfo>|<direction>.*?</direction>", "", old)
        return re.sub(r"<(/?)bass(Case)?>", r"<\1base\2>", old)

    def ornament(old):
        return "<Articulation>" + re.search(r"<subtype>[^<]*</subtype>", old)[0] + "</Articulation>"

    text = re.sub(r'<museScore version="4\.\d+">', '<museScore version="4.00">', text)
    text = text.replace("<layoutMode>line</layoutMode>", "")
    text = replace_in("KeySig", lambda old: old.replace("concertKey>", "accidental>"), text)
    text = replace_in("Harmony", harmony, text)
    text = replace_in("Ornament", ornament, text)
    text = replace_in("VBox", lambda old: "", text)
    text = re.sub(r"<(/?)Tremolo(?:Single|Two)Chord>", r"<\1Tremolo>", text)
    # The 4.0 reader stops at this element and loads an empty score.
    text = re.sub(r"\s*<LastEID>.*?</LastEID>", "", text)
    # The 4.0 reader only knows the capitalised name.
    return text.replace("<spatium>", "<Spatium>").replace("</spatium>", "</Spatium>")


def set_styles(text, styles):
    for name, value in styles.items():
        text, found = re.subn(rf"<{name}>[^<]*", f"<{name}>{value}", text)
        if not found:
            text = text.replace("</Style>", f"  <{name}>{value}</{name}>\n    </Style>")
    return text


def convert(source, target, width):
    """Write a copy of source that webmscore reads completely, in the layout for this width."""
    styles = {**STYLE, "pageWidth": width, "pagePrintableWidth": width - 2 * SIDE_MARGIN_IN}
    with zipfile.ZipFile(source) as old, zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as new:
        concert = b"<concertPitch>1<" in old.read("score_style.mss")
        for name in old.namelist():
            if name.startswith("Excerpts/"):
                continue
            data = old.read(name)
            if name.endswith(".mscx"):
                name, data = "score.mscx", to_format_4_0(transpose(data.decode(), concert)).encode()
            elif name.endswith(".mss"):
                data = set_styles(to_format_4_0(data.decode()), styles).encode()
            elif name.endswith("container.xml"):
                data = re.sub(rb'full-path="[^"]*\.mscx"', b'full-path="score.mscx"', data)
            new.writestr(name, data)


def notation(mscx):
    """Element counts, and every note's pitch and spellings in order."""
    counts, notes = collections.Counter(), []
    for staff in ET.fromstring(mscx).find("Score").findall("Staff"):
        for measure in staff.findall("Measure"):
            for element in measure.iter():
                counts[element.tag] += element.tag in CHECKED
                # The engine may drop signatures without sharps or flats.
                counts["KeySig"] += element.tag == "KeySig" and key_of(element) != 0
                if element.tag == "Note":
                    notes.append([element.findtext(tag) for tag in ("pitch", "tpc", "tpc2")])
    return counts, notes


def check_loaded(converted, loaded):
    with zipfile.ZipFile(converted) as archive:
        before, notes_before = notation(archive.read("score.mscx"))
    after, notes_after = notation(loaded.read_bytes())
    lost = {
        tag: (before[tag], after[tag]) for tag in (*CHECKED, "KeySig") if before[tag] != after[tag]
    }
    if lost or notes_before != notes_after:
        raise ValueError(
            f"The engine changed the notation (before, after): {lost or 'note pitches'}"
        )


def compact(svg):
    svg = re.sub(r"<(title|desc)>.*?</\1>\s*", "", svg, flags=re.S).replace(' class=""', "")
    one_decimal = lambda number: f"{float(number[0]):.1f}".removesuffix(".0")
    return re.sub(r' (d|points)="[^"]*"', lambda m: re.sub(r"\d+\.\d+", one_decimal, m[0]), svg)


def crop(svg, x, y, width, height):
    head = re.search(r"<svg[^>]*>", svg)[0]
    sizes = {"width": width, "height": height}
    new = re.sub(r'viewBox="[^"]+"', f'viewBox="{x:.1f} {y:.1f} {width:.1f} {height:.1f}"', head)
    new = re.sub(
        r' (width|height)="[^"]+"',
        lambda m: f' {m[1]}="{sizes[m[1]] / UNITS_PER_INCH * 96:.1f}"',
        new,
    )
    return svg.replace(head, new, 1)


def export_layout(source, name, width, target):
    """Write one engraving's system images. Returns its score.json entry and engine positions."""
    with tempfile.TemporaryDirectory() as folder:
        work = Path(folder)
        convert(source, work / "converted.mscz", width)
        subprocess.run(["node", HERE / "engine.mjs", work / "converted.mscz", work], check=True)
        check_loaded(work / "converted.mscz", work / "score.mscx")
        positions = json.loads((work / "positions.json").read_text())
        ink = json.loads((work / "ink.json").read_text())
        svgs = [(work / f"{page + 1}.svg").read_text() for page in range(len(ink))]

    page_width, page_height = positions["pageSize"]["width"], positions["pageSize"]["height"]
    if any(box[3] > 0.999 for box in ink):
        raise ValueError(f"A system is taller than the {PAGE_HEIGHT_IN} in page")
    # One left and right edge for all systems keeps the scale constant.
    left = min(box[0] for box in ink) * page_width - 0.8 * STAFF_SPACE
    across = max(box[2] for box in ink) * page_width + 0.8 * STAFF_SPACE - left
    rows = []
    for box in ink:
        top = max(box[1] * page_height - 1.5 * STAFF_SPACE, 0)
        rows.append((top, min(box[3] * page_height + 1.5 * STAFF_SPACE, page_height) - top))

    for old in target.glob(f"{name}-*.svg"):
        old.unlink()
    for number, (svg, (top, height)) in enumerate(zip(svgs, rows), 1):
        cropped = crop(compact(svg), left, top, across, height)
        (target / f"{name}-{number}.svg").write_text(cropped)

    measures = []
    for box in positions["elements"]:
        top, height = rows[box["page"]]
        fractions = (
            (box["x"] - left) / across,
            (box["y"] - top) / height,
            box["sx"] / across,
            box["sy"] / height,
        )
        measures.append([box["page"], *(round(value, 5) for value in fractions)])
    layout = {"systems": [round(across / height, 5) for _, height in rows], "measures": measures}
    return layout, positions


def recording_seconds(path):
    command = "ffprobe -v error -show_entries format=duration -of csv=p=0".split()
    return float(
        subprocess.run([*command, path], check=True, capture_output=True, text=True).stdout
    )


def new_score(slug, positions, target):
    """A first score.json whose measure times follow the score's own tempo markings."""
    card = next((c for c in json.loads(CARDS.read_text()) if c["slug"] == slug), None)
    if card is None:
        raise ValueError(f"Add a card for /{slug} to {CARDS.name} first")
    starts = [round(event["position"] / 1000, 3) for event in positions["events"]]
    ends = [*starts[1:], round(recording_seconds(target / "audio.mp3") + RECORDING_TAIL_S, 3)]
    return {
        "title": card["title"],
        "credit": "Music by Tennis Gazelle",
        "copyright": "© Daniel Lopez (Tennis Gazelle). All rights reserved.",
        "links": [],
        "audio": "audio.mp3",
        "measures": [{"start": start, "end": end} for start, end in zip(starts, ends)],
    }


def export(slug):
    source, target = SOURCES / slug / "score.mscz", PUBLIC / slug
    data = target / "score.json"
    layouts = {}
    for name, width in LAYOUT_WIDTHS_IN.items():
        layouts[name], positions = export_layout(source, name, width, target)
    score = json.loads(data.read_text()) if data.exists() else new_score(slug, positions, target)
    if len(score["measures"]) != len(positions["elements"]):
        raise ValueError(
            "The number of measures changed: delete score.json's measures and re-time it"
        )
    score["layouts"] = layouts
    data.write_text(json.dumps(score, separators=(",", ":"), ensure_ascii=False))
    print(slug, *(f"{name}: {len(layout['systems'])} systems" for name, layout in layouts.items()))


if __name__ == "__main__":
    for slug in sys.argv[1:] or sorted(path.parent.name for path in SOURCES.glob("*/score.mscz")):
        export(slug)
