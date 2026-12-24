#!/usr/bin/env python3
"""
floors.py -- the floor's ledger (`.claude/rules/floors.md`; his W-183, W-185, W-186).

Every page, route and server action of the app has a row in `scripts/floors.json`: «for
everything» is counted from the code, never from what was measured. `check.py` runs `check`.

    python3 scripts/floors.py          # «N of M» by state
    python3 scripts/floors.py --sync   # add a row (unmeasured) per new item, drop the gone ones
    python3 scripts/floors.py --stale  # the rows whose files changed after their number, and since when

A row's state:
  unmeasured  no number yet; their count may only shrink (`unmeasured_max`)
  open        measured, above its bound: says `now`, `bound`, `by`, `next` (the cut)
  none        measured at its bound: says `now`, `bound`, `by`
  his choice  a gap he accepted: as open, and `q` (the Q-nn he answered)
A number is of its day (W-242): a row is «stale since <sha>» when a file it runs through (what its
own file imports, all the way down; no test, no type) changed after the code it was measured on: the
sha a run names in `runs`, else the day `by` says. A mark, never an error: it says measure again.
A page's row may say `seen`: the medians the app timed by itself in use (`floors/seen.mjs`).
`bound` is a key of the ledger's `bounds`: premises and a conclusion, for any design.
"""
import datetime
import json
import re
import subprocess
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


IMPORT = re.compile(r"""^\s*(?:import|export)\s+(type\b)?[^;"']*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)""", re.M)
ALIAS = {"@/": "shells/web/src/", "@lifeos/core/": "packages/core/src/", "@lifeos/app/": "packages/app/src/",
         "@lifeos/kit": "packages/kit/src/index"}
DAYS = re.compile(r"(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)")


def imports(root, file, seen):
    """The repo's files `file` imports, one step; `seen` keeps each file's answer."""
    if file not in seen:
        out = set()
        for m in IMPORT.finditer((root / file).read_text(encoding="utf-8")):
            name = m[2] or m[3]
            if m[1]:
                continue
            for alias, to in ALIAS.items():
                if name.startswith(alias):
                    base = root / (to + name[len(alias):])
                    break
            else:
                if not name.startswith("."):
                    continue
                base = root / file.parent / name
            for f in (base, Path(f"{base}.ts"), Path(f"{base}.tsx"), base / "index.ts", base / "index.tsx"):
                if f.is_file() and f.suffix in (".ts", ".tsx"):
                    out.add(f.resolve().relative_to(root))
                    break
        seen[file] = out
    return seen[file]


def own_files(root, key):
    """The file a row's item is written in; for a page, the layouts above it too."""
    kind, name = key.split(":", 1)
    if kind == "action":
        return [Path(name.rsplit("#", 1)[0])]
    app = root / "shells/web/src/app"
    found = [f for f in app.rglob("page.tsx" if kind == "page" else "route.ts") if route_of(app, f) == name]
    if kind == "page":
        found += [p / "layout.tsx" for f in found[:] for p in f.parents
                  if p.is_relative_to(app) and (p / "layout.tsx").is_file()]
    return [f.relative_to(root) for f in found]


def through(root, key, seen):
    """Every file the item runs through."""
    todo, done = own_files(root, key), set()
    while todo:
        f = todo.pop()
        if f not in done:
            done.add(f)
            todo += imports(root, f, seen)
    return {f.as_posix() for f in done}


def git(root, *args):
    return subprocess.run(["git", "-C", str(root), *args], capture_output=True, text=True, check=True).stdout


def measured_at(root, row, runs):
    """The commit a row's number was taken on: its run's sha, else main at the end of the day it names."""
    by = row.get("by", "")
    run = next((text for name, text in runs.items() if f"`{name}`" in by), None)
    sha = run and re.search(r"code ([0-9a-f]{7,40})", run)
    if sha:
        return sha[1]
    day = DAYS.search(by)
    if not day:
        return None
    d = datetime.datetime.strptime(f"{day[1]} {day[2]} {datetime.date.today().year}", "%d %b %Y").date()
    if d > datetime.date.today():   # «28 Dec», read in January
        d = d.replace(year=d.year - 1)
    return git(root, "log", "-1", "--format=%h", f"--until={d} 23:59").strip() or None


def stale(root, ledger):
    """[(row, the first commit after its number that changed a file it runs through, how many files)]."""
    seen, since, out = {}, {}, []
    for key, row in ledger["rows"].items():
        at = None if row.get("state") == "unmeasured" else measured_at(root, row, ledger.get("runs", {}))
        if not at:
            continue
        if at not in since:   # file -> the first commit after `at` that changed it (the log runs from the newest)
            since[at], sha = {}, None
            for line in git(root, "-c", "core.quotepath=off", "log", "--format=@%h", "--name-only", f"{at}..HEAD").splitlines():
                if line.startswith("@"):
                    sha = line[1:]
                elif line:
                    since[at][line] = (sha, len(since[at]))
        hit = through(root, key, seen) & since[at].keys()
        if hit:
            out.append((key, max((since[at][f] for f in hit), key=lambda s: s[1])[0], len(hit)))
    return out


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
    old = stale(root, ledger)
    if "--stale" in sys.argv:
        for key, sha, n in old:
            print(f"{key}: stale since {sha} ({n} of its files)")
    print(f"{len(old)} stale: a file they run through changed after their number (`--stale` names them)")


if __name__ == "__main__":
    main()
