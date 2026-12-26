#!/usr/bin/env python3
"""backlog-check: is the backlog true? Run in the repo's own gate, before a commit that ends a job.
The master is fleet's features/hooks/backlog-check.py (P-071); a repo's copy is
.claude/hooks/backlog-check.py, identical (`fleet.py conform` compares) or listed under `own`.

Fails (exit 1) on:
  - a Ready item with no `**Left:**` line (Ready = only what Claude can do now);
  - a Ready item whose `**Left:**` says it waits («on <a future date>», a `**Waits on:**` line, or only steps past the repo's current ones:
    `steps_from` in .claude/fleet.toml names the file whose «**Next» paragraph says them): it
    belongs under «Later» (fleet P-106: 44 of 69 Ready items in three repos named a wait, 18 Dec);
  - a «Later» item with no `**Waits on:**` line, or whose `**Waits on:**` names a date now past or
    an id now under «Done» (it is due: back to Ready);
  - a «Later» item that this work adds, or whose `**Waits on:**` it changes, when that line names the user and the
    item has no `**Not asked:**` line that holds (checklog.asked_gap): it is a «Needs you» item, or it says why the user
    is not asked, and until when (P-123: a yes of 20 Dec waited on their finger under «Later», untold);
  - an item under «Proposed differently»: the section is gone (P-106: an open one is a question,
    a taken one is «Decided by Claude»);
  - a «Needs you» item with neither an `**Answer:**` line (a word to pick) nor a `**Yours:**` line
    (a step only the user's hands can do), or a `**Yours:**` item with no `Closes when:` (a thing only to
    look at is not put there: Done, as «not seen»); a «Needs your answer» or «Waiting for you» section
    (gone, P-106: one «Needs you» since lifeos Q-599 (a));
  - a line of the inbox's Done whose words are now in another section than it says;
  - an open inbox line whose ids, among this backlog's, are all under Done (a folder backlog: `status: done`):
    its job landed and the line did not move (P-116; not a line dated after the item closed); an id the backlog does not hold is not counted;
  - a closed entry («Decided by Claude», «Proposed differently», «Done») older than the repo's
    `archive_days` (.claude/fleet.toml; none = 7) still in the backlog: `--archive` moves each,
    word for word, to the same section of BACKLOG_ARCHIVE.md beside it (newest on top);
    an entry with `Review: <date>` and no `Reviewed <date>: …` line stays, and is named as
    due once its date has passed (a note, not a fault; fleet P-088);
  - an open item (Needs you, Ready, Later) over CAP words, counted outside «…»: the user's quoted words never
    count (fleet P-115 step 1; CAP and how it was counted: fleet features/backlog.md);
  - an open item with more than one history line (a sub-line that starts with its day, or with a word of what was
    done and its day, «Built 2026-12-14», «**Sweep 13 Dec:**»; or a `Was:` line): `--archive` moves
    all but the newest, word for word, to «History of open items» in BACKLOG_ARCHIVE.md; the item keeps its need, its
    labels, the newest line and one `History:` line that says where they went (fleet P-115 step 2);
  - a note, not a fault: a Ready item whose lines have not changed in git for 14 days (a reworded
    `**Left:**` passes the words above, not this: do it, move it to «Later», or say why; P-106);
  - with `archive_handoff = true` in .claude/fleet.toml: a section of HANDOFF.md older than
    that, which the same `--archive` moves, word for word, to HANDOFF_ARCHIVE.md.
An item marked `**Parked D Mon**` where it stands is set aside (features/backlog.md, P-065): the Ready and
Waiting checks skip it (P-071; cse-vault's report, 14 Dec: a parked mark in place faulted under Waiting).
A folder backlog (fleet's patterns/) has no sections: only the handoff part and the open inbox lines run (P-106 decision 3, P-116).
Why (the user to dotfiles, where this was first built): 10 Dec «non le togli mai dall'inbox,
non vedi mai a che livello stai, cioè non aggiorni mai il backlog»; 11 Dec «devi smetterla di
mettere tutto in Waiting for you»; 11 Dec «Ricordati di eliminare le cose da Il backlog perché
non mi pare che avvenga». `-q` prints only faults.
"""
import datetime
import pathlib
import re
import sys
import tomllib

try:  # P-094: each run and alarm is logged, so silent runs and false alarms can be counted (checklog.py)
    from checklog import alarm, ran
except ImportError:  # no checklog beside it, or an older one: the note is still printed (`conform` names the gap)
    alarm = ran = lambda *_a, **_k: ""
try:  # P-108: the one reader of a heading's lines; without it every count would be wrong, so stop, loud
    from checklog import (asked_gap, backlog_items, fleet_home, names_user, label_text, near_day, waits_on, A_DAY,
                          unsaid, ITEM_ID, MONTHS, PARKED)
