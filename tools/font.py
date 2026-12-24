"""Turns the glyph tables of src/render/glyphs.ts into src/ui/font/zifiri.woff2.

    python3 tools/font.py            (needs: pip install fonttools brotli)

The canvas draws its letters from the same tables, so the interface and the picture always share one typeface.
One dot is 100 units and an em is ten dots: at a font size of 10, 20 or 30 px a dot is exactly 1, 2 or 3 pixels.
"""

import re
import sys
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "src/render/glyphs.ts"
TARGET = ROOT / "src/ui/font/zifiri.woff2"

DOT = 100
ROWS = 11
BASELINE = 9
# Seconds from 1904 to the start of 2026. A fixed date gives the same file every time.
DATE = 3850070400

MISSING = ["....", "....", "####", "#..#", "#..#", "#..#", "#..#", "#..#", "####", "....", "...."]
# Typed by hand or by a translation tool where the tables have their plain sister.
ALIASES = {"\u00a0": " ", "\u202f": " ", "\u2009": " ", "\u2011": "-", "\u2212": "–", "\u2014": "–", "\u2018": "’"}

ENTRY = re.compile(r"""^\s*(?:'((?:\\.|[^'\\])+)'|"([^"]+)"|([^\s:'"]+)):\s*'([.#/]+)',?\s*$""")


def read_tables(text: str) -> dict[str, list[str]]:
    """Every glyph as eleven rows of '.' and '#', all of the same length."""
    glyphs: dict[str, list[str]] = {}
    for name, high in (("BASE_GLYPHS", 7), ("TALL_GLYPHS", ROWS)):
        body = re.search(rf"const {name}[^=]*= \{{\n(.*?)\n\}};", text, re.S)
        if not body:
            sys.exit(f"{SOURCE}: no table called {name}")
        for line in body.group(1).splitlines():
            if not line.strip() or line.strip().startswith("//"):
                continue
            hit = ENTRY.match(line)
            if not hit:
                sys.exit(f"{SOURCE}: cannot read {line.strip()}")
            key = re.sub(r"\\(.)", r"\1", hit[1] or hit[2] or hit[3])
            rows = hit[4].split("/")
            if len(key) != 1 or len(rows) != high:
                sys.exit(f"{SOURCE}: {key!r} has {len(rows)} rows instead of {high}")
            if high == 7:
                rows = ["", "", *rows, "", ""]
            width = max(map(len, rows))
            glyphs[key] = [r.ljust(width, ".") for r in rows]
    return glyphs


def outline(rows: list[str]) -> list[list[tuple[int, int]]]:
    """The borders of the inked area as closed lines, ink always on the right hand.

    Tracing the whole shape instead of drawing one square per dot leaves no seams at odd sizes.
    """
    ink = {(x, y) for y, row in enumerate(rows) for x, c in enumerate(row) if c == "#"}
    steps: dict[tuple[int, int], list[tuple[int, int]]] = {}
    for x, y in ink:
        if (x, y - 1) not in ink:
            steps.setdefault((x, y), []).append((x + 1, y))
        if (x + 1, y) not in ink:
            steps.setdefault((x + 1, y), []).append((x + 1, y + 1))
        if (x, y + 1) not in ink:
            steps.setdefault((x + 1, y + 1), []).append((x, y + 1))
        if (x - 1, y) not in ink:
            steps.setdefault((x, y + 1), []).append((x, y))
    lines = []
    while steps:
        start = min(steps)
        line = [start]
        at, came = start, None
        while True:
            ways = steps[at]
            # Where two dots only touch at a corner, turning right keeps each of them whole.
            if came and len(ways) > 1:
                right = (at[0] - came[1], at[1] + came[0])
                go = right if right in ways else ways[0]
            else:
                go = ways[0]
            ways.remove(go)
            if not ways:
                del steps[at]
            came = (go[0] - at[0], go[1] - at[1])
            at = go
            if at == start:
                break
            line.append(at)
        corners = [
            p
            for i, p in enumerate(line)
            if (p[0] - line[i - 1][0] == 0) != (line[(i + 1) % len(line)][0] - p[0] == 0)
        ]
        lines.append(corners)
    return lines


def draw(rows: list[str]):
    pen = TTGlyphPen(None)
    for line in outline(rows):
        points = [(x * DOT, (BASELINE - y) * DOT) for x, y in line]
        pen.moveTo(points[0])
        for p in points[1:]:
            pen.lineTo(p)
        pen.closePath()
    return pen.glyph()


def main() -> None:
    tables = read_tables(SOURCE.read_text(encoding="utf-8"))
    names = {c: f"u{ord(c):04X}" for c in sorted(tables)}
    order = [".notdef", *names.values()]
    shapes = {".notdef": MISSING, **{names[c]: rows for c, rows in tables.items()}}
    cmap = {ord(c): n for c, n in names.items()}
    cmap.update({ord(c): names[to] for c, to in ALIASES.items() if c not in tables})

    fb = FontBuilder(DOT * 10, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(cmap)
    drawn = {n: draw(rows) for n, rows in shapes.items()}
    fb.setupGlyf(drawn)
    fb.setupHorizontalMetrics(
        {n: ((len(rows[0]) + 1) * DOT, getattr(drawn[n], "xMin", 0)) for n, rows in shapes.items()}
    )
    up, down = BASELINE * DOT, (ROWS - BASELINE) * DOT
    fb.setupHorizontalHeader(ascent=up, descent=-down, lineGap=0)
    fb.setupNameTable(
        {
            "familyName": "Zifiri",
            "styleName": "Regular",
            "uniqueFontIdentifier": "Zifiri Regular 1.0",
            "fullName": "Zifiri",
            "psName": "Zifiri-Regular",
            "version": "Version 1.0",
            "copyright": "Copyright 2026 Metehan Ulusoy",
            "licenseDescription": "MIT License",
            "licenseInfoURL": "https://github.com/metehanulusoy/zifiri/blob/main/LICENSE",
        }
    )
    fb.setupOS2(
        sTypoAscender=up,
        sTypoDescender=-down,
        sTypoLineGap=0,
        usWinAscent=up,
        usWinDescent=down,
        sxHeight=5 * DOT,
        sCapHeight=7 * DOT,
        # Regular, and line heights from the typographic numbers on every system.
        fsSelection=0b1100_0000,
        version=4,
        achVendID="    ",
        fsType=0,
    )
    fb.setupPost(keepGlyphNames=False, underlinePosition=-DOT, underlineThickness=DOT)
    fb.updateHead(created=DATE, modified=DATE, fontRevision=1.0)
    fb.font.flavor = "woff2"
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    fb.save(TARGET)
    print(f"{TARGET.relative_to(ROOT)}: {len(tables)} glyphs, {TARGET.stat().st_size} bytes")


if __name__ == "__main__":
    main()
