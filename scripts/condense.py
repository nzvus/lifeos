#!/usr/bin/env python3
"""
condense.py -- the refactor's ledger (DT-65; change 2026-12-13-condense; his W-122, W-178, W-187).

«Half the code, one door per job» is held by counts taken from the code, stored in
`scripts/condense.json`. `check.py` runs `check`.

    python3 scripts/condense.py          # every count, now against stored
    python3 scripts/condense.py --save   # store the counts (only after a drop, or a rise said in the PR)

Two kinds of count:
  hands  one job done by hand in many places. Once its door is built the count is `held`: a rise
         fails, a drop must be saved (it only shrinks). Before that, a rise is said (WARN).
  size   lines and bytes: a rise is said (WARN) — a new feature may add lines, never held hands
No bound exists for lines (floors.md 6): a rule and a count, never called a proof.
"""
import json
import re
import sys
from pathlib import Path

LEDGER = "scripts/condense.json"
ERR, WARN = "ERROR", "WARN"
ZONES = ("app", "features", "core", "i18n")
HISTORY = re.compile(r"\b\d{1,2} (?:Sep|Oct|Nov|Dec|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug)\b|§\d+")
# A database write: Drizzle's insert, an update or delete on the client (`db`, `tx`) or chained to
# its `set` / `where` / `returning`, or raw SQL that writes. Not a Map's or Set's `delete`, nor a
# hash's `update` (5 of the 162 at the start, 6 of 32 on 15 Dec; change 2026-12-15-write-door task 8).
WRITE = re.compile(r"\.insert\(|\b(?:db|tx|trx)\)?\s*\.(?:update|delete)\(|\.update\([^()]*\)\s*\.set\("
                   r"|\.delete\([^()]*\)\s*\.(?:where|returning)\(|sql`\s*(?i:insert|update|delete)\b")
SETTER = re.compile(r"^export (?:async )?function set[A-Z]\w*", re.M)
ACTION = re.compile(r"^export (?:async )?function \w+|^export const \w+ = (?:async|action)", re.M)
# `core` folders that may write by hand: the door itself, the schema and client, the v1 loader,
# and the sync, which stores a device's rows as they arrive (ADR-0070; Q-593 (a)).
DOOR = ("verbs", "db", "convert", "sync")
# The export loader: was core/convert, moved 13 Dec (Q-530 (a)). It writes the whole account by
# hand (write-door plan line 2: «the one place outside `db` and the loader»; its undo is the dump,
# ADR-0003) and reads rows by kind name.
LOADER = "packages/core/src/account/load-file.ts"


def code_files(root):
    """(path, zone) of every code file: core, the web shell and the kit, tests and generated apart."""
    for base, zone_of in ((root / "packages/core/src", lambda p: "core"),
                          (root / "shells/web/src", lambda p: p[0] if p[0] in ZONES else "src"),
                          (root / "packages/kit/src", lambda p: "kit")):
        if not base.exists():
            continue
        for f in sorted(base.rglob("*.ts*")):
            n = f.name
            if f.suffix not in (".ts", ".tsx") or ".test." in n or ".generated." in n or n.endswith(".d.ts"):
                continue
            yield f, zone_of(f.relative_to(base).parts)


def comment_lines(text):
    """The comment lines of a TypeScript text (line and block comments; a line that starts one)."""
    block = False
    for line in text.split("\n"):
        s = line.strip()
        if not s:
            continue
        if block:
            yield s
            block = "*/" not in s
        elif s.startswith("//"):
            yield s
        elif s.startswith("/*") or s.startswith("{/*"):
            yield s
            block = "*/" not in s


def type_keys(root):
    path = root / "eslint/type-keys.json"
    if not path.exists():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    return sorted({k for v in data.values() if isinstance(v, list) for k in v}, key=len, reverse=True)