except ImportError:
    sys.exit("backlog-check: no checklog.py with backlog_items() and fleet_home() beside it (copy fleet features/hooks/checklog.py; "
             "`fleet.py conform` names the gap)")
ran("backlog-check")

root = next((d for d in pathlib.Path(__file__).resolve().parents if (d / ".claude/fleet.toml").is_file()), None)
if root is None:
    sys.exit("backlog-check: no .claude/fleet.toml above " + str(pathlib.Path(__file__).resolve()))
conf = tomllib.loads((root / ".claude/fleet.toml").read_text(encoding="utf-8"))
BACKLOG = root / conf.get("backlog", "BACKLOG.md")
FOLDER = BACKLOG.is_dir()   # fleet's patterns/: no sections; the handoff and the inbox's open lines (P-106 decision 3, P-116)
ARCHIVE = BACKLOG.parent / "BACKLOG_ARCHIVE.md"
HANDOFF = bool(conf.get("archive_handoff"))
inbox = pathlib.Path(conf.get("inbox", "INBOX.md")).expanduser()
inbox = inbox if inbox.is_absolute() else root / inbox
quiet = "-q" in sys.argv
KEEP_DAYS = int(conf.get("archive_days", 7))   # a closed entry stays this long in the backlog
CLOSED = ["Decided by Claude", "Proposed differently", "Done"]
TODAY = datetime.date.today()
OPEN = ("needs you", "ready", "later")   # who moves next: the user, Claude now, nobody yet (P-106)
# shortcut: one cap for every repo, the 80th percentile of 101 open items in 4 repos on 2026-12-21 (fleet
# features/backlog.md «Size cap»); set again at P-115's review from the items then
CAP = 508
# a history line (P-115 step 2), read from the four repos' open items on 21 Dec: an indented line that starts
# with a day («**18 Dec, his «ap yc»:**» lifeos, «- 11 Dec, …» dotfiles, «- 2026-12-01 …»), or with a word of what
# was done and then its day («Built 2026-12-14 (`ap`)» cse-vault, «**Sweep 13 Dec — stays:**» and «**Done (Claude,
# 12 Dec):**» lifeos, «Tried 21 Dec» and «Session of 21 Dec» dotfiles), or a `Was:` line. What reads the need is
# never one: «Read as», «Counted», «Found», «Rests on», «Study», «His words, 18 Dec», «You, 2026-12-17».
# shortcut: a word list, not a grammar; a new progress word joins the list when a repo uses it
DAY = r"(20\d\d-\d\d-\d\d|\d{1,2} (?:" + "|".join(MONTHS) + r")\b)"
DONE_WORDS = r"(?:Built|Done|Sweep|Seen|Tried|Moved|Answered|Drawn|Session of|Clean trial|\(\d+\) done)\b"
HIST = re.compile(r"^(\s+)(- )?(?:\*\*)?(?:" + DAY + "|" + DONE_WORDS + r"[^\n:]{0,30}?\b" + DAY + r"|Was:)")
HISTORY = "History of open items"   # the archive's section: dotfiles' name for it since 20 Dec (its Q135), one name
POINTER = re.compile(r"^\s+History: BACKLOG_ARCHIVE\.md «" + HISTORY + r"», moved \S+$")
LABELS = ("**Left:**", "**Waits on:**", "**Answer:**", "**Yours:**", "Closes when")   # never moved


def words(text):
    """Words outside «…»: the user's quoted words never count (P-115, pre-mortem 2). A word holds a letter or digit."""
    while (cut := re.sub(r"«[^«»]*»", " ", text)) != text:   # the innermost quote first, so «a «b» c» goes whole
        text = cut
    return sum(1 for w in text.split() if re.search(r"\w", w))


def entry_date(first):
    """The day an entry was closed: «to Done <date>» when its first line says it (a date the item speaks of,
    «your doubt of 7 Dec», is not its day: P-106, lifeos's report 18 Dec), else the latest date that line names
    that is not in the future («on 19 Dec: run…» is a plan, not its day). None when it names none."""
    m = re.search(r"\bto Done (20\d\d-\d\d-\d\d|\d{1,2} (?:%s)[a-z]*(?: 20\d\d)?)" % "|".join(MONTHS), first)
    first = m[1] if m else first
    days = []
    for m in re.finditer(r"\b(20\d\d)-(\d\d)-(\d\d)\b", first):
        try:
            days.append(datetime.date(int(m[1]), int(m[2]), int(m[3])))
        except ValueError:
            pass
    for m in re.finditer(r"\b(\d{1,2}) (%s)[a-z]*\b(?: (20\d\d)\b)?" % "|".join(MONTHS), first):
        try:
            d = datetime.date(int(m[3] or TODAY.year), MONTHS.index(m[2]) + 1, int(m[1]))
        except ValueError:
            continue
        days.append(d if d <= TODAY or m[3] else d.replace(year=d.year - 1))   # «28 Dec», read in January
    days = [d for d in days if d <= TODAY]
    return max(days) if days else None


