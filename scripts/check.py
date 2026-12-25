#!/usr/bin/env python3
"""
check.py -- repo health check for AI-assisted projects. Zero dependencies.

Audits code + docs for problems that are cheap to detect automatically and
easy for agents (or humans) to introduce silently:
  - files over line budgets (source and docs)
  - merge conflict markers
  - leftover template placeholders in filled-in docs
  - malformed / non-sequential / incomplete ADRs
  - broken relative markdown links
  - malformed .claude skill files
  - empty files, TODO/FIXME inventory
  - the spec: unique IDs, cited ADRs, complete changes, built = tested, ORCA tables (ADR-0064)
  - the floor's ledger: every page, route and server action has a row (`floors.py`)
  - the refactor's ledger: a held hand's count never rises (`condense.py`, DT-65)

Usage:
    python scripts/check.py            # check repo (parent of scripts/)
    python scripts/check.py --strict   # warnings also fail the run
Exit code: 0 = clean (or warnings only), 1 = errors found.

Extend it: add a function that yields Finding tuples and register it in
CHECKS at the bottom. Keep every check dumb, fast, and dependency-free.
"""
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import floors  # noqa: E402  the floor's ledger: every page, route and action has a row
import condense  # noqa: E402  the refactor's ledger: hands only shrink (DT-65)

# ----------------------------- configuration --------------------------------
CFG = {
    "source_exts": {".py", ".js", ".ts", ".jsx", ".tsx", ".vue", ".svelte",
                    ".java", ".kt", ".c", ".h", ".cpp", ".hpp", ".cs", ".go",
                    ".rs", ".rb", ".php", ".swift", ".lua", ".sql", ".sh"},
    "source_warn_lines": 400,     # a file this long deserves a look
    "source_error_lines": 800,    # a file this long deserves a refactor
    "doc_budgets": {              # per-file line budgets (error if exceeded)
        "ARCHITECTURE.md": 160,
        "CLAUDE.md": 130,
        "docs/spec/domains/food.md": 260,  # domain rules: split the domain past this
    },
    "doc_default_warn_lines": 300,  # any other .md beyond this -> warn
    "ignore_dirs": {".git", "node_modules", "dist", "build", "target", "out",
                    ".venv", "venv", "__pycache__", ".next", ".idea",
                    ".vscode", "vendor", "coverage"},
    # built output under a source folder, never committed (.gitignore): the device's worker
    # other checkouts of this repo, each checked from its own root (their build files are theirs)
    "ignore_paths": ("shells/web/public/device", ".claude/worktrees"),
    # placeholder patterns that must not survive in filled-in root docs
    "placeholder_res": [re.compile(r"<[a-z][^<>\n]{2,60}>"),   # <name — ...>
                        re.compile(r"\[TEMPLATE\]")],
    "placeholder_exempt": {"docs/decisions/0000-template.md", "README.md",
                           "ROADMAP.md"},  # ROADMAP keeps format comments
    "adr_dir": "docs/decisions",
    "adr_required_headings": ["## Context", "## Options",
                              "## Decision", "## Consequences"],
    "adr_status_re": re.compile(
        r"\*\*Status:\*\*\s*(proposed|accepted|superseded)", re.I),
}
# -----------------------------------------------------------------------------

Finding = tuple  # (level, path, line_or_None, message)
ERR, WARN, INFO = "ERROR", "WARN", "INFO"



def rests_on(root, path):
    """A Q-nn shown with its pick says what its options rest on (CLAUDE.md rule 1)."""
    if not path.exists():
        return
    for i, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        m = re.match(r"\s*- \*\*Q-(\d+)\*\*", line)
        if m and int(m.group(1)) >= RESTS_ON_FROM and "recommended" in line and "Rests on:" not in line:
            yield (WARN, str(path.relative_to(root)), i, f"Q-{m.group(1)} says no «Rests on:» (CLAUDE.md rule 1)")


def task_slices(path):
    """(line, text) of each numbered slice of a tasks.md, its wrapped lines joined."""
    cur = None
    for i, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        m = re.match(r"\d+[a-z]?\. (.*)", line)
        if m:
            if cur:
                yield cur
            cur = [i, m.group(1)]
        elif cur and line.startswith("   "):
            cur[1] += " " + line.strip()
        elif cur:
            yield cur
            cur = None
    if cur:
        yield cur

