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
A number is of its day (W-242): a row is «stale since <sha>» when what it runs changed after the
code it was measured on (the sha a run names in `runs`, else the day `by` says). A mark, never an
error: it says measure again. What it runs is followed by declaration, not by file: the action's own
function, what that names, and so on down; no test, no type, no comment, no space (W-282 (11)). A
changed part that makes more than `SHARED` rows old at once marks none of them: it is said once, as
its file, with how many rows run it. Not followed: a package, the SQL of a migration, a style.
A page's row may say `seen`: the medians the app timed by itself in use (`floors/seen.mjs`).
`bound` is a key of the ledger's `bounds`: premises and a conclusion, for any design.
"""
import collections
import datetime
import json
import os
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


ALIAS = {"@/": "shells/web/src/", "@lifeos/core/": "packages/core/src/", "@lifeos/app/": "packages/app/src/",
         "@lifeos/kit": "packages/kit/src/index"}
DAYS = re.compile(r"(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)")


# Of 167 rows. Of #831 both builds were measured, 17 actions of them: at 15 three of the 8 whose
# statements moved go unmarked, from 16 none, at 30 three of the 9 that did not move are marked too.
SHARED = 20
# a string is kept, a comment goes
COMMENT = re.compile(r"""("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|/\*.*?\*/|(?<![:\\])//[^\n]*""", re.S)
FROM = re.compile(r"""^(import|export)\s+(type\s+(?!,|from\b))?((?:[\w$]+\s*,?\s*)?(?:\{[^}]*\}|\*(?:\s+as\s+[\w$]+)?)?)"""
                  r"""\s*from\s*["']([^"']+)["'];?""", re.M)
BARE = re.compile(r"""^import\s*["']([^"']+)["'];?""", re.M)
LATER = re.compile(r"""import\(\s*["']([^"']+)["']""")
TOP = re.compile(r"^(?:export )?(?:default )?(?:declare )?(?:async )?(?:abstract )?(function\*?|const|let|class|enum|type|interface)\s+([\w$]+)?")
STRING = re.compile(r""""[^"\n]*"|'[^'\n]*'""")
WORD = re.compile(r"(?<![\w$])(?:(?<!\.)|(?<=\.\.\.))[A-Za-z_$][\w$]*")   # never a member: `x.name`


def words(text):
    """The names a piece of code uses: no word of a string, but for what one puts in with `${…}`."""
    return set(WORD.findall(STRING.sub(lambda m: m[0] if "${" in m[0] else '""', text)))


class Source:
    """A file cut into its top-level declarations: `parts` name -> text (`""` what is no declaration),
    `names` an imported name -> (from, its name there), `stars` what it hands on whole."""

    def __init__(self, text):
        self.parts, self.names, self.stars, self.bare = {}, {}, [], []

        def taken(m):
            if m[2]:
                return ""
            if m[1] == "export" and re.fullmatch(r"\*\s*", m[3]):
                self.stars.append(m[4])
                return ""
            inside = re.search(r"\{(.*)\}", m[3], re.S)
            for one in inside[1].split(",") if inside else []:
                if one.strip() and not one.strip().startswith("type "):
                    there, *here = re.split(r"\s+as\s+", one.strip())
                    self.names[here[0] if here else there] = (m[4], there)
            rest = re.sub(r"\{.*\}", "", m[3], flags=re.S).strip(" ,\n")
            if rest:
                self.names[rest.split()[-1]] = (m[4], "*" if "*" in rest else "default")
            return ""

        text = FROM.sub(taken, COMMENT.sub(lambda m: m[1] or "", text))
        text = BARE.sub(lambda m: self.bare.append(m[1]) or "", text)
        now, kept = "", {}
        for line in text.split("\n"):
            top = TOP.match(line)
            if top:
                now = None if top[1] in ("type", "interface") else top[2] or ("default" if "default" in line else "")
                if now and line.startswith("export default"):
                    kept["default"] = [now]
            elif line.startswith("export default"):
                now = "default"
            elif line and not line[0].isspace() and line[0] not in ")}]`>":
                now = ""   # a statement of the file, or a string's own line: it counts for all who come here
            if now is not None and line.strip():
                kept.setdefault(now, []).append(line)
        self.parts = {name: "\n".join(lines) for name, lines in kept.items()}

    def sign(self, name):
        """What `name` is, its spaces out and with where the names it uses come from; None: not here."""
        if name in self.parts:
            text = self.parts[name]
            used = sorted((w, self.names[w]) for w in words(text) & self.names.keys())
            return re.sub(r"\s+|,(?=\s*[)\]}])", "", text), used
        return self.names.get(name)