REVIEW = re.compile(r"\bReview: " + A_DAY + r"\b")   # «2027-01-14», «18 Jan 2027», «28 Dec» (P-124: 18 of 23 in dotfiles)


def open_review(entry):
    """The review date of an entry that rests on a prediction and is not yet reviewed, else None
    (fleet P-088: such an entry is not archived until a `Reviewed <date>: …` line closes it). A day with no year is
    the first one on or after the entry's own day, never the nearest to today: read a year later that is another one.
    shortcut: an entry whose own day has no year either is read as of the last 12 months (entry_date)."""
    text = "\n".join(entry)
    m = REVIEW.search(text)
    if not m or re.search(r"\bReviewed " + A_DAY + r": (confirmed|revised|reversed)\b", text):
        return None
    day, own = near_day(m[1], TODAY), entry_date(REVIEW.sub("", entry[0]))
    if day and own and not re.search(r"20\d\d", m[1]):
        day = near_day(f"{m[1]} {own.year}", TODAY)
        if day and day < own:
            day = near_day(f"{m[1]} {own.year + 1}", TODAY)
    return day


def due_reviews(path):
    """[(first words, date)] of the open reviews whose date has come, in the backlog or its archive (P-124)."""
    if not path.is_file():
        return []
    lines, out, start = path.read_text(encoding="utf-8").split("\n"), [], None
    for i in range(len(lines) + 1):
        if i == len(lines) or lines[i].startswith(("- ", "## ")):
            if start is not None:
                d = open_review(lines[start:i])
                if d and d <= TODAY:
                    out.append((lines[start][2:60], d))
            start = i if i < len(lines) and lines[i].startswith("- ") else None
    return out


def old_entries(path):
    """[(section, first line number, last line number + 1)] of the closed entries past KEEP_DAYS."""
    lines, out, section, start = path.read_text(encoding="utf-8").split("\n"), [], "", None

    def close(end):
        nonlocal start
        if start is not None:
            while end > start + 1 and not lines[end - 1].strip():
                end -= 1                      # the blank line after an entry stays where it is
            d = entry_date(lines[start])
            if d and (TODAY - d).days > KEEP_DAYS and not open_review(lines[start:end]):
                out.append((section, start, end))
        start = None

    for i, line in enumerate(lines):
        if line.startswith("## "):
            close(i)
            section = next((c for c in CLOSED if line[3:].strip().lower().startswith(c.lower())), "")
        elif line.startswith("- ") and section:
            close(i)
            start = i
    close(len(lines))
    return lines, out


def arch_text(arch):
    return arch.read_text(encoding="utf-8") if arch.is_file() else (
        "# Backlog archive\n\nClosed entries of `BACKLOG.md` older than %d days, word for word, newest on top "
        "(`backlog-check --archive` moves them). Search here too: `grep Refused`, an old decision's undo.\n"
        % KEEP_DAYS)


def put(a, sec, block):
    """The archive's text with `block` on top of its section `sec` (made at the end when missing)."""
    head = "## " + sec
    if ("\n" + head + "\n") in a:
        return a.replace("\n" + head + "\n", "\n" + head + "\n" + block + "\n", 1)
    return a.rstrip("\n") + "\n\n" + head + "\n" + block + "\n"


def archive(path, arch):
    """Move the old closed entries to the archive, each under its section's name, newest on top."""
    lines, old = old_entries(path)
    if not old:
        print("backlog-check --archive: nothing older than", KEEP_DAYS, "days")
        return
    a = arch_text(arch)
    moved = {}
    for sec, s0, s1 in old:
        moved.setdefault(sec, []).extend(lines[s0:s1])
    for sec in CLOSED:
        if sec in moved:
            a = put(a, sec, "\n".join(moved[sec]))
    gone = set()
    for _, s0, s1 in old:
        gone.update(range(s0, s1))
    kept = [l for i, l in enumerate(lines) if i not in gone]
    n_lines = len(gone)
    arch.write_text(a, encoding="utf-8")
    path.write_text("\n".join(kept), encoding="utf-8")
    print(f"backlog-check --archive: {len(old)} entries ({n_lines} lines) moved to {arch.name}: "
          + ", ".join(f"{s} {sum(1 for o in old if o[0] == s)}" for s in CLOSED if s in moved))


