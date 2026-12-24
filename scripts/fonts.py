"""The kit's fonts, cut to what a phone draws: `python3 scripts/fonts.py <folder of the files as
@fontsource ships them>` writes packages/kit/styles/fonts/ (needs `fonttools` and `brotli`).

Every letter stays: the 227 characters of the «latin» files, so a name in any western European
script still draws. Out: the hints for screens of low density (the text drawn with and without
them was equal, pixel by pixel, at density 1, 2 and 3 in Chrome on Linux) and the features no
style of the kit turns on (fractions).
133.348 bytes to 82.264, the six files (23 Dec 2026).
"""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

OUT = Path(__file__).resolve().parent.parent / "packages/kit/styles/fonts"

for path in sorted(Path(sys.argv[1]).glob("*.woff2")):
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.hinting = False
    opts.layout_features = ["kern", "liga", "ccmp", "locl", "mark", "mkmk", "tnum"]
    opts.name_IDs = ["*"]  # the licence and the authors stay in the file
    opts.notdef_outline = True
    font = TTFont(path)
    letters = set(font.getBestCmap())
    cut = subset.Subsetter(opts)
    cut.populate(unicodes=letters)
    cut.subset(font)
    assert set(font.getBestCmap()) == letters, path.name
    font.flavor = "woff2"
    font.save(OUT / path.name)
    print(path.name, path.stat().st_size, "->", (OUT / path.name).stat().st_size)