class Code:
    """The code of now, followed from a declaration to those it names."""

    def __init__(self, root):
        self.root, self.sources, self.next = root, {}, {}

    def source(self, file):
        if file not in self.sources:
            self.sources[file] = Source((self.root / file).read_text(encoding="utf-8"))
        return self.sources[file]

    def file(self, at, name):
        """The repo's file `at` calls `name`; None: a package, a style."""
        for alias, to in ALIAS.items():
            if name.startswith(alias):
                base = to + name[len(alias):]
                break
        else:
            if not name.startswith("."):
                return None
            base = os.path.normpath(os.path.join(os.path.dirname(at), name))
        for f in (base, f"{base}.ts", f"{base}.tsx", f"{base}/index.ts", f"{base}/index.tsx"):
            if f.endswith((".ts", ".tsx")) and (self.root / f).is_file():
                return f
        return None

    def holds(self, file, name):
        src = self.source(file)
        return name in src.parts or name in src.names or any(
            (f := self.file(file, s)) and self.holds(f, name) for s in src.stars)

    def step(self, file, name):
        """The (file, declaration) pairs one of them leads to; `*` is the whole file."""
        if (file, name) in self.next:
            return self.next[file, name]
        src, out = self.source(file), {(file, "")}
        out |= {(f, "") for s in src.bare if (f := self.file(file, s))}
        if name == "*":
            out |= {(file, n) for n in [*src.parts, *src.names]}
            out |= {(f, "*") for s in src.stars if (f := self.file(file, s))}
        elif name in src.parts:
            text = src.parts[name]
            out |= {(f, "*") for s in LATER.findall(text) if (f := self.file(file, s))}
            for w in words(text) - {name}:
                if w in src.parts:
                    out.add((file, w))
                elif w in src.names and (f := self.file(file, src.names[w][0])):
                    there = {src.names[w][1]}
                    if there == {"*"}:   # `acts.addWater`: that one alone; the name by itself: all of them
                        used = re.findall(rf"(?<![\w$.]){re.escape(w)}\b(?:\??\.(\w+))?", text)
                        there = {"*"} if "" in used or not used else set(used)
                    out |= {(f, n) for n in there}
        elif name in src.names:
            f = self.file(file, src.names[name][0])
            out |= {(f, src.names[name][1])} if f else set()
        elif name:
            on = [f for s in src.stars if (f := self.file(file, s)) and self.holds(f, name)]
            # a name this reading does not find: the whole file, never nothing
            out |= {(f, name) for f in on} or {(file, "*")}
        self.next[file, name] = out
        return out

    def through(self, key):
        """Every declaration the item runs through."""
        name = key.rsplit("#", 1)[1] if key.startswith("action:") else "*"
        todo, done = [(f.as_posix(), name) for f in own_files(self.root, key)], set()
        while todo:
            at = todo.pop()
            if at not in done:
                done.add(at)
                todo += self.step(*at)
        return done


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
    """(own, shared): own [(row, the first commit after its number that changed what it runs, how many
    files)]; shared {file: (that commit, how many rows run its changed part)}: what `SHARED` holds back."""
    code, logs, then = Code(root), {}, {}

    def source_at(sha, file):
        if (sha, file) not in then:
            got = subprocess.run(["git", "-C", str(root), "show", f"{sha}:{file}"], capture_output=True, text=True)
            then[sha, file] = Source(got.stdout if got.returncode == 0 else "")
        return then[sha, file]

    def first(at, parts):
        """The oldest (place in the log, sha) after `at` where one of `parts` was no longer as measured."""
        files = {f for f, _ in parts}
        shas = sorted({s for f in files for s in logs[at][f]})
        return next((s for s in shas for f, n in parts if s in logs[at][f]
                     and source_at(s[1], f).sign(n) != source_at(at, f).sign(n)), shas[0])

    moved = {}   # row -> (the commit of its number, the parts it runs that are no longer as they were)
    for key, row in ledger["rows"].items():
        at = None if row.get("state") == "unmeasured" else measured_at(root, row, ledger.get("runs", {}))
        if not at:
            continue
        if at not in logs:   # file -> the commits after `at` that touched it, numbered from the oldest
            logs[at] = collections.defaultdict(list)
            log = git(root, "-c", "core.quotepath=off", "log", "--reverse", "--format=@%h", "--name-only",
                      f"{at}..HEAD")
            sha = None
            for i, line in enumerate(log.splitlines()):
                if line.startswith("@"):
                    sha = (i, line[1:])
                elif line:
                    logs[at][line].append(sha)
        moved[key] = at, {(f, n) for f, n in code.through(key) if f in logs[at]
                          and code.source(f).sign(n) not in (None, source_at(at, f).sign(n))}
    rows = collections.Counter(part for _, parts in moved.values() for part in parts)
    own, shared = [], {}
    for key, (at, parts) in moved.items():
        mine = {part for part in parts if rows[part] <= SHARED}
        if mine:
            own.append((key, first(at, mine)[1], len({f for f, _ in mine})))
        for part in parts - mine:
            held, keys = shared.setdefault(part[0], {}).setdefault(at, (set(), set()))
            held.add(part)
            keys.add(key)
    said = {f: (min(first(at, parts) for at, (parts, _) in by.items())[1], len(set().union(*(k for _, k in by.values()))))
            for f, by in shared.items()}
    return own, dict(sorted(said.items(), key=lambda one: (-one[1][1], one[0])))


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
    own, shared = stale(root, ledger)
    if "--stale" in sys.argv:
        for key, sha, n in own:
            print(f"{key}: stale since {sha} ({n} of its files)")
        for file, (sha, n) in shared.items():
            print(f"shared: {file}: changed since {sha}, {n} rows run what changed and are not marked for it")
    print(f"{len(own)} stale: what they run changed after their number; {len(shared)} shared files changed,",
          "said once, no row marked for them (`--stale` names both)")


if __name__ == "__main__":
    main()