def history(path):
    """(lines, [(section, item's first line number, [(first, last + 1) of each history block to move])]): an open
    item's history lines but the newest (by the latest past date it names; a tie, the one lower in the file), each with its
    lines. A block that holds a label (`**Left:**`, …) stays: the item keeps them (P-115 step 2)."""
    lines, out, section, start = path.read_text(encoding="utf-8").split("\n"), [], "", None

    def close(end):
        if start is None or section not in OPEN or PARKED.search(lines[start]):
            return
        blocks, i = [], start + 1
        # only at the item's own depth: a dated line under a sub-item («- **Q-389**» then «**Answered 5 Dec:**»,
        # lifeos W-133) is that sub-item's, and moving it would leave the sub-item looking open
        base = min((len(l) - len(l.lstrip()) for l in lines[start + 1:end] if l[:1].isspace() and l.strip()),
                   default=0)   # indented lines only: a «### Session 10» head below an item is not its depth
        while i < end:
            m = HIST.match(lines[i])
            if not m or len(m[1]) != base:
                i += 1
                continue
            j, ind = i + 1, len(m[1])
            # its lines: the deeper ones, and for a head that ends in a colon («**18 Dec, third step (…):**», lifeos
            # W-216) the `- ` list under it; another `- ` line at its depth is the item's own (a «- **Q-7**»)
            head = not m[2] and lines[i].rstrip().endswith((":", ":**"))
            while j < end and lines[j].strip() and (len(lines[j]) - len(lines[j].lstrip()) > ind or (
                    head and lines[j][ind:].startswith("- ") and not HIST.match(lines[j]))):
                j += 1
            if not any(k in l for l in lines[i:j] for k in LABELS):
                blocks.append((entry_date(m[3] or m[4] or "") or datetime.date.min, i, j))
            i = j
        if len(blocks) > 1:
            newest = max(blocks)
            out.append((section, start, [(b[1], b[2]) for b in blocks if b is not newest]))

    for i, line in enumerate(lines):
        if line.startswith("## "):
            close(i)
            start, section = None, line[3:].split(",")[0].strip().lower()
        elif line.startswith("- "):
            close(i)
            start = i
    close(len(lines))
    return lines, out


def history_archive(path, arch):
    """Move the old history lines of the open items to «History of open items» in the archive, word for word, newest on top,
    each group under a line that names its item and the day it moved. The item keeps one line where they went, at
    the first one moved («Drop it if»: the user's words leave an item only with a pointer); an older pointer goes."""
    lines, hist = history(path)
    if not hist:
        print("backlog-check --archive: no open item holds more than one history line")
        return
    groups, gone, pointer = [], set(), {}
    for sec, s, blocks in hist:
        what = " ".join(re.sub(r"[*«»]", "", lines[s][2:]).split()[:8])   # no half quote in the head
        head = f"- From {sec.capitalize()}, {what} …, moved {TODAY}:"
        groups.append("\n".join([head] + [l for b0, b1 in blocks for l in lines[b0:b1]]))
        gone.update(i for b0, b1 in blocks for i in range(b0, b1))
        b0 = blocks[0][0]
        pointer[b0] = " " * (len(lines[b0]) - len(lines[b0].lstrip())) + f"History: BACKLOG_ARCHIVE.md «{HISTORY}», moved {TODAY}"
        end = next((k for k in range(s + 1, len(lines)) if lines[k].startswith(("- ", "## "))), len(lines))
        gone.update(k for k in range(s + 1, end) if POINTER.match(lines[k]))
    arch.write_text(put(arch_text(arch), HISTORY, "\n".join(groups)), encoding="utf-8")
    path.write_text("\n".join(pointer[i] if i in pointer else l for i, l in enumerate(lines)
                              if i in pointer or i not in gone), encoding="utf-8")
    print(f"backlog-check --archive: {len(gone)} history line(s) of {len(hist)} open item(s) moved to {arch.name}")


def handoff_old(path):
    """(lines, index of the first line of the first section older than KEEP_DAYS). HANDOFF.md
    is newest on top, so everything from that heading down is old. None when nothing is."""
    lines = path.read_text(encoding="utf-8").split("\n") if path.exists() else []
    for i, l in enumerate(lines):
        if i and l.startswith(("# ", "## ")):
            d = entry_date(l)
            if d and (TODAY - d).days > KEEP_DAYS:
                return lines, i
    return lines, None


