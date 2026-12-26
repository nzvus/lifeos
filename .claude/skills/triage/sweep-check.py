#!/usr/bin/env python3
"""The triage check (Q-307 (a), 4 Dec): nothing of his is lost when the backlog is rearranged.

Compares docs/spec/changes/BACKLOG.md as it is now with a git revision (default HEAD):
- every item head (`- **Q-12**`, `- **W-7**`) of the old file is still a head in the new one
  (open, under «Done», or in `archive/BACKLOG-done-*.md`), or stands in the head of the open item that
  took it in, «(with W-251, W-262)»: ids stay, an item is closed or joined, never deleted;
- every «quote» of 40 characters or more in the old file is in the new one word for word,
  there, in the archive of «Done», in the words' archive (`*-backlog-words.md`), in a backlog kept
  whole (`*-backlog-before.md`), or in an open change's proposal (his words moved there);
- the counts per section, before and after.
Exit 1 on a lost head or quote. Usage: sweep-check.py [revision]
"""
import collections
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
REL = "docs/spec/changes/BACKLOG.md"
HEAD = re.compile(r"^- \*\*((?:Q|W)-\d+)\*\*")
JOINED = re.compile(r"\((?:with|made of) ([^()]*)\)")
QUOTE = re.compile(r"«([^«»]{40,})»")


def heads(text: str) -> dict[str, str]:
    """Each item head and the section it is under."""
    out, sec = {}, ""
    for line in text.splitlines():
        if line.startswith("## "):
            sec = line[3:].strip()
        m = HEAD.match(line)
        if m:
            out.setdefault(m.group(1), sec)
    return out


def joined(text: str) -> dict[str, str]:
    """The ids an open item's head says it took in, each with that item."""
    out = {}
    for line in text.splitlines():
        m = HEAD.match(line)
        for group in JOINED.findall(line) if m else []:
            out.update({i: m.group(1) for i in re.findall(r"\b[QW]-\d+\b", group)})
    return out


def flat(text: str) -> str:
    return re.sub(r"\s+", " ", text)


rev = sys.argv[1] if len(sys.argv) > 1 else "HEAD"
old = subprocess.run(["git", "show", f"{rev}:{REL}"], capture_output=True, text=True, cwd=ROOT, check=True).stdout
new = (ROOT / REL).read_text(encoding="utf-8")
CH = ROOT / "docs/spec/changes"
# two archives: a sweep's own file, and `backlog-check.py --archive`'s BACKLOG_ARCHIVE.md (W-174)
done = "".join(
    p.read_text(encoding="utf-8")
    for p in [*sorted(CH.glob("archive/BACKLOG-done-*.md")), *CH.glob("BACKLOG_ARCHIVE.md")]
)
kept = [*CH.glob("archive/*-backlog-words.md"), *CH.glob("archive/*-backlog-before.md"), *CH.glob("*/proposal.md")]
around = new + done + "".join(p.read_text(encoding="utf-8") for p in kept)

old_heads, new_heads = heads(old), heads(new)
for h in heads(done):  # closed and moved to the archive file: still a head, under «Done»
    new_heads.setdefault(h, "Done (archive)")
for h, into in joined(new).items():
    new_heads.setdefault(h, f"joined, in {into}")
lost_heads = sorted(set(old_heads) - set(new_heads), key=lambda i: (i[0], int(i[2:])))
new_flat = flat(around)
lost_quotes = [q for q in dict.fromkeys(QUOTE.findall(flat(old))) if q not in new_flat]

sections = list(dict.fromkeys([*old_heads.values(), *new_heads.values()]))
before, after = collections.Counter(old_heads.values()), collections.Counter(new_heads.values())
print(f"{'section':<22}{rev:>8}{'now':>6}")
for s in sections:
    print(f"{s:<22}{before[s]:>8}{after[s]:>6}")
moved = sorted(i for i in old_heads if i in new_heads and old_heads[i] != new_heads[i])
print(f"moved to another section: {len(moved)}" + (f" ({', '.join(moved)})" if moved else ""))
added = sorted(set(new_heads) - set(old_heads))
print(f"new heads: {len(added)}" + (f" ({', '.join(added)})" if added else ""))
for h in lost_heads:
    print(f"LOST HEAD: {h} (was under «{old_heads[h]}») — close it under «Done», never delete it")
for q in lost_quotes:
    print(f"LOST QUOTE: «{q[:90]}…»")
sys.exit(1 if lost_heads or lost_quotes else 0)
