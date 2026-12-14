#!/usr/bin/env python3
"""The CSS check on edit (Q-538 (a), W-198): in every tracked .css file, outside a token's own
definition (`--name: …`) and comments, count
  px    a raw length in px (0 and 1px hairlines aside): a size belongs to a token;
  hex   a raw colour (#abc, #aabbcc…): a colour belongs to a token;
  font  a font-size under 12 px (the floor for text on his 360 px phone).
Per file and kind, against scripts/css-baseline.json: a count may only shrink.

  python3 scripts/css-check.py            check every file (lint, CI)
  python3 scripts/css-check.py <file>…    check those (the post-edit guard)
  python3 scripts/css-check.py --save     write today's counts (only after a cut)
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASELINE = ROOT / "scripts/css-baseline.json"
TOKEN_DEF = re.compile(r"^\s*--[\w-]+\s*:")
PX = re.compile(r"(?<![\w.-])(\d+(?:\.\d+)?)px\b")
HEX = re.compile(r"(?<![\w&])#[0-9a-fA-F]{3,8}\b")
FONT = re.compile(r"font(?:-size)?\s*:[^;]*?(?<![\w.-])(\d+(?:\.\d+)?)px")


def counts(text: str) -> dict:
    text = re.sub(r"/\*.*?\*/", lambda m: "\n" * m.group(0).count("\n"), text, flags=re.S)
    c = {"px": 0, "hex": 0, "font": 0}
    for line in text.splitlines():
        if TOKEN_DEF.match(line):
            continue
        c["px"] += sum(1 for m in PX.finditer(line) if float(m[1]) > 1)
        c["hex"] += len(HEX.findall(line))
        c["font"] += sum(1 for m in FONT.finditer(line) if float(m[1]) < 12)
    return c


def tracked() -> list[str]:
    out = subprocess.run(["git", "ls-files", "*.css"], cwd=ROOT, capture_output=True, text=True).stdout
    return [f for f in out.split() if f]


def main() -> int:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    files = [str(Path(a).resolve().relative_to(ROOT)) if Path(a).is_absolute() else a for a in args] or tracked()
    now = {f: counts((ROOT / f).read_text(encoding="utf-8")) for f in files if (ROOT / f).exists()}
    if "--save" in sys.argv:
        BASELINE.write_text(json.dumps(now, indent=2, sort_keys=True) + "\n", encoding="utf-8")
        print(f"css-check: baseline saved for {len(now)} files")
        return 0
    base = json.loads(BASELINE.read_text(encoding="utf-8")) if BASELINE.exists() else {}
    bad = []
    for f, c in now.items():
        was = base.get(f, {"px": 0, "hex": 0, "font": 0})
        for k, n in c.items():
            if n > was.get(k, 0):
                bad.append(f"{f}: {k} {n} > {was.get(k, 0)} (use a token from tokens.css; Q-538 (a))")
    for line in bad:
        print("css-check: " + line, file=sys.stderr)
    if not bad:
        print(f"css-check: {len(now)} files, none grew")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