def handoff_archive(path, arch):
    lines, i = handoff_old(path)
    if i is None:
        print("backlog-check --archive: HANDOFF.md has nothing older than", KEEP_DAYS, "days")
        return
    head = ("# Handoff archive\n\nSections of `HANDOFF.md` older than %d days, word for word, newest on top "
            "(`backlog-check --archive` moves them). The why of a past change is searched here too.\n" % KEEP_DAYS)
    old = arch.read_text(encoding="utf-8") if arch.exists() else head
    if arch.exists():  # keep the file's own head (title, blank line, one paragraph): its words may differ per repo (P-079)
        assert old.startswith("# Handoff archive\n\n"), "HANDOFF_ARCHIVE.md: it does not start with «# Handoff archive»"
        end = old.find("\n", len("# Handoff archive\n\n"))
        head = old[:end + 1] if end >= 0 else old
    moved = "\n".join(lines[i:]).strip("\n")
    arch.write_text(head + "\n" + moved + "\n" + old[len(head):], encoding="utf-8")
    path.write_text("\n".join(lines[:i]).rstrip("\n") + "\n", encoding="utf-8")
    print(f"backlog-check --archive: HANDOFF.md, {len(lines) - i} lines moved to {arch.name}")


def dates_in(text):
    """Every date a text names, read as `entry_date` reads them but keeping the future ones."""
    days = []
    for m in re.finditer(r"\b(20\d\d)-(\d\d)-(\d\d)\b", text):
        try:
            days.append(datetime.date(int(m[1]), int(m[2]), int(m[3])))
        except ValueError:
            pass
    for m in re.finditer(r"\b(\d{1,2}) (%s)[a-z]*\b(?: (20\d\d))?" % "|".join(MONTHS), text):
        try:
            d = datetime.date(int(m[3] or TODAY.year), MONTHS.index(m[2]) + 1, int(m[1]))
        except ValueError:
            continue
        days.append(d if m[3] or (TODAY - d).days < 180 else d.replace(year=d.year + 1))   # «3 Jan», read in December
    return days


def closed_on(path, i):
    """The newest day, not to come, in the done item's head (in a pattern: its status line); None = no day there."""
    if FOLDER:
        heads = [l for f in path.glob(f"{i}-*.md") for l in f.read_text(encoding="utf-8").split("\n") if l.startswith("status:")]
    else:
        heads = [it.split("\n")[0] for it in items(path).get("done", []) if (m := ITEM_ID.search(it)) and m[0] == i]
    return max((d for h in heads for d in dates_in(h) if d <= TODAY), default=None)


def inbox_done(done, open_ids):
    """An open inbox line whose ids, among this backlog's, are all done: its job landed, the line did not move
    (P-116, the user's yc 21 Dec). An id the backlog does not hold (another repo's, in passing) is never counted;
    a line that also names an open item stays open, and so does one written after the item closed, by its own newest
    day: a new word on a finished job (473d405d). A line, or an item, with no day counts as before. [(line number, ids)]."""
    if not inbox.is_file():
        return []
    out, section = [], ""
    for n, line in enumerate(inbox.read_text(encoding="utf-8").split("\n"), 1):
        if line.startswith("## "):
            section = line[3:].strip().lower()
        elif section == "open" and line.startswith("- "):
            ids = set(ITEM_ID.findall(line))
            if (hit := sorted(ids & done)) and not ids & open_ids:
                said = max((d for d in dates_in(line) if d <= TODAY), default=None)
                closed = [closed_on(BACKLOG, i) for i in hit]
                if not (said and all(closed) and said > max(closed)):
                    out.append((n, hit))
    return out


def inbox_faults(done, open_ids):
    return [f"inbox line {n} points at {', '.join(ids)}, already Done: move it to the inbox's Done with the date "
            "and where it went, in the job's own run (P-116)" for n, ids in inbox_done(done, open_ids)]


if "--archive" in sys.argv:
    if not FOLDER:
        archive(BACKLOG, ARCHIVE)
        history_archive(BACKLOG, ARCHIVE)
    if HANDOFF:
        handoff_archive(root / "HANDOFF.md", root / "HANDOFF_ARCHIVE.md")

if FOLDER:
    # shortcut: a pattern is done by its status line, not its log (fleet's rule for `ap`); upgrade if a line stays
    # open on a pattern set back to approved by its log only
    status = {f.name[:5]: (re.search(r"^status: *(\w+)", f.read_text(encoding="utf-8"), re.M) or [0, ""])[1]
              for f in BACKLOG.glob("P-[0-9][0-9][0-9]-*.md")}
    folder_faults = inbox_faults({i for i, st in status.items() if st == "done"},
                                 {i for i, st in status.items() if st != "done"})
    _, h_old = handoff_old(root / "HANDOFF.md") if HANDOFF else (None, None)
    if h_old is not None:
        folder_faults.append(f"HANDOFF.md has sections older than {KEEP_DAYS} days (from line {h_old + 1}): "
                             "run backlog-check --archive")
    for f in folder_faults:
        print("FAULT", f, f"[alarm {alarm('backlog-check', ' '.join(re.sub(r'[0-9]+', 'N', f).split()[:6]), f)}]")
    if folder_faults:
        sys.exit(1)
    if not quiet:
        print("backlog-check: a folder backlog (" + conf["backlog"] + "), the handoff and the inbox's open lines checked"
              + ("" if HANDOFF else " (archive_handoff is off)"))
    sys.exit(0)