def walk(root: Path):
    """Every file to check, by path; an ignored folder is never entered."""
    found = []
    for at, dirs, names in os.walk(root):
        rel = Path(at).relative_to(root)
        dirs[:] = [d for d in dirs if d not in CFG["ignore_dirs"]
                   and not (rel / d).as_posix().startswith(CFG["ignore_paths"])]
        found += [Path(at) / n for n in names
                  if not (rel / n).as_posix().startswith(CFG["ignore_paths"])]
    yield from sorted(p for p in found if p.is_file())


def read(p: Path):
    try:
        return p.read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return None


# ------------------------------- checks --------------------------------------
def check_lengths(root, files):
    for p, lines in files.items():
        n = len(lines)
        rel = p.relative_to(root).as_posix()
        if p.suffix in CFG["source_exts"]:
            # a generated file (icons.generated.ts) is data rewritten whole by its builder: no refactor applies
            if ".generated." in p.name:
                continue
            if n > CFG["source_error_lines"]:
                yield (ERR, rel, None,
                       f"{n} lines (> {CFG['source_error_lines']}): split this file")
            elif n > CFG["source_warn_lines"]:
                yield (WARN, rel, None,
                       f"{n} lines (> {CFG['source_warn_lines']}): consider splitting")
        elif p.suffix == ".md":
            budget = CFG["doc_budgets"].get(rel) or CFG["doc_budgets"].get(p.name)
            if budget and n > budget:
                yield (ERR, rel, None,
                       f"{n} lines (budget {budget}): run doc compression")
            elif not budget and n > CFG["doc_default_warn_lines"]:
                yield (WARN, rel, None,
                       f"{n} lines: is this doc still information-dense?")


def check_conflicts_and_empty(root, files):
    markers = ("<<<<<<<", "=======", ">>>>>>>")
    for p, lines in files.items():
        rel = p.relative_to(root).as_posix()
        if p.stat().st_size == 0:
            yield (WARN, rel, None, "empty file")
        for i, line in enumerate(lines, 1):
            if line.startswith(markers[0]) or line.startswith(markers[2]):
                yield (ERR, rel, i, "merge conflict marker")


def check_placeholders(root, files):
    """Root-level docs must not still contain template placeholders."""
    for p, lines in files.items():
        rel = p.relative_to(root).as_posix()
        if p.suffix != ".md" or rel in CFG["placeholder_exempt"]:
            continue
        if p.parent != root and CFG["adr_dir"] not in rel:
            continue
        if rel == f"{CFG['adr_dir']}/0000-template.md":
            continue
        for i, line in enumerate(lines, 1):
            for rx in CFG["placeholder_res"]:
                if rx.search(line):
                    yield (WARN, rel, i,
                           f"template placeholder left in: {line.strip()[:60]!r}")
                    break


def check_adrs(root, files):
    adr_dir = root / CFG["adr_dir"]
    if not adr_dir.is_dir():
        return
    nums = []
    for p in sorted(adr_dir.glob("*.md")):
        rel = p.relative_to(root).as_posix()
        if p.name in ("README.md", "0000-template.md"):
            continue
        m = re.fullmatch(r"(\d{4})-[a-z0-9][a-z0-9-]*\.md", p.name)
        if not m:
            yield (ERR, rel, None,
                   "ADR filename must be NNNN-kebab-title.md")
            continue
        nums.append(int(m.group(1)))
        text = "\n".join(files.get(p, []))
        sm = CFG["adr_status_re"].search(text)
        if not sm:
            yield (ERR, rel, None,
                   "missing/invalid '**Status:** proposed|accepted|superseded'")
        for h in CFG["adr_required_headings"]:
            if h not in text:
                yield (ERR, rel, None, f"missing required section '{h}'")
        if sm and sm.group(1).lower() == "accepted":
            tail = text.split("## What I learned")[-1]
            if len(tail.strip()) < 20:
                yield (WARN, rel, None,
                       "accepted ADR but 'What I learned' is empty -- write it")
    dupes = {n for n in nums if nums.count(n) > 1}
    for n in sorted(dupes):
        yield (ERR, CFG["adr_dir"], None, f"duplicate ADR number {n:04d}")
    if nums:
        expected = set(range(1, max(nums) + 1))
        for n in sorted(expected - set(nums)):
            yield (WARN, CFG["adr_dir"], None, f"gap in ADR numbering: {n:04d}")