def counts(root):
    """{"hands": {...}, "size": {...}} from the code as it is."""
    size = {f"lines {z}": 0 for z in (*ZONES, "kit")}
    hands = {"compares with a kind's name": 0, "writes in core outside the door": 0,
             "set… functions in core": 0, "server actions": 0, "comment lines of history": 0,
             "css rules styling a piece by its place": 0}
    size["comment bytes"] = 0
    by_file = {}
    keys = type_keys(root)
    alt = "|".join(map(re.escape, keys))
    compare = re.compile(rf'(?:===|!==|case)\s*"(?:{alt})"|"(?:{alt})"\s*(?:===|!==)') if keys else None
    for f, zone in code_files(root):
        text = f.read_text(encoding="utf-8")
        rel = f.relative_to(root).as_posix()
        size[f"lines {zone}"] = size.get(f"lines {zone}", 0) + text.count("\n")
        coms = list(comment_lines(text))
        size["comment bytes"] += sum(len(c) for c in coms)
        hands["comment lines of history"] += sum(1 for c in coms if HISTORY.search(c))
        in_core = rel.startswith("packages/core/src/")
        folder = rel.split("/")[3] if in_core else ""  # packages/core/src/<folder>
        if compare and not rel.startswith(("packages/core/src/kinds/", "packages/core/src/db/", LOADER, "packages/core/src/account/export-file.ts")):
            n = sum(len(compare.findall(line)) for line in text.split("\n") if not line.strip().startswith(("//", "*")))
            hands["compares with a kind's name"] += n
            if n:
                by_file[rel] = n
        if in_core and folder not in DOOR and not folder.endswith(".ts") and rel != LOADER:
            hands["writes in core outside the door"] += len(WRITE.findall(text))
        if in_core:
            hands["set… functions in core"] += len(SETTER.findall(text))
        if re.match(r"""\s*["']use server["']""", text):
            hands["server actions"] += len(ACTION.findall(text))
    css = root / "packages/kit/styles/kit.css"
    if css.exists():
        text = css.read_text(encoding="utf-8")
        size["lines css"] = text.count("\n")
        bare = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
        hands["css rules styling a piece by its place"] = sum(
            1 for sel in re.findall(r"([^{}]+)\{[^{}]*\}", bare)
            if len(set(re.findall(r"\.k-([a-z0-9]+)", sel))) > 1)
    size["lines in all"] = sum(v for k, v in size.items() if k.startswith("lines "))
    return {"hands": hands, "size": size, "by_file": by_file}


def load(root):
    path = root / LEDGER
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


LEFT = "scripts/type-keys-left.tsv"


def left(root):
    """{file: count} of the named list (Q-543 (a)), or None with no list."""
    path = root / LEFT
    if not path.exists():
        return None
    rows = [l.split("\t") for l in path.read_text(encoding="utf-8").splitlines()
            if l and not l.startswith("#")][1:]
    return {r[0]: int(r[1]) for r in rows}


def check(root, _files=None):
    """Findings for check.py: (level, path, line, message)."""
    ledger = load(root)
    if ledger is None:
        return
    now = counts(root)
    listed = left(root)
    if listed is not None:
        for f in sorted(set(listed) | set(now["by_file"])):
            n, m = now["by_file"].get(f, 0), listed.get(f, 0)
            if n > m:
                yield (ERR, f, None, f"{n} compares with a type's name, {m} listed in {LEFT}: read a declaration (MOD-02)")
            elif n < m:
                yield (ERR, LEFT, None, f"{f}: {m} listed, {n} left: shrink its row in the same commit")
    held = set(ledger.get("held", []))
    for key in sorted(held - set(ledger.get("hands", {}))):
        yield (ERR, LEDGER, None, f"`held` names «{key}», which is not a count of `hands`")
    for key, stored in ledger.get("hands", {}).items():
        n = now["hands"].get(key, 0)
        if n > stored and key in held:
            yield (ERR, LEDGER, None, f"«{key}» rose {stored} → {n}: a held count only shrinks (DT-65); use the door")
        elif n > stored:
            yield (WARN, LEDGER, None, f"«{key}» rose {stored} → {n}: its door is not built yet; say why in the PR, then `--save`")
        elif n < stored:
            yield (ERR, LEDGER, None, f"«{key}» dropped {stored} → {n}: `python3 scripts/condense.py --save` in the same commit")
    for key, stored in ledger.get("size", {}).items():
        n = now["size"].get(key, 0)
        if n > stored:
            yield (WARN, LEDGER, None, f"«{key}» rose {stored} → {n} (target {ledger.get('target', '?')} lines in all): say why in the PR, then `--save`")


def main():
    root = Path(__file__).resolve().parent.parent
    now, ledger = counts(root), load(root) or {}
    if "--save" in sys.argv:
        ledger = {"about": ledger.get("about") or "The refactor's ledger (DT-65): hands only shrink, a rise in size is said. `python3 scripts/condense.py`.",
                  "target": ledger.get("target") or now["size"]["lines in all"] // 2,
                  "held": ledger.get("held") or ["compares with a kind's name"],
                  "start": ledger.get("start") or {k: now[k] for k in ("hands", "size")},
                  **{k: now[k] for k in ("hands", "size")}}
        text = json.dumps(ledger, ensure_ascii=False, indent=2) + "\n"
        # as prettier writes it: a short list on one line
        text = re.sub(r"\[\n\s+((?:\"[^\"\n]*\",?\s*)+)\n\s+\]",
                      lambda m: "[" + ", ".join(re.findall(r"\"[^\"\n]*\"", m.group(1))) + "]"
                      if len(m.group(1)) < 70 else m.group(0), text)
        (root / LEDGER).write_text(text, encoding="utf-8")
    for kind in ("hands", "size"):
        for key, n in now[kind].items():
            stored = ledger.get(kind, {}).get(key)
            first = ledger.get("start", {}).get(kind, {}).get(key)
            print(f"{kind:6}{key:44}{n:>9}" + (f"   stored {stored}" if stored not in (None, n) else "")
                  + (f"   at the start {first}" if first not in (None, n) else ""))
    if ledger.get("target"):
        print(f"target: {ledger['target']} lines in all (half of the start)")


if __name__ == "__main__":
    main()