def items(path):
    """{section: [item text]} of a backlog file (checklog.backlog_items: the one reader of an item)."""
    return backlog_items(path.read_text(encoding="utf-8"))


def name(item):
    return " ".join(item[2:].replace("*", "").split()[:8]) + " …"


def flat(s):
    return re.sub(r"\s+", " ", s)


def line_of(item, mark):
    m = re.search(re.escape(mark) + r"(.*)", item)
    return m[1].strip() if m else ""


ID = re.compile(r"\b[A-Z]{1,4}-?\d+\b")


def now_steps():
    """The step numbers the repo is on, from the «**Next» paragraph of the file `steps_from` names
    (lifeos: ROADMAP.md), so the value cannot go stale beside the plan (P-106, pre-mortem 2)."""
    src = conf.get("steps_from")
    if not src or not (root / src).is_file():
        return []
    m = re.search(r"^\*\*Next.*?(?=\n\s*\n)", (root / src).read_text(encoding="utf-8"), re.M | re.S)
    return [int(n) for g in re.findall(r"\bsteps? ((?:\d+(?:, | and |[–-])?)+)", m[0] if m else "")
            for n in re.findall(r"\d+", g)]


def waits(left):
    """Why a Ready item's Left says it waits, or ''. A day only: a phrase («nothing before …») took a step that could move
    for a wait (ac48462e); a wait is `**Waits on:**`, an id or a repo."""
    if re.match(r"on \d", left) and any(d > TODAY for d in dates_in(left[:24])):
        return "«" + left[:12] + "…», a day still to come"
    return ""   # the steps, the ids and the repos: checklog.waits_on (P-112)


def registry_repos():
    """The repos of fleet's registry, this one left out: the names a Ready item may wait on (P-112 (ii)).
    `FLEET_REPOS` names the file (tests); else fleet's checkout (checklog.fleet_home, P-108), else none."""
    import os
    f = pathlib.Path(os.environ.get("FLEET_REPOS") or fleet_home() / "repos.toml")
    try:
        reg = tomllib.loads(f.read_text(encoding="utf-8")).get("repos", {})
    except (OSError, tomllib.TOMLDecodeError):
        return []
    return [n for n, r in reg.items() if n != conf.get("repo") and "retired" not in r.get("tags", [])]


LEFT_LABEL = re.compile(r"(?:^\s*(?:- )?|(?<=[.;:)»\]]) )" + re.escape("**Left:**"))   # the word itself: the readers list greps it (P-107)


def lefts(item):
    """Every **Left:** of an item, joined (an item may have two; the first alone hid a wait, P-112). A label starts
    its line or follows a sentence's end («… 18 Dec. **Left:** …», lifeos W-204); a word in a sentence («says what
    is **Left:**,») is a mention, not a Left (lifeos W-174, a false alarm, 20 Dec)."""
    out = []
    for l in item.split("\n"):
        m = LEFT_LABEL.search(l)
        if m:
            out.append(l[m.end():])
    return "\n".join(out)


def stale_ready(path, days=14):
    """Names of the Ready items no line of which changed in git for `days` (one `git blame`)."""
    import subprocess
    try:
        out = subprocess.run(["git", "-C", str(path.parent), "blame", "--line-porcelain", "--", path.name],
                             capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.TimeoutExpired):
        return []
    if out.returncode:
        return []
    times = [int(l.split()[1]) for l in out.stdout.split("\n") if l.startswith("committer-time ")]
    lines = path.read_text(encoding="utf-8").split("\n")
    if len(times) < len(lines) - 1:   # uncommitted lines: blame covers them, a shorter list is another file
        return []
    old, section, start = [], "", None

    def close(end):
        if start is not None and section == "ready" and not PARKED.search(lines[start]):
            newest = max(times[start:min(end, len(times))] or [0])
            age = (TODAY - datetime.date.fromtimestamp(newest)).days if newest else 0
            if age > days:
                old.append((name(lines[start]), age))

    for i, line in enumerate(lines):
        if line.startswith("## "):
            close(i)
            start, section = None, line[3:].split(",")[0].strip().lower()
        elif line.startswith("- "):
            close(i)
            start = i
    close(len(lines))
    return old