def check_md_links(root, files):
    link_re = re.compile(r"\[[^\]]*\]\(([^)#\s]+)(?:#[^)]*)?\)")
    for p, lines in files.items():
        if p.suffix != ".md":
            continue
        rel = p.relative_to(root).as_posix()
        for i, line in enumerate(lines, 1):
            for target in link_re.findall(line):
                if re.match(r"^[a-z]+:", target):   # http:, mailto:, ...
                    continue
                if not (p.parent / target).exists():
                    yield (ERR, rel, i, f"broken relative link -> {target}")


def check_skills(root, files):
    for p, lines in files.items():
        if p.name != "SKILL.md" or ".claude" not in p.parts:
            continue
        rel = p.relative_to(root).as_posix()
        text = "\n".join(lines)
        if not text.startswith("---"):
            yield (ERR, rel, 1, "SKILL.md must start with '---' frontmatter")
            continue
        fm = text.split("---", 2)
        body = fm[1] if len(fm) >= 3 else ""
        for field in ("name:", "description:"):
            if field not in body:
                yield (ERR, rel, None, f"frontmatter missing '{field}'")
    # A rule that names a memory names one that exists (27 Nov: a memory pointed at a file
    # gone for three days). Only where the memory folder is (not in CI, not in a worktree).
    memory = Path.home() / ".claude/projects" / str(root).replace("/", "-") / "memory"
    if not memory.is_dir():
        return
    for p, lines in files.items():
        if ".claude" not in p.parts and p.name != "CLAUDE.md":
            continue
        text = "\n".join(lines)
        for m in re.finditer(r"\bmemory\s+(?:«([^»]+)»|([a-z][a-z0-9]*(?:-[a-z0-9]+)+))", text):
            name = re.sub(r"\s+", "-", m.group(1) or m.group(2))
            if not (memory / f"{name}.md").exists():
                line = text.count("\n", 0, m.start()) + 1
                yield (WARN, p.relative_to(root).as_posix(), line, f"names the memory {name!r}, which does not exist")


def check_todos(root, files):
    hits = []
    for p, lines in files.items():
        if p.suffix not in CFG["source_exts"] or p.name == "check.py":
            continue
        for i, line in enumerate(lines, 1):
            if re.search(r"\b(TODO|FIXME|HACK|XXX)\b", line):
                hits.append((p.relative_to(root).as_posix(), i))
    if hits:
        listing = ", ".join(f"{f}:{i}" for f, i in hits[:8])
        more = f" (+{len(hits)-8} more)" if len(hits) > 8 else ""
        yield (INFO, ".", None, f"{len(hits)} TODO/FIXME markers: {listing}{more}")


# The spec (docs/spec, ADR-0061) is the memory of every decision: the user, 30 Oct,
# «molte scelte… ogni volta te le dimentichi». It must cite every ADR and dossier, each line needs
# an ID, a status and a source, and the user's raw notes must be folded in when they change.
SPEC = "docs/spec"
INBOX = "docs/spec/changes/BACKLOG.md"
REQ_DEF = re.compile(r"^(?:- \*\*|\| )((?:PRD|MOD|PAT|VIS|FD|TR|BD|PL|DT|OBJ|REL|ACT|ATT)-\d+)(?:\*\*| \|)")
NOTES_DIR = Path.home() / "Projects/LIFEOS"
FIRST_SPEC_ADR = 61  # ADR-0061 made the spec the source of truth; later ADRs must be cited in it


def spec_files(root):
    base = root / SPEC
    return [f for f in sorted(base.rglob("*.md"))
            if not any(part in ("archive", "changes") or part.startswith("audit-") for part in f.relative_to(base).parts)]


