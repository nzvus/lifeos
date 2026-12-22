#!/usr/bin/env python3
"""
criteria.py -- the rethink's criteria, each a number from the code (change 2026-12-13-rethink,
phase 0; his W-190: «velocità, efficienza, efficacia, uniformità, astrazione, generalizzazione…»;
W-191: «dimostrarmi che c'è un limite»).

    python3 scripts/criteria.py          # every criterion and the scope's three checks, today
    python3 scripts/criteria.py --md     # the same as a markdown table (the proposal's phase 0)
    python3 scripts/criteria.py --save   # store today's values in scripts/criteria.json
    python3 scripts/criteria.py --export <his export.json>   # and his jobs, from his data

The scope's checks (proposal «The scope, closed»):
  P1  every tracked file is in exactly one area (`areas`, first match wins): 0 unassigned
  P2  each of ISO/IEC 25010's eight qualities names an area (`qualities`)
  P3  every spec ID and every open backlog item names a phase or «dropped» (`phase_of`)
The plan is whole when P1–P3 give 0 unassigned. Argued from P1–P3, each counted; not a proof.
It reuses the ledgers that already count (floors.py, condense.py, check.py), never a copy of them.
"""
import fnmatch
import json
import re
import statistics
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import check  # noqa: E402  (REQ_DEF, spec_files: one truth for what a spec ID is)
import condense  # noqa: E402
import floors  # noqa: E402

LEDGER = ROOT / "scripts/criteria.json"
BACKLOG = ROOT / "docs/spec/changes/BACKLOG.md"
TEST = re.compile(r"\.test\.(ts|tsx|mjs)$|^e2e/")
# A property-based test here draws its input from a seeded generator (`seeded(…)` or its own `seed`), not fast-check.
SEEDED = re.compile(r"fast-check|\bseeded\(|\bseed(\s*=\s*\d|\??:\s*number)")
OLD_NAME = re.compile(r"\bv[12]\b", re.I)
OLD_PATH = re.compile(r"(^|[/_.-])v[12]([/_.-]|$)", re.I)


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True).stdout


def tracked():
    return git("ls-files").splitlines()


def matches(f, pat):
    # «**/» also matches no folder at all (git's meaning): «**/*.test.ts» holds «a.test.ts».
    return fnmatch.fnmatch(f, pat) or (pat.startswith("**/") and fnmatch.fnmatch(f, pat[3:]))


def p1(files, areas):
    """P1: the first area whose pattern matches holds the file; the rest are unassigned."""
    held = {a: [] for a in areas}
    loose = []
    for f in files:
        area = next((a for a, pats in areas.items() if any(matches(f, p) for p in pats)), None)
        (held[area] if area else loose).append(f)
    return held, loose


def p3(ledger):
    """P3: the spec's IDs and the open backlog items, each with a phase or not."""
    ids = []
    for f in check.spec_files(ROOT):
        ids += [m.group(1) for line in f.read_text(encoding="utf-8").splitlines()
                if (m := check.REQ_DEF.match(line))]
    lines = BACKLOG.read_text(encoding="utf-8").splitlines()
    items, on = [], False
    for line in lines:
        if line.startswith("## "):
            on = line[3:].strip() not in ("Done",)
        elif on and (m := re.match(r"^- \*\*((?:Q|W)-\d+)\*\*", line)):
            items.append(m.group(1))
    done = ledger.get("phase_of", {})
    return ids, items, [i for i in ids + items if i not in done]


def code_files():
    return [f for f in tracked() if re.match(r"^(packages/core/src|shells/web/src|packages/kit/src)/.*\.(ts|tsx)$", f)
            and not TEST.search(f) and not f.endswith(".generated.ts")]


def type_and_field_keys():
    """The builtin types' keys (4 spaces deep) and their fields' keys (`key:` or a helper's first
    string inside a `fields: [...]`; a choice's option may slip in) in entry-types.ts, the registry's entry types (MOD-01)."""
    text = (ROOT / "packages/core/src/kinds/entry-types.ts").read_text(encoding="utf-8")
    types = re.findall(r'^ {4}key: "([a-z_]+)"', text, re.M)
    found = set()
    for block in re.findall(r"fields: \[(.*?)\n    \]", text, re.S):
        found |= {a or b for a, b in re.findall(r'key: "([A-Za-z_]+)"|\b\w+\("([A-Za-z_]+)"', block)}
    fields = sorted(found - set(types))
    return types, fields