def untold(back):
    """The «Later» items that this work adds, or whose `**Waits on:**` it changes, that wait on the user and do not say
    why they are not asked (P-123): [(item, why)]. «This work» = since the branch left origin/main, else since HEAD:
    lifeos runs its checks at the push, when HEAD already holds the item. No git, or a new file: nothing is judged."""
    import collections
    import subprocess

    def git(*a):
        r = subprocess.run(["git", "-C", str(BACKLOG.parent), *a], capture_output=True, text=True)
        return r.stdout if r.returncode == 0 else ""
    base = git("merge-base", "HEAD", "origin/main").strip() or "HEAD"
    was_text = git("show", f"{base}:./{BACKLOG.name}")
    if not was_text:
        return []
    old = backlog_items(was_text).get("later", [])

    def on(i):
        return label_text(i, "**Waits on:**")
    was, now = (collections.Counter(on(i) for i in x) for x in (old, back.get("later", [])))
    names = {(name(i), on(i)) for i in old}
    new = [i for i in back.get("later", []) if not PARKED.search(i) and names_user(i)
           and (name(i), on(i)) not in names and now[on(i)] > was[on(i)]]
    for i in new:   # a note, no fault: the words may be in a chat of the other computer (P-132)
        if (m := re.search(r"«([^»]+)»,? \(?" + A_DAY, label_text(i, "**Not asked:**"))) and (why := unsaid(m[1], m[2])):
            print(f"NOTE {name(i)}: the user's words in its **Not asked:**: {why}")
    return [(i, why) for i in new if (why := asked_gap(i))]


back = items(BACKLOG)
arch = ARCHIVE
where = {s: flat("\n".join(v)) for s, v in back.items()}
if arch.is_file():
    where["archive"] = flat(arch.read_text(encoding="utf-8"))
faults = []
OPEN_IDS = {m[0] for s in ("needs you", "later") for it in back.get(s, [])
            if (m := ITEM_ID.search(it.split("\n")[0][:160]))}
REPOS, NOW = registry_repos(), now_steps()
for it in back.get("ready", []):
    if PARKED.search(it):
        continue
    first = lefts(it).split("\n")[0] if any(LEFT_LABEL.search(l) for l in it.split("\n")) else None
    if first is None:
        faults.append(f"Ready, no **Left:** line: {name(it)}")
    elif "**Waits on:**" in it:
        faults.append(f"Ready, it has a **Waits on:** line (it belongs under Later): {name(it)}")
    elif waits(first.strip()):
        faults.append(f"Ready, its Left says it waits ({waits(first.strip())}): under Later, "
                      f"with **Waits on:** {name(it)}")
    elif why := waits_on(lefts(it), OPEN_IDS, REPOS, NOW, (m[0] if (m := ITEM_ID.search(it.split(chr(10))[0])) else "")):
        faults.append(f"Ready, {why}: under Later with **Waits on:** (split it only when the part that moves now "
                      f"has its own **Left:**) {name(it)}")
# a Done head's own id is its first; an id it only names («Q-584 … W-216») is not done (P-106, lifeos 18 Dec)
# shortcut: a head with no id of its own («KDE Connect … (Q121 (a), Q124)», dotfiles) marks only its first named id;
# upgrade when a Later item waits on such a second id (none on 19 Dec: the four backlogs gave the same faults).
done_ids = {m[0] for it in back.get("done", []) if (m := ID.search(it.split("\n")[0][:160]))}
for it in back.get("later", []):
    if PARKED.search(it):
        continue
    on = line_of(it, "**Waits on:**")
    if not on:
        faults.append(f"Later, no **Waits on:** line (a step, a date, an item's id, a thing the user brings): {name(it)}")
        continue
    past = [d for d in dates_in(on) if d <= TODAY]
    met = sorted(set(ID.findall(on)) & done_ids)
    if past and not any(d > TODAY for d in dates_in(on)):
        faults.append(f"Later, due: its **Waits on:** names {max(past)}, now past (back to Ready): {name(it)}")
    elif met:
        faults.append(f"Later, due: {', '.join(met)} is under Done (back to Ready, or a new Waits on): {name(it)}")
for it, why in untold(back):
    faults.append(f"Later, it waits on the user and they are not told: {name(it)} ({why}): move it to «Needs you», or add "
                  "«**Not asked:** <why>, until <date>» (30 days at most) or their own words with the day (P-123)")