def check_spec(root, files):
    """The horizontal spec (ADR-0061): requirement IDs unique, new ADRs cited, changes complete."""
    if not (root / SPEC / "product.md").exists():
        yield (ERR, SPEC, None, "missing: docs/spec/product.md (the constitution)")
        return
    seen, text = {}, ""
    for f in spec_files(root):
        rel = str(f.relative_to(root))
        body = f.read_text(encoding="utf-8")
        text += body
        for i, line in enumerate(body.splitlines(), 1):
            m = REQ_DEF.match(line)
            if not m:
                continue
            if m.group(1) in seen:
                yield (ERR, rel, i, f"{m.group(1)} already defined at {seen[m.group(1)]}")
            seen[m.group(1)] = f"{rel}:{i}"
    for adr in sorted((root / CFG["adr_dir"]).glob("[0-9][0-9][0-9][0-9]-*.md")):
        num = adr.name[:4]
        if int(num) >= FIRST_SPEC_ADR and f"ADR-{num}" not in text:
            yield (ERR, SPEC, None, f"ADR-{num} is not cited in docs/spec: cite it where it decides")
    changes = root / SPEC / "changes"
    for folder in sorted(p for p in changes.iterdir() if p.is_dir() and p.name != "archive") if changes.exists() else []:
        for need in ("proposal.md", "delta.md", "tasks.md"):
            if not (folder / need).exists():
                yield (ERR, str(folder.relative_to(root)), None, f"a change needs {need}")
    # the user's notes (outside the repo, so only where they exist): a changed file must be folded in
    # the record is read in the live file and in the archive of «Done» (4 Dec: the sweep moved it there
    # and the check warned on a note untouched since 16 Nov; RULES_LOG)
    records = [root / INBOX, *sorted((root / SPEC / "changes/archive").glob("BACKLOG-done-*.md"))]
    inbox = "\n".join(f.read_text(encoding="utf-8") for f in records if f.exists())
    for note in sorted(NOTES_DIR.glob("considerations*")) if NOTES_DIR.exists() else []:
        digest = __import__("hashlib").sha256(note.read_bytes()).hexdigest()[:12]
        if f"{note.name} {digest}" not in inbox:
            yield (WARN, INBOX, None,
                   f"{note.name} changed since it was folded in (sha {digest}): add its new points "
                   f"to the backlog, then write its new record line in BACKLOG.md")


# The method (ADR-0064): the ORCA tables in docs/spec/orca/ have a fixed schema; a change says its
# zoom and its ORCA cells. A table with no rows is not checked yet (round 1 writes them).
ORCA = "docs/spec/orca"
ORCA_SCHEMA = {
    "objects": ["ID", "Name", "What it is", "Form", "Class", "Key", "Status", "Source"],
    "relationships": ["ID", "From", "Relation", "To", "How many", "Source"],
    "actions": ["ID", "Object", "Action", "Where", "Source"],
    "attributes": ["ID", "Object", "Attribute", "Field", "Reading", "Question", "Instrument", "Level",
                   "References", "Data", "Source"],
}
ORCA_VALUES = {
    ("objects", "Form"): {"entry", "object", "part", "frame", "signal", "reference", "place"},
    ("objects", "Class"): {"intake", "activity", "state", "measurement", "exchange", "note", "context", "—"},
    ("objects", "Status"): {"✓", "◐", "○", "✗"},
    ("relationships", "Relation"): {"made of", "contains", "refers to", "derived from", "moves", "details"},
    ("relationships", "How many"): {"1", "0..1", "0..n", "1..n"},
    ("actions", "Action"): {"log", "plan", "change", "skip", "start from", "merge", "archive", "delete",
                            "filter", "drill", "compare", "why"},
    ("attributes", "Reading"): {"amount", "time", "rating", "done", "category", "presence",
                                "composition", "score"},
    ("attributes", "Question"): {"reach", "prediction", "trend", "yes/no", "rhythm", "stock",
                                 "comparison", "composition", "source", "spread", "verdict", "name"},
    ("attributes", "Instrument"): {"bar", "fan", "line", "cells", "rail", "tank", "ghost", "parts",
                                   "rows", "band", "skyline", "word"},
    ("attributes", "Level"): {"0", "1", "2"},
    ("attributes", "Data"): {"✓", "◐", "○", "✗"},
}
ORCA_REFS = {("relationships", "From"), ("relationships", "To"), ("actions", "Object"),
             ("attributes", "Object")}
PREMISES_SINCE = "2026-11-29"  # proposals from this day on say what was checked in code and on his export
RESTS_ON_FROM = 260  # a Q-nn from here on says what its options rest on (CLAUDE.md rule 1; RULES_LOG 2 Dec, Q-230, Q-252)
PLACES_SINCE = "2026-12-03"  # a done slice says its places, answers and removals (change skill, Apply; 2 Dec, Q-242, W-47)
CODE_FILE = re.compile(r"`[^`\n]*\.(?:tsx?|mjs|py|sql)(?::\d+)?`")
METHOD_SINCE = "2026-11-21"  # changes opened from this day on cite zoom and ORCA cells per delta row


