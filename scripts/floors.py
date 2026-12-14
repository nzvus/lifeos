#!/usr/bin/env python3
"""
floors.py -- the floor's ledger (`.claude/rules/floors.md`; his W-183, W-185, W-186).

Every page, route and server action of the app has a row in `scripts/floors.json`: «for
everything» is counted from the code, never from what was measured. `check.py` runs `check`.

    python3 scripts/floors.py          # «N of M» by state
    python3 scripts/floors.py --sync   # add a row (unmeasured) per new item, drop the gone ones

A row's state:
  unmeasured  no number yet; their count may only shrink (`unmeasured_max`)
  open        measured, above its bound: says `now`, `bound`, `by`, `next` (the cut)
  none        measured at its bound: says `now`, `bound`, `by`
  his choice  a gap he accepted: as open, and `q` (the Q-nn he answered)
`bound` is a key of the ledger's `bounds`: premises and a conclusion, for any design.
"""
import json
import re
import sys
from pathlib import Path

LEDGER = "scripts/floors.json"
STATES = {"unmeasured": (), "open": ("now", "bound", "by", "next"),
          "none": ("now", "bound", "by"), "his choice": ("now", "bound", "by", "q")}
ACTION = re.compile(r"^export (?:async )?function (\w+)|^export const (\w+) = (?:async|action)", re.M)
ERR, WARN = "ERROR", "WARN"


def route_of(app, file):
    """`shells/web/src/app/(app)/oggi/[[...day]]/page.tsx` -> `/oggi/[[...day]]` (a group folder is no segment)."""
    parts = [p for p in file.parent.relative_to(app).parts if not (p.startswith("(") and p.endswith(")"))]
    return "/" + "/".join(parts)


def items(root):
    """The ids the code holds now: `page:<route>`, `route:<route>`, `action:<file>#<name>`."""
    found, app, src = set(), root / "shells/web/src/app", root / "shells/web/src"  # actions: the web shell
    if app.exists():
        found |= {f"page:{route_of(app, f)}" for f in app.rglob("page.tsx")}
        found |= {f"route:{route_of(app, f)}" for f in app.rglob("route.ts")}
    for f in sorted(src.rglob("*.ts*")) if src.exists() else []:
        text = f.read_text(encoding="utf-8")
        if re.match(r"""\s*["']use server["']""", text):
            for m in ACTION.finditer(text):
                found.add(f"action:{f.relative_to(root).as_posix()}#{m.group(1) or m.group(2)}")
    return found


def load(root):
    path = root / LEDGER
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


def check(root, _files=None):
    """Findings for check.py: (level, path, line, message)."""
    ledger = load(root)
    if ledger is None:
        return
    rows, bounds, code = ledger.get("rows", {}), ledger.get("bounds", {}), items(root)
    for key in sorted(code - set(rows)):
        yield (ERR, LEDGER, None, f"{key} has no floor row: measure it and add its row (floors.md 4)")
    for key in sorted(set(rows) - code):
        yield (ERR, LEDGER, None, f"{key} is no longer in the code: `floors.py --sync`")
    for key, row in sorted(rows.items()):
        state = row.get("state")
        if state not in STATES:
            yield (ERR, LEDGER, None, f"{key}: state {state!r} is not one of {sorted(STATES)}")
            continue
        for field in STATES[state]:
            if not row.get(field):
                yield (ERR, LEDGER, None, f"{key}: «{state}» says no `{field}` (floors.md 2–3)")
        if row.get("bound") and row["bound"] not in bounds:
            yield (ERR, LEDGER, None, f"{key}: bound {row['bound']!r} is not written in `bounds`")
        if state == "his choice" and not re.fullmatch(r"Q-\d+", row.get("q") or ""):
            yield (ERR, LEDGER, None, f"{key}: «his choice» names the Q-nn he answered, never Claude's pick")
    n = sum(1 for r in rows.values() if r.get("state") == "unmeasured")
    top = ledger.get("unmeasured_max", 0)
    if n > top:
        yield (ERR, LEDGER, None, f"{n} rows unmeasured, the ledger allows {top}: a new page or action comes with its number")
    elif n < top:
        yield (WARN, LEDGER, None, f"{n} rows unmeasured: lower `unmeasured_max` from {top} (it only shrinks)")


def main():
    root = Path(__file__).resolve().parent.parent
    ledger = load(root) or {"about": "", "unmeasured_max": 0, "bounds": {}, "rows": {}}
    code = items(root)
    if "--sync" in sys.argv:
        rows = ledger["rows"]
        for key in sorted(code - set(rows)):
            rows[key] = {"state": "unmeasured"}
            print("added", key)
        for key in sorted(set(rows) - code):
            del rows[key]
            print("dropped", key)
        ledger["rows"] = dict(sorted(rows.items()))
        (root / LEDGER).write_text(json.dumps(ledger, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    by = {}
    for row in ledger["rows"].values():
        by[row.get("state")] = by.get(row.get("state"), 0) + 1
    total = len(code)
    print(f"{total - by.get('unmeasured', 0)} of {total} measured;",
          ", ".join(f"{k} {v}" for k, v in sorted(by.items(), key=lambda kv: str(kv[0]))))


if __name__ == "__main__":
    main()
