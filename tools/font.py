#!/usr/bin/env python3
"""The game's own font (customer's choice 2026-12-02: Nunito, OFL): makes public/fonts/ from the upstream files.

    pip install fonttools brotli
    python3 tools/font.py <folder>

<folder> holds the upstream files as google/fonts gives them (each checked by its SHA-256 below):
    ofl/nunito/Nunito[wght].ttf                         -> public/fonts/nunito.woff2    the text: Latin, Cyrillic of
                                                                                         Ukrainian and Russian, signs
    ofl/notosansmath/NotoSansMath-Regular.ttf           -> public/fonts/symbols-math.woff2   seven signs Nunito lacks
    ofl/notosanssymbols2/NotoSansSymbols2-Regular.ttf   -> public/fonts/symbols-2.woff2      the cross, erase and done
Each output is a subset of its font, nothing else changed (the variable axis of Nunito whole: the game asks for 400 to
900). None of the three licences names a Reserved Font Name, so the subsets keep their names. The licences lie next
to the files (public/fonts/OFL-*.txt) and in CREDITS.md. src/style.css declares the three as one family "Nunito",
the two of the signs with their unicode-range. src/core/font.test.ts holds every sign the game writes to these files.
The run is the same on every machine: the same inputs give the same bytes (the dates of the upstream fonts are kept).
"""
import hashlib
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'fonts'

SOURCES = {
    'Nunito[wght].ttf': 'bb55a5ca5c2042335b3991af27c4d0705d0ef41cac6164ac737fd8f2a1e85207',
    'NotoSansMath-Regular.ttf': '3f495fe933c06786e4d5f6d86b8ee70b6753a68ee3b9d87528726de0f6e2c47d',
    'NotoSansSymbols2-Regular.ttf': '7d5fb73b7ca67a6798101741f5d280a3d016a56a197afcd4199dbb57b4b82a21',
}

# The text of the game: Basic Latin and Latin-1 (English of Season 2, the name a child types), the Cyrillic of
# Ukrainian and Russian with Ґґ, the apostrophe ʼ (U+02BC), dashes, quotes, the ellipsis, №, ™, the minus.
NUNITO_RANGES = [(0x20, 0x7E), (0xA0, 0xFF), (0x2BC, 0x2BC), (0x400, 0x45F), (0x490, 0x491), (0x2010, 0x2027),
                 (0x2030, 0x203A), (0x2116, 0x2116), (0x2122, 0x2122), (0x2212, 0x2212)]
# The signs Nunito lacks (customer 2026-12-02: «Взять эти восемь знаков из шрифта Noto»; and 2026-12-06, «2 - ок» to
# the plan of Season 3: the numbers to 100 with the keys ⌫ and ✓ of the panel of digits, LEARN-29).
SIGNS = {
    'symbols-math.woff2': ('NotoSansMath-Regular.ttf', '○→⇄▲●▼↻'),
    'symbols-2.woff2': ('NotoSansSymbols2-Regular.ttf', '✕⌫✓'),
}


def cut(src: Path, unicodes: list[int], out: Path) -> None:
    font = TTFont(src, recalcTimestamp=False)   # the date of the upstream font: the same bytes on every run
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.layout_features = ['*']
    opts.drop_tables += ['MATH']
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=unicodes)
    sub.subset(font)
    missing = [u for u in unicodes if u not in font.getBestCmap() and not (0x80 <= u <= 0x9F)]
    font.flavor = 'woff2'
    font.save(out)
    print(f'{out.relative_to(ROOT)}: {out.stat().st_size} bytes, {len(font.getBestCmap())} signs'
          + (f', not in {src.name}: {" ".join(f"U+{u:04X}" for u in missing)}' if missing else ''))


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    folder = Path(sys.argv[1])
    for name, want in SOURCES.items():
        path = folder / name
        if not path.exists():
            print(f'no {path}')
            return 2
        got = hashlib.sha256(path.read_bytes()).hexdigest()
        if got != want:
            print(f'{path}: SHA-256 {got}, expected {want} - another version of the font')
            return 2
    OUT.mkdir(parents=True, exist_ok=True)
    text = [u for a, b in NUNITO_RANGES for u in range(a, b + 1)]
    cut(folder / 'Nunito[wght].ttf', text, OUT / 'nunito.woff2')
    for out, (src, signs) in SIGNS.items():
        cut(folder / src, [ord(c) for c in signs], OUT / out)
    return 0


if __name__ == '__main__':
    sys.exit(main())