def orca_rows(path):
    """(header, [(line, {column: cell})]) of the first table whose header starts with «| ID |»."""
    header, rows = None, []
    for i, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        cells = [c.strip() for c in line.strip().strip("|").split("|")] if line.startswith("|") else None
        if cells is None:
            if header and rows:
                break
            continue
        if header is None and cells[0] == "ID":
            header = cells
        elif header and not set(line) <= set("|- :"):
            rows.append((i, dict(zip(header, cells + [""] * (len(header) - len(cells))))))
    return header, rows


def check_orca(root, files):
    """ADR-0064, method §6: the four tables keep their schema and point at each other and the registry."""
    base = root / ORCA
    if not base.is_dir():
        yield (ERR, ORCA, None, "missing: docs/spec/orca/ (the ORCA tables, ADR-0064)")
        return
    tables = {}
    for name, cols in ORCA_SCHEMA.items():
        path, rel = base / f"{name}.md", f"{ORCA}/{name}.md"
        if not path.exists():
            yield (ERR, rel, None, f"missing ORCA table {name}.md (schema: {ORCA}/README.md)")
            continue
        header, rows = orca_rows(path)
        if header != cols:
            yield (ERR, rel, None, f"header must be | {' | '.join(cols)} |")
            continue
        tables[name] = rows
        prefix = {"objects": "OBJ", "relationships": "REL", "actions": "ACT", "attributes": "ATT"}[name]
        for i, row in rows:
            if not re.fullmatch(rf"{prefix}-\d+", row["ID"]):
                yield (ERR, rel, i, f"ID must be {prefix}-nn, not {row['ID']!r}")
            if not row["Source"]:
                yield (ERR, rel, i, f"{row['ID']} has no Source (his words and date, or a spec ID)")
            for col in cols:
                allowed = ORCA_VALUES.get((name, col))
                if allowed and row[col] not in allowed:
                    yield (ERR, rel, i, f"{row['ID']} {col} {row[col]!r} is not one of: {', '.join(sorted(allowed))}")
                if not row[col] and col != "Source":
                    yield (ERR, rel, i, f"{row['ID']} has an empty {col}")
            if name == "actions" and ("⊕" in row["Where"] or row["Where"].lower().startswith("page")):
                yield (ERR, rel, i, f"{row['ID']} is done on ⊕ or a page of its own: an action is in place")
    objects = {row["ID"] for _, row in tables.get("objects", [])}
    if objects:
        for (name, col) in sorted(ORCA_REFS):
            for i, row in tables.get(name, []):
                if row[col] not in objects:
                    yield (ERR, f"{ORCA}/{name}.md", i, f"{row['ID']} {col} {row[col]!r} is not an OBJ of objects.md")
        keys_file = root / "eslint/type-keys.json"
        if keys_file.exists():
            import json
            data = json.loads(keys_file.read_text(encoding="utf-8"))
            registry = set(data.get("voce", [])) | set(data.get("catalog", [])) | set(data.get("signal", []))
            named = {}
            for i, row in tables["objects"]:
                for key in (k.strip() for k in row["Key"].split(",")):
                    if key and key != "—":
                        named[key] = (i, row)
            for key in sorted(registry - set(named)):
                yield (ERR, f"{ORCA}/objects.md", None, f"registry key {key!r} has no OBJ row")
            for key, (i, row) in sorted(named.items()):
                if key not in registry and row["Form"] in ("entry", "object", "signal") and row["Status"] in ("✓", "◐"):
                    yield (ERR, f"{ORCA}/objects.md", i, f"{row['ID']} is {row['Status']} but {key!r} is not in the registry")
    changes = root / SPEC / "changes"
    for folder in sorted(p for p in changes.iterdir() if p.is_dir() and p.name != "archive") if changes.exists() else []:
        rel = str(folder.relative_to(root))
        proposal = folder / "proposal.md"
        text = proposal.read_text(encoding="utf-8") if proposal.exists() else ""
        heads = ["**Zoom:**", "**ORCA cells:**"]
        if folder.name[:10] >= PREMISES_SINCE:
            heads.append("**Premises checked:**")
        for head in heads:
            if head not in text:
                yield (ERR, f"{rel}/proposal.md", None, f"a change says {head} (ADR-0064, method §5)")
        # A premise on how the code works is opened at its function (RULES_LOG 29 Nov, logTrip).
        m = re.search(r"^## [\d. ]*Premises checked\n(.*?)(?=^## |\Z)", text, re.M | re.S)
        if folder.name[:10] >= PREMISES_SINCE and m and not CODE_FILE.search(m.group(1)):
            yield (WARN, f"{rel}/proposal.md", None, "«Premises checked» cites no code file (change step 4)")
        yield from rests_on(root, proposal)
        tasks = folder / "tasks.md"
        if folder.name[:10] >= PLACES_SINCE and tasks.exists():
            for i, slice_ in task_slices(tasks):
                if slice_.startswith("[x]") and "Places:" not in slice_:
                    yield (WARN, f"{rel}/tasks.md", i, "a done slice without «Places:» (change skill, Apply)")
        # A round logged under an open slice hides the slices no one built (the gym's retro, 10 Dec).
        if tasks.exists():
            for i, slice_ in task_slices(tasks):
                if slice_.startswith("[ ]") and len(re.findall(r"\b(?:Built|Drawn) \d", slice_)) >= 3:
                    yield (WARN, f"{rel}/tasks.md", i, "an open slice holds three rounds' notes: a round is its own slice, ticked in its build's commit (change skill, Apply)")
    # «yc» takes a question shown with its pick unless git cannot undo it (CLAUDE.md rule 1, 29 Nov).
    backlog = changes / "BACKLOG.md"
    if backlog.exists():
        yield from rests_on(root, backlog)
        on = False
        for i, line in enumerate(backlog.read_text(encoding="utf-8").splitlines(), 1):
            if line.startswith("## "):
                on = line[3:].strip() in ("Needs you", "Ready, in order")
            elif on and re.search(r"(?:the model|a pattern), so «yc» does not take it", line):
                yield (WARN, str(backlog.relative_to(root)), i,
                       "«yc» takes a model or pattern pick; only his data, a migration, a remote or an unseen design stay his")
        delta = folder / "delta.md"
        if folder.name[:10] >= METHOD_SINCE and delta.exists():
            for i, line in enumerate(delta.read_text(encoding="utf-8").splitlines(), 1):
                if REQ_DEF.match(line) and not re.search(r"\b(?:OBJ|REL|ACT|ATT)-\d+\b|\bZ[1-5]\b", line):
                    yield (ERR, f"{rel}/delta.md", i, "a delta row cites the ORCA cell or the zoom it changes (method §6)")