def files_naming(keys, files, texts):
    """{key: how many app-code files hold it as a string literal}."""
    out = {}
    for k in keys:
        lit = re.compile(r"[\"'`]%s[\"'`]" % re.escape(k))
        out[k] = sum(1 for f in files if lit.search(texts[f]))
    return out


CODE = ("packages/core/src", "shells/web/src")  # the app's code (src/ until step 2, task 4)


def page_history():
    """Files touched by each commit that added a page.tsx: what adding a page has cost."""
    # both places: the app was in src/app until step 2 (task 4) moved it, a move is no add
    log = git("log", "--diff-filter=A", "--format=%H", "--", ":(glob)src/app/**/page.tsx",
              ":(glob)shells/web/src/app/**/page.tsx")
    sizes = []
    for sha in log.split():
        sizes.append(len([n for n in git("show", "--name-only", "--format=", sha).split()
                          if not TEST.search(n)]))
    return sizes


def reach():
    """inventory.mjs's totals: app code by what the current pages reach (rule 12), the pages."""
    out = subprocess.run(["node", "scripts/inventory.mjs", "/dev/null"], cwd=ROOT,
                         capture_output=True, text=True).stdout
    rows = {m[0]: int(m[2]) for m in re.findall(r"^  (current|door|old|tests only|dead)\s+(\d+) files\s+(\d+) lines", out, re.M)}
    pages = re.search(r"door pages (\d+) · old pages \(no link from a current page\) (\d+)", out)
    return rows, (int(pages[1]), int(pages[2])) if pages else None


def jobs(path, days=30):
    """His jobs on an export (phase 1): voci he typed in the last `days` days, per type — how many
    a day, righe and serie per voce, how often the same thing comes back (a saved pasto, the
    same composition, the same amount): what an add must offer at its least."""
    t = json.loads(Path(path).read_text(encoding="utf-8"))["tables"]
    last = max(x["createdAt"] for x in t["entries"])[:10]
    since = str(__import__("datetime").date.fromisoformat(last) - __import__("datetime").timedelta(days=days))
    typed = [x for x in t["entries"] if x["createdAt"] >= since and x["source"] == "typed"]
    lines, sets = {}, {}
    for r in t["entry_lines"]:
        lines.setdefault(r["entryId"], []).append(r["itemId"] or r["name"])
    for r in t["training_sets"]:
        sets[r["entryId"]] = sets.get(r["entryId"], 0) + 1
    nums = {}
    for v in t["entry_values"]:
        if v["num"] is not None and v["field"] in ("ml", "steps", "weightKg"):
            nums.setdefault(v["entryId"], v["num"])
    out = {}
    for kind in sorted({x["kind"] for x in typed}):
        vs = [x for x in typed if x["kind"] == kind]
        same = {}
        for x in vs:
            key = x["itemId"] or tuple(sorted(map(str, lines.get(x["id"], [])))) or nums.get(x["id"])
            same[key] = same.get(key, 0) + 1
        out[kind] = {"a day": round(len(vs) / days, 1), "voci": len(vs),
                     "righe (median)": statistics.median([len(lines.get(x["id"], [])) for x in vs]),
                     "serie (median)": statistics.median([sets.get(x["id"], 0) for x in vs]),
                     "from a saved thing": sum(1 for x in vs if x["itemId"]),
                     "distinct": len(same)}
    return {"since": since, "days typed on": len({x["createdAt"][:10] for x in typed}), "per type": out}


def spread(d):
    v = sorted(d.values())
    return {"min": v[0], "median": statistics.median(v), "max": v[-1], "n": len(v)} if v else {}


def words(path):
    p = ROOT / path
    return len(p.read_text(encoding="utf-8").split()) if p.exists() else 0


