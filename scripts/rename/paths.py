#!/usr/bin/env python3
"""The folders' map (change 2026-12-13-names-folders, task 4; task 6 reuses it on the docs).

    python3 scripts/rename/paths.py [--write] FILE...

Rewrites every path of a moved folder in the files given, as text:
  src/core/…      -> packages/core/src/…   (also `../src/core/…` in a relative import)
  src/app|features|i18n/… -> shells/web/src/…/…
A path counts only when it starts a path: the character before it is no letter, digit, `/`,
`.` or `-` (so `packages/kit/src/app` is not a match), or it follows `./`, `../` (a relative import) or git's `:/`.
A path that names v1's repository (history) is left: give such a file no more.
Prints each file's count; without --write it changes nothing. A second run finds 0.
"""
import re
import sys
from pathlib import Path

MAP = [
    (r"src/core\b", "packages/core/src"),
    (r"src/app\b", "shells/web/src/app"),
    (r"src/features\b", "shells/web/src/features"),
    (r"src/i18n\b", "shells/web/src/i18n"),
]
START = r"(?:(?<![\w/.-])|(?<=\./)|(?<=:/))"  # `./src`, `../src`, git's `:/src`
RX = [(re.compile(START + old), new) for old, new in MAP]


def rewrite(text: str) -> tuple[str, int]:
    total = 0
    for rx, new in RX:
        text, n = rx.subn(new, text)
        total += n
    return text, total


def main() -> int:
    write = "--write" in sys.argv
    files = [a for a in sys.argv[1:] if a != "--write"]
    grand = 0
    for f in files:
        p = Path(f)
        old = p.read_text(encoding="utf-8")
        new, n = rewrite(old)
        if n:
            print(f"{n:5}  {f}")
            grand += n
            if write:
                p.write_text(new, encoding="utf-8")
    print(f"{grand} paths in {len(files)} files{'' if write else ' (dry run)'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
