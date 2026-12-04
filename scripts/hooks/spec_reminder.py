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
# The sweep is due past this many items under «Needs your answer» (his 4 Dec, W-75: «il numero…
# aumenta»; Q-307 (a)): `/triage tutto` groups by macro session and closes what is obsolete.
SWEEP_OVER = 30
HEAD = 160
to_answer = [l for l in section(backlog, "Needs your answer") if re.match(r"^- \*\*(Q|W)-\d+\*\* ", l)]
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

# What is due (his 29 Nov: «Devi anche dirmi ogni volta quando devo fare il comando… tu mi devi
# guidare»): counted here, so the session says it unprompted, with the words to type.
RULES_LOG = ROOT / "RULES_LOG.md"
rules = RULES_LOG.read_text(encoding="utf-8").splitlines() if RULES_LOG.exists() else []
rules_open = [l for l in section(rules, "Open") if l.startswith("- ")]
# Open questions, not items (RULES_LOG 2 Dec: the old count took 3 settled W items as «due»): a
# `**Q-nnn**` bullet in BACKLOG's live sections or an open change's proposal, with no settling
# line after it inside its item, and no «Q-nnn (x)» taken or answered anywhere.
SETTLED = re.compile(r"his answer|his word|taken|took|refused|answered|withdrawn|dropped|parked"
                     r"|no question open|his «yc»|by his yc", re.I)
QLINE = re.compile(r"^\s*- \*\*(Q-\d+)\*\*")


def open_questions(lines: list[str]) -> list[str]:
    out = []
    for i, l in enumerate(lines):
        m = QLINE.match(l)
        if not m:
            continue
        j = i + 1
        while j < len(lines) and not lines[j].startswith(("- ", "#")):
            j += 1
        if not SETTLED.search("\n".join(lines[i:j])):
            out.append(m.group(1))
    return out


# Asked: the questions of the live sections and the open proposals. Settled: an answer line
# anywhere — under «Done» and in the archive of «Done» too (4 Dec: the answer lines had to stay
# under «Needs your answer» to be seen, so answered items never left it; W-75).
_done_files = sorted(CHANGES.glob("archive/BACKLOG-done-*.md")) if CHANGES.exists() else []
_qtext = backlog + [l for f in _done_files for l in f.read_text(encoding="utf-8").splitlines()]
# One section at a time: a question that ends its section must not read on into the next one
# (4 Dec: Q-309, last under «Needs your answer», took «answered» from the table under «Ready»).
answers = [q for name in ("Needs your answer", "Ready, in order", "Waiting for you")
           for q in open_questions(section(backlog, name))]
for _c in open_changes:
    _p = CHANGES / _c / "proposal.md"
    _lines = _p.read_text(encoding="utf-8").splitlines() if _p.exists() else []
    _qtext += _lines
    answers += open_questions(_lines)
answers = [q for q in dict.fromkeys(answers)
           if not any(re.search(re.escape(q) + r" \([a-z]\)", l) and SETTLED.search(l) for l in _qtext)]
# Answers given for a group (3 Dec: 17 settled questions printed as due): an answer bullet whose
# bold head names its questions and a date follows («- **Q-129…Q-136** — 29 Nov, his «yc»…»,
# «- **Q-75** — 28 Nov, his fourth «yc»»), or a range or list taken on a settling line
# («**Taken:** Q-244…Q-249 (a)»). Only the head or the taken range counts, never a question
# merely named on a settling line («Q-142 (his data) stays asked»).
_ID = r"Q-\d+(?:\s*(?:…|\.\.\.|–|,)\s*Q-\d+)*"
_HEAD = re.compile(r"^\s*- \*\*(" + _ID + r")\*\* — \d+ \w+")
_TAKEN = re.compile(r"(" + _ID + r") \([a-z]\)")


def _ids(group: str) -> set[str]:
    """«Q-129…Q-136» and «Q-139, Q-140» as the questions they name."""
    out: set[str] = set()
    for a, sep, b in re.findall(r"Q-(\d+)(?:\s*(…|\.\.\.|–)\s*Q-(\d+))?", group):
        out |= {f"Q-{n}" for n in range(int(a), int(b) + 1)} if sep else {f"Q-{a}"}
    return out