REQ_ID = re.compile(r"\b((?:PRD|MOD|PAT|VIS|FD|TR|BD|PL|DT|OBJ|REL|ACT|ATT)-\d+)\b")
UNTESTED = "docs/spec/untested.txt"
TEST_DIRS = ("packages", "shells", "e2e", "eslint", "scripts")
SKIP_DIRS = {"node_modules", ".next", ".pglite", ".pglite-e2e", "test-results", "playwright-report"}
TEST_FILE = re.compile(r"\.(?:test|spec)\.(?:ts|tsx|mjs)$")


def built_requirements(root):
    """IDs whose block says «Today: built», or, in patterns.md, a kit piece ✓ with no ✗ left."""
    built = {}
    for f in spec_files(root):
        rel = str(f.relative_to(root))
        current, block = None, []
        for i, line in enumerate(f.read_text(encoding="utf-8").splitlines() + [""], 1):
            m = REQ_DEF.match(line)
            ends = m or not line.strip() or line.startswith(("#", "- ", "| "))
            if current and ends:
                text = " ".join(block)
                if "Today: built" in text or (rel.endswith("patterns.md") and "✓" in text and "✗" not in text):
                    built[current[0]] = current[1]
                current, block = None, []
            if m:
                current, block = (m.group(1), f"{rel}:{i}"), [line]
            elif current:
                block.append(line)
    return built


def cited_by_tests(root):
    cited = set()
    for d in TEST_DIRS:
        for f in (root / d).rglob("*.*.*"):
            if not SKIP_DIRS.intersection(f.parts) and TEST_FILE.search(f.name):
                cited.update(REQ_ID.findall(f.read_text(encoding="utf-8", errors="ignore")))
    return cited


