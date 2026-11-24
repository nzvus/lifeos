#!/usr/bin/env python3
"""SessionStart hook: point every session at the spec and list what is open (ADR-0061, PRD-43).

The user, 30 Oct: «molte scelte… ogni volta te le dimentichi». Prints the hook JSON that
Claude Code injects as context: what to read, the open change, the open lines of his inbox
(`~/Syncthing/Inbox/lifeos.md`, fleet's shape) and the backlog's items waiting for him (Q-28).
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CHANGES = ROOT / "docs/spec/changes"
BACKLOG = CHANGES / "BACKLOG.md"
INBOX = Path.home() / "Syncthing/Inbox/lifeos.md"


def section(lines: list[str], *names: str) -> list[str]:
    """The lines under the `## ` headings named, up to the next heading."""
    out, on = [], False
    for l in lines:
        if l.startswith("## "):
            on = l[3:].strip() in names
        elif on:
            out.append(l)
    return out


backlog = BACKLOG.read_text(encoding="utf-8").splitlines() if BACKLOG.exists() else []
open_items = [l[2:] for l in section(backlog, "Needs your answer", "Ready, in order")
              if re.match(r"^- \*\*(Q|W)-\d+\*\* ", l)]
inbox = INBOX.read_text(encoding="utf-8").splitlines() if INBOX.exists() else []
inbox_open = [l for l in section(inbox, "Open") if l.startswith("- ")]
open_changes = sorted(p.name for p in CHANGES.iterdir() if p.is_dir() and p.name != "archive") if CHANGES.exists() else []

# The handoff's reading list for the next topic (his 21 Nov: «dire cosa andarsi a rileggere ogni
# volta o cercare»): printed whole, so a new session starts from the material, not from a summary.
HANDOFF = Path.home() / ".claude/plans/handoff-lifeos.md"
read_first: list[str] = []
if HANDOFF.exists():
    lines = HANDOFF.read_text(encoding="utf-8").splitlines()
    start = next((i for i, l in enumerate(lines) if l.startswith("## READ FIRST")), None)
    if start is not None:
        end = next((i for i in range(start + 1, len(lines)) if lines[i].startswith("## ")), len(lines))
        read_first = lines[start:end]
reading = (
    ["READ FIRST (from the handoff) — read each before proposing, quote back the lines you use:", *read_first]
    if read_first
    else ["WARNING: the handoff has no «## READ FIRST» list. Before proposing anything, find his words "
          "(the open change's proposal.md), the rule IDs and the ORCA rows of the topic, and write the list."]
)

text = [
    "SPEC FIRST: read docs/spec/product.md, model.md, patterns.md (and the domains/ file you touch) "
    "before any design or code; cite the requirement IDs you follow (PRD-, MOD-, PAT-, VIS-, FD-, TR-, BD-, PL-, DT-). "
    "Every request or opinion of the user goes at once, in his words, into the open change's proposal.md "
    "or docs/spec/changes/BACKLOG.md. A spec change is a folder in docs/spec/changes/ (proposal, delta, tasks).",
    f"Open change: {', '.join(open_changes) if open_changes else 'none'}",
    *([f"INBOX: {len(inbox_open)} open line(s) in ~/Syncthing/Inbox/lifeos.md — offer /triage:",
       *[f"  {l}" for l in inbox_open]] if inbox_open else []),
    f"Backlog ({len(open_items)} open, never pick silently):",
    *[f"  {c}" for c in open_items],
    *reading,
]
print(json.dumps({"hookSpecificOutput": {"hookEventName": "SessionStart",
                                         "additionalContext": "\n".join(text)}}))