_settled: set[str] = set()
for _l in _qtext:
    _m = _HEAD.match(_l)
    if _m:
        _settled |= _ids(_m.group(1))
    if SETTLED.search(_l):
        for _g in _TAKEN.findall(_l):
            _settled |= _ids(_g)
answers = [q for q in answers if q not in _settled]
# Refused today (RULES_LOG 1 Dec, W-31 twice): a study first, never straight to a drawing; once
# the study is done and he gave a direction, the next round goes on the same day (his 2 Dec;
# design.md rule 3). The item carries the fixed mark `**Refused D Mon**`.
from datetime import date
_today = date.today()
_mark = f"**Refused {_today.day} {_today.strftime('%b')}**"
refused_today: set[str] = set()
_item = None
for _l in backlog:
    _m = re.match(r"^- \*\*(W-\d+)\*\*", _l)
    if _m:
        _item = _m.group(1)
    elif not _l.startswith(" "):
        _item = None
    if _item and _mark in _l:
        refused_today.add(_item)
due = [
    *([f"REFUSED TODAY: {', '.join(sorted(refused_today))} — a study first; after the study and his direction, draw at once (no waiting a day)"]
      if refused_today else []),
    *([f"DUE: /triage — {len(inbox_open)} open inbox line(s)"] if inbox_open else []),
    *([f"DUE: /triage tutto — {len(to_answer)} items under «Needs your answer» (over {SWEEP_OVER}): "
       "the sweep by macro session; his words to type: «triage tutto»"] if len(to_answer) > SWEEP_OVER else []),
    *([f"DUE: /tune-rules — {len(rules_open)} open entries in RULES_LOG.md (two alike are enough)"]
      if len(rules_open) >= 2 else []),
    *([f"DUE: his answer on {', '.join(answers)} — open each, write it out whole with your pick"]
      if answers else []),
]

# The PRs the handoff names, with their live state (RULES_LOG 29 Nov #420, 1 Dec #423: the
# handoff called a merged PR open). One gh call; offline it says so instead.
handoff_text = HANDOFF.read_text(encoding="utf-8") if HANDOFF.exists() else ""
named = sorted(set(map(int, re.findall(r"#(\d{3,})", handoff_text))))
if named:
    import subprocess
    try:
        out = subprocess.run(["gh", "pr", "list", "--state", "all", "--limit", "60", "--json", "number,state"],
                             capture_output=True, text=True, timeout=6, cwd=ROOT).stdout
        states = {p["number"]: p["state"] for p in json.loads(out or "[]")}
        due.append("PRs in the handoff (live): " + ", ".join(f"#{n} {states.get(n, '?')}" for n in named)
                   + " — trust this over the handoff's words.")
    except Exception as e:  # noqa: BLE001 — offline or no gh: say it, never fail the hook
        due.append(f"PRs in the handoff: state not checked ({type(e).__name__}); run gh pr view first.")
if due:
    due.append("Say what is due to him in the first reply, with the exact words to type (one «Your next step»).")

text = [
    "SPEC FIRST: read docs/spec/product.md, model.md, patterns.md (and the domains/ file you touch) "
    "before any design or code; cite the requirement IDs you follow (PRD-, MOD-, PAT-, VIS-, FD-, TR-, BD-, PL-, DT-). "
    "Every request or opinion of the user goes at once, in his words, into the open change's proposal.md "
    "or docs/spec/changes/BACKLOG.md — chat words too, and never only stored: placed in their macro session and "
    "formalized in the same commit (the `/triage` skill's three steps). A spec change is a folder in docs/spec/changes/ (proposal, delta, tasks).",
    f"Open change: {', '.join(open_changes) if open_changes else 'none'}",
    *due,
    *([f"INBOX: {len(inbox_open)} open line(s) in ~/Syncthing/Inbox/lifeos.md — offer /triage:",
       *[f"  {l}" for l in inbox_open]] if inbox_open else []),
    # each item by its ID and its head, the whole read in BACKLOG when the topic touches it
    # (his «yc» on Q-321 (a), 4 Dec: the items whole were 94 % of a 25 KB note)
    f"Backlog ({len(open_items)} open, never pick silently; whole in BACKLOG.md):",
    *[f"  {c[:HEAD]}…" if len(c) > HEAD else f"  {c}" for c in open_items],
    *reading,
]
print(json.dumps({"hookSpecificOutput": {"hookEventName": "SessionStart",
                                         "additionalContext": "\n".join(text)}}))