def check_built_needs_a_test(root, files):
    """PRD-42: «built» means a test cites the ID; the untested baseline of 6 Nov may only shrink."""
    if not (root / SPEC / "product.md").exists():
        return
    built, cited = built_requirements(root), cited_by_tests(root)
    path = root / UNTESTED
    listed = [l.split("#")[0].strip() for l in path.read_text(encoding="utf-8").splitlines()] if path.exists() else []
    listed = {l for l in listed if l}
    for rid, where in sorted(built.items()):
        if rid not in cited and rid not in listed:
            yield (ERR, where.split(":")[0], int(where.split(":")[1]),
                   f"{rid} is «built» but no test under {', '.join(TEST_DIRS)} cites it (PRD-42)")
    for rid in sorted(listed):
        if rid in cited:
            yield (ERR, UNTESTED, None, f"{rid} has a test now: remove it from the list (it may only shrink)")
        elif rid not in built:
            yield (ERR, UNTESTED, None, f"{rid} is not a «built» requirement: remove it from the list")


# An answer mark names its question in the fixed form, «**Answered 4 Dec:** Q-nn (a)», which the
# start note reads (spec.md; RULES_LOG 5 Dec, twice: Q-377 asked again; Q-367…Q-373 printed as due,
# written «**Answered 5 Dec (W-108):** A»). Live text only: «Done» and its archive read loosely.
MARK_ANY = re.compile(r"\*\*(?:Answered|Parked) \d+ \w+")
MARK_FIXED = re.compile(r"\*\*(?:Answered|Parked) \d+ \w+:?\*\*:?\s*Q-\d+")


def check_answer_marks(root, files):
    changes = root / SPEC / "changes"
    paths = [changes / "BACKLOG.md", *sorted(changes.glob("2*/proposal.md"))]
    for path in paths:
        if not path.exists():
            continue
        live = path.read_text(encoding="utf-8").split("\n## Done")[0]
        for i, line in enumerate(live.splitlines(), 1):
            for m in MARK_ANY.finditer(line):
                if not MARK_FIXED.match(line, m.start()):
                    yield (ERR, str(path.relative_to(root)), i,
                           "an answer mark names its question: «**Answered 5 Dec:** Q-nn (a)» (spec.md; the start note reads only that)")


SETTLES = re.compile(r"\*\*(?:Answered|Parked|Refused) \d+ \w+:?\*\*:?\s*(Q-\d+)")


def check_needs_settled(root, files):
    """An item under «Needs you» whose questions are all settled, or that is built,
    moves in the same commit (P-035; RULES_LOG 4 and 5 Dec)."""
    path = root / SPEC / "changes" / "BACKLOG.md"
    if not path.exists():
        return
    rel, on, items = str(path.relative_to(root)), False, []
    for i, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if line.startswith("## "):
            on = line[3:].strip() == "Needs you"
        elif on and line.startswith("- "):
            items.append([i, line])
        elif on and items:
            items[-1][1] += "\n" + line
    for i, text in items:
        asked = set(re.findall(r"\*\*(Q-\d+)\*\*", text))
        if re.search(r"\*\*Built\b", text):
            yield (WARN, rel, i, "a built item under «Needs you»: move it to «Done» (P-035)")
        elif asked and asked <= set(SETTLES.findall(text)):
            yield (WARN, rel, i, "every question here is settled: move the item to «Ready» or «Done» (P-035)")


# fleet P-071 (W-174): the backlog's rules, checked by fleet's shared script (its copy in
# .claude/hooks); 0 since 14 Dec (41 Ready items given their **Left:** or moved to Done): any fault fails
BACKLOG_FAULTS = 0
# fleet P-074 (W-174): CLAUDE.md is over its 1.500-word budget (.claude/fleet.toml); it may only shrink
CLAUDE_MD_WORDS = 1494


def check_backlog(root, files):
    script = root / ".claude/hooks/backlog-check.py"
    if script.exists():
        import subprocess
        out = subprocess.run([sys.executable, str(script), "-q"], capture_output=True, text=True, cwd=root).stdout
        # entries past their 7 days grow with the calendar alone: a note, fixed by `--archive`
        aged = [l for l in out.splitlines() if l.startswith("FAULT") and "older than" in l]
        faults = [l for l in out.splitlines() if l.startswith("FAULT") and l not in aged]
        for l in aged:
            yield (WARN, "docs/spec/changes/BACKLOG.md", None, l[6:] + " (backlog-check --archive)")
        level = ERR if len(faults) > BACKLOG_FAULTS else WARN
        if faults:
            yield (level, "docs/spec/changes/BACKLOG.md", None,
                   f"backlog-check: {len(faults)} fault(s), at most {BACKLOG_FAULTS} (fleet P-071; run .claude/hooks/backlog-check.py)")
    claude = root / "CLAUDE.md"
    if claude.exists():
        words = len(claude.read_text(encoding="utf-8").split())
        if words > CLAUDE_MD_WORDS:
            yield (ERR, "CLAUDE.md", None, f"{words} words: over its budget (1.500) and grown past {CLAUDE_MD_WORDS} (fleet P-074)")
        elif words > 1500:
            yield (WARN, "CLAUDE.md", None, f"{words} words, budget 1.500 (fleet P-074): it only shrinks")