for sec in OPEN:   # P-115 step 1: the size cap, Claude's words only
    for it in back.get(sec, []):
        if not PARKED.search(it) and (n := words(it)) > CAP:
            faults.append(f"{sec.capitalize()}, over the size cap: {name(it)} ({n} words outside «…», cap {CAP}; "
                          "cut Claude's words, never the user's; P-115)")
for it in back.get("proposed differently", []):
    faults.append("Proposed differently: the section is gone (P-106): an open one is a question under Needs you, "
                  f"a taken one goes to Decided by Claude: {name(it)}")
for gone in ("needs your answer", "waiting for you"):   # one «Needs you» since lifeos Q-599 (a), 18 Dec
    if gone in back:
        faults.append(f"«{gone}»: the section is gone (P-106, Q-599): its items go under Needs you, each with "
                      "**Answer:** (a word to pick) or **Yours:** and Closes when (an act)")
for it in back.get("needs you", []):
    if PARKED.search(it):
        continue
    if "**Answer:**" not in it and "**Yours:**" not in it:
        faults.append(f"Needs you, no **Answer:** (a word to pick) or **Yours:** (an act) line: {name(it)}")
    elif "**Yours:**" in it and "Closes when" not in it:
        faults.append(f"Needs you, a **Yours:** item with no «Closes when:»: {name(it)}")

ready_ids = {m[0] for it in back.get("ready", []) if (m := ITEM_ID.search(it.split("\n")[0][:160]))}
faults += inbox_faults(done_ids - OPEN_IDS - ready_ids, OPEN_IDS | ready_ids)
unplaced = 0
if inbox.is_file():
    done = inbox.read_text(encoding="utf-8").split("\n## Done", 1)[-1]
    for line in done.split("\n"):
        m = re.match(r"- (\S+) → (.*?): (.*)", line)
        if not m:
            continue
        said = {s.lower() for s in re.findall(r'"([^"]+)"', re.sub(r'\(was "[^"]*" at triage\)', "", m[2]))}
        said = {"needs you" if s in ("needs your answer", "waiting for you") else s for s in said}   # P-106, Q-599
        if "ROADMAP" in m[2] or not said:
            said.add("*")
        words = flat(re.sub(r"^(\[[^\]]*\]\s*)+", "", m[3]))
        # the user's words may be split over items: every 40-letter piece that is found votes
        found = set()
        if len(words) < 40:   # «cos'altro?» is in ten items: too short to place
            continue
        for i in range(0, max(1, len(words) - 39), 40):
            piece = words[i:i + 40]
            found |= {s for s, text in where.items() if piece in text}
        if not found:
            unplaced += 1
        elif "*" not in said and not (found & said) and found != {"archive"}:
            faults.append(f"inbox line of {m[1]} says {sorted(said)}, its words are in {sorted(found)}: {words[:60]}…")

_, stale = old_entries(BACKLOG)
if stale:
    faults.append(f"{len(stale)} closed entr{'y' if len(stale) == 1 else 'ies'} older than {KEEP_DAYS} days "
                  "(" + ", ".join(f"{s} {sum(1 for o in stale if o[0] == s)}" for s in CLOSED
                                  if any(o[0] == s for o in stale)) + "): run backlog-check --archive")
_, hist = history(BACKLOG)
if hist:
    faults.append(f"{len(hist)} open item(s) with more than one history line (a dated progress line or `Was:`): "
                  "run backlog-check --archive (P-115)")
_, h_old = handoff_old(root / "HANDOFF.md") if HANDOFF else (None, None)
if h_old is not None:
    faults.append(f"HANDOFF.md has sections older than {KEEP_DAYS} days (from line {h_old + 1}): "
                  "run backlog-check --archive")
for f in faults:  # key: the fault's first 6 words, stable while its counts change
    print("FAULT", f, f"[alarm {alarm('backlog-check', ' '.join(re.sub(r'[0-9]+', 'N', f).split()[:6]), f)}]")
for path, (what, d) in [(p, r) for p in (BACKLOG, ARCHIVE) for r in due_reviews(p)]:   # even with -q: it is work (P-088)
    print(f"REVIEW due {d}: {path.name}, {what} … (open what it rests on, then add `Reviewed <date>: confirmed|revised|reversed, <why>`)")
for what, age in stale_ready(BACKLOG):   # a note: a reworded Left passes the words, not this (P-106)
    print(f"READY unchanged for {age} days: {what} (do it, move it to Later, or say why)")
if not quiet or faults:
    n = {s: len(v) for s, v in back.items()}
    print(f"backlog-check: {len(faults)} fault(s); " + ", ".join(f"{k} {v}" for k, v in n.items())
          + (f"; {unplaced} inbox line(s) not found by their words (not counted)" if unplaced else ""))
sys.exit(1 if faults else 0)
