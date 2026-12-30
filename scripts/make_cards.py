"""Render 1200x630 project previews, adapted from HexNets devops/card/make_card.py.

Install: python -m pip install -r scripts/requirements-cards.txt
Run: python scripts/make_cards.py
The illustrations are schematic and are not screenshots or exact data plots.
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import cairocffi as cairo

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "cards"
W, H = 1200, 630
BG, INK, SOFT, ACCENT = "#0a111f", "#fafafa", "#d4deeb", "#fca311"


# The color and text helpers, Cairo surface, and radial glow are adapted from
# TennisGazelle/HexNets devops/card/make_card.py.
def rgb(value):
    value = value.lstrip("#")
    return tuple(int(value[i : i + 2], 16) / 255 for i in (0, 2, 4))


def text(c, value, x, y, size, color, bold=False):
    c.select_font_face(
        "Inter",
        cairo.FONT_SLANT_NORMAL,
        cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL,
    )
    c.set_font_size(size)
    c.set_source_rgb(*rgb(color))
    c.move_to(x, y)
    c.show_text(value)


def line(c, points, color, width=5):
    c.set_source_rgb(*rgb(color))
    c.set_line_width(width)
    c.set_line_join(cairo.LINE_JOIN_ROUND)
    c.set_line_cap(cairo.LINE_CAP_ROUND)
    c.move_to(*points[0])
    for point in points[1:]:
        c.line_to(*point)
    c.stroke()


def dot(c, x, y, radius, color):
    c.set_source_rgb(*rgb(color))
    c.arc(x, y, radius, 0, 2 * math.pi)
    c.fill()


def timeline(c):
    for j, (col, coords) in enumerate(
        [
            ("#fca311", [(755, 188), (850, 188), (920, 258), (1050, 258)]),
            ("#67b8fa", [(755, 310), (835, 310), (910, 385), (1050, 385)]),
            ("#e4879e", [(755, 445), (855, 445), (960, 340), (1050, 340)]),
        ]
    ):
        line(c, coords, col, 8)
        for x, y in (coords[0], coords[-1]):
            dot(c, x, y, 13, "#0a111f")
            dot(c, x, y, 9, col)
            dot(c, x, y, 4, BG)


def spin(c):
    vertices = [(900, 150), (745, 390), (1060, 390), (900, 485)]
    for i, j in [(0, 1), (0, 2), (0, 3), (1, 2), (1, 3), (2, 3)]:
        line(c, [vertices[i], vertices[j]], "#7190aa", 5)
    for i, (x, y) in enumerate(vertices):
        dot(c, x, y, 11, "#fca311" if i % 2 else "#67b8fa")
    for x, y, color in [(810, 270, "#fca311"), (980, 270, "#67b8fa"), (900, 390, "#fca311")]:
        dot(c, x, y, 20, color)
        dot(c, x, y, 9, BG)


def color(c):
    colors = ["#ef6253", "#ef9e3c", "#eacb5f", "#50bd8e", "#5ca9e8", "#a184dd"]
    for row in range(4):
        for col in range(6):
            x = 735 + col * 57 + row * 15
            y = 195 + row * 64
            dot(c, x, y, 20, colors[(col + row) % 6])
    line(c, [(737, 483), (1070, 483)], "#d4deeb", 3)


def music(c):
    for y in [220, 260, 300, 340, 380]:
        line(c, [(735, y), (1075, y)], "#60758a", 2)
    for x, y in [(790, 340), (855, 300), (925, 320), (1000, 260)]:
        dot(c, x, y, 12, "#fca311")
        line(c, [(x + 10, y), (x + 10, y - 76)], "#fca311", 5)
    line(c, [(865, 224), (935, 244)], "#fca311", 6)


def plot(c):
    line(c, [(770, 155), (770, 475)], "#e8913a", 8)
    line(c, [(930, 155), (930, 475)], "#91a8c8", 8)
    line(c, [(770, 260), (830, 320), (930, 320)], "#e8913a", 7)
    line(c, [(930, 390), (870, 450), (770, 450)], "#91a8c8", 7)
    for x, y, col in [
        (770, 180, "#e8913a"),
        (770, 260, "#e8913a"),
        (770, 450, "#e8913a"),
        (930, 185, "#91a8c8"),
        (930, 320, "#91a8c8"),
        (930, 390, "#91a8c8"),
    ]:
        dot(c, x, y, 12, col)


def score(c):
    for y in [165, 295, 425]:
        for i in range(5):
            line(c, [(735, y + i * 15), (1085, y + i * 15)], "#60758a", 2)
    line(c, [(735, 165), (735, 485)], "#60758a", 4)
    c.set_source_rgba(*rgb(ACCENT), 0.28)
    c.rectangle(880, 150, 95, 350)
    c.fill()
    for x, y in [
        (790, 210),
        (905, 195),
        (945, 180),
        (1030, 210),
        (800, 340),
        (925, 325),
        (1035, 310),
        (790, 470),
        (910, 455),
        (1020, 440),
    ]:
        dot(c, x, y, 9, SOFT)
        line(c, [(x + 8, y), (x + 8, y - 48)], SOFT, 3)


ART = {
    "timeline": timeline,
    "spin": spin,
    "color": color,
    "music": music,
    "plot": plot,
    "score": score,
}


def render(spec):
    surface = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    c = cairo.Context(surface)
    c.set_source_rgb(*rgb(BG))
    c.paint()
    glow = cairo.RadialGradient(900, 315, 20, 900, 315, 420)
    glow.add_color_stop_rgba(0, *rgb("#b77716"), 0.20)
    glow.add_color_stop_rgba(1, *rgb("#b77716"), 0)
    c.set_source(glow)
    c.paint()
    text(c, "STATIC VIEWERS", 65, 108, 22, ACCENT, True)
    # A measured wrap keeps the longest title legible inside the text column.
    c.select_font_face("Inter", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
    c.set_font_size(60)
    lines = []
    current = ""
    for word in spec["title"].split():
        candidate = (current + " " + word).strip()
        if current and c.text_extents(candidate)[4] > 570:
            lines.append(current)
            current = word
        else:
            current = candidate
    if current:
        lines.append(current)
    for i, value in enumerate(lines):
        text(c, value, 65, 265 + i * 75, 60, INK, True)
    text(c, "Interactive visualization", 65, 480, 25, SOFT)
    text(c, spec.get("site_url", "tennisgazelle.github.io/static-viewers"), 65, 548, 20, ACCENT, True)
    ART[spec["art"]](c)
    surface.write_to_png(str(OUT / (spec["slug"] + ".png")))
    print("wrote", OUT / (spec["slug"] + ".png"))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    specs = json.loads((ROOT / "src/data/viewer-cards.json").read_text())
    render({"slug": "static-viewers", "title": "Static Viewers", "art": "timeline", "site_url": "fun.tennisgazelle.com"})
    for spec in specs:
        render(spec)


if __name__ == "__main__":
    main()