STUDY = re.compile(r"study since (\d{4}-\d\d-\d\d), (?:by (\S.*)|nobody(?:, put off (\d{4}-\d\d-\d\d): \S)?)")
STUDY_FIRST = re.compile(r"\b(?:needs|waits on|waits for|after) (?:a|its|the) study\b|\b(?:a|its|the) study first\b|: a study\.", re.I)
STUDY_DAYS = 14


def check_studies(root, files, today=None):
    """An open item that waits on a study names who does it; with nobody on it for 14 days it fails (25 Dec: hydration,
    satiety and goals had stood «a study first» since 4 and 8 Dec). In CI the date alone only warns."""
    path = root / SPEC / "changes" / "BACKLOG.md"
    if not path.exists():
        return
    import datetime
    import os
    today = today or datetime.date.today()
    rel, on = str(path.relative_to(root)), False
    for i, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if line.startswith("## "):
            on = line[3:].split(",")[0].strip() in ("Needs you", "Ready", "Later")
        if not on:
            continue
        m = STUDY.search(line)
        if not m:
            if STUDY_FIRST.search(re.sub(r"«[^»]*»", "", line)):
                yield (ERR, rel, i, "it waits on a study: add «study since <date>, by <who>» or «nobody, put off <date>: <why>»")
        elif not m[2]:
            days = (today - datetime.date.fromisoformat(m[3] or m[1])).days
            if days > STUDY_DAYS:
                yield (WARN if os.environ.get("CI") else ERR, rel, i,
                       f"a study first, nobody on it for {days} days: give it to someone, or put it off with today's date and why")


def check_kit_list(root, files):
    """design.md's «The pieces that exist» names only what the kit exports (18 Dec: three names had
    been renamed by step 2 and the rule still said the old ones)."""
    rule, index = root / ".claude/rules/design.md", root / "packages/kit/src/index.ts"
    if not (rule.exists() and index.exists()):
        return
    text = rule.read_text(encoding="utf-8")
    start = text.find("## The pieces that exist")
    if start < 0:
        return
    end = text.find("\n## ", start + 3)
    exported = set(re.findall(r"\b[A-Z][A-Za-z]+\b", index.read_text(encoding="utf-8")))
    for name in sorted(set(re.findall(r"`([A-Z][A-Za-z]+)`", text[start:end])) - exported):
        yield (ERR, ".claude/rules/design.md", None,
               f"«The pieces that exist» names `{name}`: packages/kit/src/index.ts does not export it")


CHECKS = [check_lengths, check_conflicts_and_empty, check_placeholders,
          check_adrs, check_md_links, check_skills, check_todos, check_spec,
          check_built_needs_a_test, check_orca, check_answer_marks, check_needs_settled,
          floors.check, condense.check, check_backlog, check_studies, check_kit_list]


# -------------------------------- runner --------------------------------------
def main():
    strict = "--strict" in sys.argv
    root = Path(__file__).resolve().parent.parent
    files = {}
    for p in walk(root):
        if p.suffix in CFG["source_exts"] or p.suffix == ".md":
            lines = read(p)
            if lines is not None:
                files[p] = lines

    findings = []
    for chk in CHECKS:
        findings.extend(chk(root, files))

    order = {ERR: 0, WARN: 1, INFO: 2}
    findings.sort(key=lambda f: (order[f[0]], f[1], f[2] or 0))
    for level, path, line, msg in findings:
        loc = f"{path}:{line}" if line else path
        print(f"[{level:5}] {loc} -- {msg}")

    errs = sum(1 for f in findings if f[0] == ERR)
    warns = sum(1 for f in findings if f[0] == WARN)
    print(f"\nChecked {len(files)} files: {errs} error(s), {warns} warning(s).")
    fail = errs > 0 or (strict and warns > 0)
    print("RESULT: FAIL" if fail else "RESULT: OK")
    sys.exit(1 if fail else 0)


if __name__ == "__main__":
    main()