def measure():
    ledger = json.loads(LEDGER.read_text(encoding="utf-8"))
    files = tracked()
    held, loose = p1(files, ledger["areas"])
    named = set(ledger["areas"]) | set(ledger.get("measures_over_areas", {}))
    qual_loose = [q for q, a in ledger["qualities"].items() if a not in named]
    ids, items, unassigned = p3(ledger)

    code = code_files()
    texts = {f: (ROOT / f).read_text(encoding="utf-8") for f in code}
    types, fields = type_and_field_keys()
    by_type, by_field = files_naming(types, code, texts), files_naming(fields, code, texts)
    pages = page_history()
    by_reach, door_old = reach()

    fl = floors.load(ROOT)
    states = {}
    for r in fl["rows"].values():
        states[r["state"]] = states.get(r["state"], 0) + 1
    cond = condense.counts(ROOT)

    lens = {f: texts[f].count("\n") for f in code}
    folders = {}
    for f in code:
        folders.setdefault(f.rsplit("/", 1)[0], []).append(f)
    tests = [f for f in files if TEST.search(f) and re.search(r"\.(ts|tsx|mjs)$", f)]
    src_lines = git("grep", "-hiE", r"\bv[12]\b", "--", *CODE, "scripts").splitlines()

    def count_word(w):
        return len(git("grep", "-ohwi", w, "--", *CODE).split())

    # the root's and its workspaces' (core and the web shell since step 2; the kit apart, as before)
    pkg = {"dependencies": {}, "devDependencies": {}}
    root_scripts = json.loads((ROOT / "package.json").read_text(encoding="utf-8")).get("scripts", {})
    for p in ("package.json", "packages/core/package.json", "shells/web/package.json"):
        if (ROOT / p).exists():
            one = json.loads((ROOT / p).read_text(encoding="utf-8"))
            for k in pkg:
                pkg[k].update({d: v for d, v in one.get(k, {}).items() if d != "@lifeos/core"})  # the web shell's link to core, new in step 2
    deps = {**pkg.get("dependencies", {}), **pkg.get("devDependencies", {})}
    allcode = "\n".join(texts.values()) + "\n".join(
        (ROOT / f).read_text(encoding="utf-8", errors="ignore") for f in files
        if re.search(r"\.(m?[jt]sx?|json)$", f) and f not in texts and "lock" not in f
        and not f.endswith("package.json")) + json.dumps(root_scripts)
    def used(d):  # «@types/x» is used when «x» is
        d = d.removeprefix("@types/")
        return any(q + d in allcode for q in ('"', "'", " ", "node:" if d == "node" else '"'))
    unused = [d for d in deps if not used(d)]
    remote = git("ls-remote", "--heads", "origin").splitlines()
    settings = json.loads((ROOT / ".claude/settings.json").read_text(encoding="utf-8"))
    hooks = sum(len(x.get("hooks", [])) for v in settings.get("hooks", {}).values() for x in v)
    mem = Path.home() / ".claude/projects/-home-nzvus-Projects-lifeos/memory"

    return {
        "P1 files": len(files), "P1 unassigned": len(loose), "P1 unassigned list": loose[:20],
        "P1 per area": {a: len(v) for a, v in held.items()},
        "P2 qualities": len(ledger["qualities"]), "P2 unassigned": qual_loose,
        "P3 spec IDs": len(ids), "P3 open backlog items": len(items), "P3 unassigned": len(unassigned),
        "speed: floor rows": len(fl["rows"]), "speed: by state": states,
        "speed: rows at their bound": states.get("none", 0),
        "efficacy: lines by reach (current, door, old, tests only, dead)": by_reach,
        "efficacy: pages (doors, old)": door_old,
        "uniformity: hands": cond["hands"],
        "abstraction: files naming a type's key": spread(by_type),
        "abstraction: per type": by_type,
        "abstraction: files naming a field's key": spread(dict((k, v) for k, v in by_field.items())),
        "abstraction: files a commit adding a page touched": spread(dict(enumerate(pages))),
        "code: lines by zone": cond["size"],
        "code: copies (cpd baseline)": json.loads((ROOT / "scripts/cpd-baseline.json").read_text()),
        "code: lint baseline files": len(json.loads((ROOT / "lint-baseline.json").read_text())),
        "folders: code files": len(code), "folders: folders": len(folders),
        "folders: files over 800 lines": sum(1 for n in lens.values() if n > 800),
        "folders: files over 400 lines": sum(1 for n in lens.values() if n > 400),
        "folders: folders over 20 files": sum(1 for v in folders.values() if len(v) > 20),
        "folders: deepest folder": max(f.count("/") for f in folders),
        "names: paths with v1/v2": sum(1 for f in files if OLD_PATH.search(f)),
        "names: lines with v1/v2 (src, scripts)": len(src_lines),
        "names: entries / voce": [count_word("entries") + count_word("entry"), count_word("voce") + count_word("voci")],
        "names: catalog / cibo": [count_word("catalog"), count_word("cibo") + count_word("cibi")],
        "tests: files": len(tests), "tests: lines": sum((ROOT / f).read_text(encoding="utf-8").count("\n") for f in tests),
        "tests: property-based (seeded random input)": sum(1 for f in tests if SEEDED.search((ROOT / f).read_text(encoding="utf-8"))),
        "tests: fix commits": len([l for l in git("log", "--format=%s").splitlines() if re.match(r"fix\b", l)]),
        "spec: doc lines": sum((ROOT / f).read_text(encoding="utf-8").count("\n") for f in files if f.startswith("docs/") and f.endswith(".md")),
        "spec: ADRs": sum(1 for f in files if re.match(r"docs/decisions/(?!0000)\d{4}-", f)),
        "spec: open changes": sum(1 for p in (ROOT / "docs/spec/changes").iterdir() if p.is_dir() and p.name != "archive"),
        "process: CLAUDE.md words (repo, global)": [words("CLAUDE.md"), len((Path.home() / ".claude/CLAUDE.md").read_text().split())],
        "process: rules words": sum(words(f) for f in files if f.startswith(".claude/rules/")),
        "process: skills words": sum(words(f) for f in files if f.startswith(".claude/skills/") and f.endswith(".md")),
        "process: memories": len([p for p in mem.glob("*.md") if p.name != "MEMORY.md"]),
        "process: backlog words": words("docs/spec/changes/BACKLOG.md"),
        "process: hooks (repo)": hooks,
        "tooling: scripts": sum(1 for f in files if f.startswith("scripts/") and not f.startswith("scripts/data/")),
        "tooling: baselines": sum(1 for f in files if re.search(r"baseline\.json$", f)),
        "tooling: workflows": sum(1 for f in files if f.startswith(".github/workflows/")),
        "tooling: remote branches": len(remote),
        "deps: runtime / dev": [len(pkg.get("dependencies", {})), len(pkg.get("devDependencies", {}))],
        "deps: named nowhere in code or config": unused,
        "data: tables": sum(len(re.findall(r"pgTable\(", (ROOT / f).read_text())) for f in files if f.startswith("packages/core/src/db/schema/")),
        "data: migrations": sum(1 for f in files if f.startswith("drizzle/") and f.endswith(".sql")),
    }


def main():
    now = measure()
    if "--export" in sys.argv:
        now["efficacy: his jobs (export)"] = jobs(sys.argv[sys.argv.index("--export") + 1])
    if "--save" in sys.argv:
        ledger = json.loads(LEDGER.read_text(encoding="utf-8"))
        ledger["today"] = {k: v for k, v in now.items() if not k.endswith("list")}
        LEDGER.write_text(json.dumps(ledger, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    if "--md" in sys.argv:
        print("| Criterion | Today |\n|---|---|")
        for k, v in now.items():
            print(f"| {k} | {json.dumps(v, ensure_ascii=False) if not isinstance(v, (int, float)) else v} |")
    else:
        for k, v in now.items():
            print(f"{k}: {json.dumps(v, ensure_ascii=False) if not isinstance(v, (int, float)) else v}")
    return 1 if now["P1 unassigned"] or now["P2 unassigned"] else 0


if __name__ == "__main__":
    sys.exit(main())
