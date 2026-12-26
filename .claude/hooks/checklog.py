#!/usr/bin/env python3
"""checklog: one line per alarm a check raises, so each check's false alarms can be counted
(fleet P-094, the user's yc 15 Dec on hints batch 2, question 2 (a); idea: ruflo-protector, which demotes a
rule with over 30% of its alarms marked wrong).

A check calls `alarm(check, key, text)` and appends the id it returns to what it prints (`[alarm 1a2b3c4d]`).
`key` is stable for one kind of alarm (e.g. "bare-lines"), so the id stays the same while the counts in the
text change. The same id on the same day is written once. A false alarm is marked with
`~/Projects/fleet/fleet.py checks wrong <id> "why"`; `fleet.py checks --report` counts per check.

Besides alarms, so a silent check and a block answered with words can be counted too (the user's yc, 19 Dec,
/tune-rules question 2 (a)): `ran(check)` adds one line per run to runs-<host>.tsv, and a Stop hook that blocked
calls `followed(check, key, data)` at the next stop: a tool call since its block is «work», none is «words»
(reply-check gives its own answer, «mended» or «ignored»: it asks for words).
`records(path)` and `blocks(record)` are the one reader of a transcript for every hook.
`sections(text)` is the one reader of the lines under each `## ` heading (P-108).
`fleet_home()` is where fleet's checkout belongs, for every hook (P-108: dotfiles' `fleet-path`, the one reader).

Log: ~/.local/state/fleet/checks-<host>.jsonl, one file per machine (never synced: two writers, one file);
~/.cache/fleet/trial/ for a run in a rollout's worktree (`trial()`, P-118).
Never raises: a check must not break because its log could not be written.
Master copy: fleet features/hooks/checklog.py; every repo's copy is identical (`fleet.py conform`).
"""
import datetime
import hashlib
import json
import os
import functools
import re
import pathlib
import shutil
import socket
import subprocess
import tomllib

WORKTREES = pathlib.Path("~/.cache/fleet/worktrees").expanduser()  # where `/rollout` tries a change (its step 2)
TRIAL = pathlib.Path("~/.cache/fleet/trial").expanduser()


def trial() -> bool:
    """A run in a rollout's worktree is a trial: its alarms, runs, inputs and report state go to TRIAL, never to
    the real ledger (fleet P-118: 7 alarms of /rollout P-108, a report state of 19 Dec, 2 runs of /rollout P-034).
    The cwd or CLAUDE_PROJECT_DIR, each resolved: a fleet session's hook may have the variable on fleet's checkout."""
    base = WORKTREES.resolve()
    for p in (os.getcwd(), os.environ.get("CLAUDE_PROJECT_DIR")):
        try:
            if p and pathlib.Path(p).expanduser().resolve().is_relative_to(base):
                return True
        except OSError:
            pass
    return False


LOG = pathlib.Path(os.environ.get("FLEET_CHECKLOG")
                   or (TRIAL if trial() else pathlib.Path("~/.local/state/fleet").expanduser())
                   / f"checks-{socket.gethostname()}.jsonl")


def here(event: dict) -> pathlib.Path:
    """The checkout this call works in. In a session that entered a worktree, and in an isolated subagent,
    CLAUDE_PROJECT_DIR stays the main checkout: only the event's `cwd` is the worktree (seen 22 Dec 2026, 5 kinds of
    session). A cwd in another repo, or in none: the project's folder, as before."""
    main = pathlib.Path(os.environ.get("CLAUDE_PROJECT_DIR") or pathlib.Path(__file__).resolve().parents[2])

    def git(folder) -> list[str]:
        r = subprocess.run(["git", "-C", str(folder), "rev-parse", "--path-format=absolute", "--show-toplevel",
                            "--git-common-dir"], capture_output=True, text=True)
        return r.stdout.splitlines() if r.returncode == 0 else []
    at = git(event.get("cwd") or main)
    return pathlib.Path(at[0]) if len(at) == 2 and at[1:] == git(main)[1:] else main


def _repo() -> str:
    """This repo's name: `repo` in .claude/fleet.toml (one name for a worktree and for dotfiles' «chezmoi» folder),
    else the folder's name."""
    root = pathlib.Path(os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd())
    try:
        return tomllib.loads((root / ".claude/fleet.toml").read_text(encoding="utf-8")).get("repo") or root.name
    except (OSError, ValueError):
        return root.name


@functools.cache
def fleet_home() -> pathlib.Path:
    """Where fleet's checkout belongs on this computer, there or not (P-108: one reader of fleet's folder).
    Asks dotfiles' `fleet-path --home` (it reads FLEET_HOME) when it is on PATH; else, or when it fails, the
    default it uses too. A hook that reads fleet checks the path itself: fleet may be absent."""
    exe = shutil.which("fleet-path")
    if exe:
        try:
            r = subprocess.run([exe, "--home"], capture_output=True, text=True, timeout=5)
            if r.returncode == 0 and r.stdout.strip():
                return pathlib.Path(r.stdout.strip()).expanduser()
        except (OSError, subprocess.SubprocessError):
            pass
    # shortcut: the default is written here too, for a computer without dotfiles (CI, a cloud session)
    return pathlib.Path.home() / "Projects/fleet"


def _add(row: dict, unless: str = "") -> None:
    """One line more in the log; skipped when `unless` is already in it."""
    try:
        LOG.parent.mkdir(parents=True, exist_ok=True)
        if not (unless and LOG.is_file() and unless in LOG.read_text(encoding="utf-8")):
            with LOG.open("a", encoding="utf-8") as f:
                f.write(json.dumps({"day": datetime.date.today().isoformat(), **row}, ensure_ascii=False) + "\n")
    except OSError:
        pass


def alarm_id(check: str, key: str, repo: str | None = None) -> str:
    return hashlib.sha1(f"{check}|{repo or _repo()}|{key}".encode()).hexdigest()[:8]


def alarm(check: str, key: str, text: str, repo: str | None = None) -> str:
    repo = repo or _repo()
    aid = alarm_id(check, key, repo)
    _add({"id": aid, "check": check, "repo": repo, "key": key, "text": text[:300]},
         unless=f'"day": "{datetime.date.today().isoformat()}", "id": "{aid}"')
    return aid


RUNS_DAYS = 90  # `fleet.py checks --report`'s window: older run lines are dropped


def ran(check: str) -> None:
    """One line per run (day, check, repo), so `checks --report` can say how often a check ran and stayed silent.
    The log keeps RUNS_DAYS: when its first line is older, the old lines go (read one line a run; the rewrite at most
    once a day). Moved here from dotfiles' claude-chain-check (fleet inbox 21 Dec: two lines a Bash call, ~29 MB a
    quarter). shortcut: a line another hook appends during the rewrite can be lost, once a day at most."""
    try:
        LOG.parent.mkdir(parents=True, exist_ok=True)
        runs = LOG.with_name(LOG.name.replace("checks-", "runs-").replace(".jsonl", ".tsv"))
        today = datetime.date.today()
        with runs.open("a", encoding="utf-8") as f:
            f.write(f"{today.isoformat()}\t{check}\t{_repo()}\n")
        cut = (today - datetime.timedelta(days=RUNS_DAYS)).isoformat()
        with runs.open(encoding="utf-8") as f:
            if f.readline()[:10] >= cut:
                return
        lines = runs.read_text(encoding="utf-8").splitlines(keepends=True)
        tmp = runs.with_name(runs.name + ".tmp")
        tmp.write_text("".join(l for l in lines if l[:10] >= cut), encoding="utf-8")
        tmp.replace(runs)
    except OSError:
        pass


def records(path) -> list[dict]:
    """A transcript's records, in order; a line that is not JSON is skipped."""
    out = []
    try:
        for line in pathlib.Path(path).read_text(encoding="utf-8", errors="replace").splitlines():
            try:
                d = json.loads(line)
            except ValueError:
                continue
            if isinstance(d, dict):
                out.append(d)
    except OSError:
        pass
    return out


def blocks(d: dict) -> list[dict]:
    """The content blocks of one record's message (text, tool_use, tool_result); a plain string is one text block."""
    c = (d.get("message") or {}).get("content")
    return [{"type": "text", "text": c}] if isinstance(c, str) else [b for b in c or [] if isinstance(b, dict)]


ITEM_ID = re.compile(r"\b[A-Z]{1,4}-?\d+\b")


def step_numbers(text: str) -> set[int]:
    """Every step a text names: «step 3», «steps 6 and 7», «steps 6–10» (a range counts each step in it)."""
    out = set()
    for g in re.findall(r"\bsteps? ((?:\d+(?:\s*[–-]\s*\d+)?(?:, | and | or )?)+)", text):
        for a, b in re.findall(r"(\d+)(?:\s*[–-]\s*(\d+))?", g):
            out |= set(range(int(a), int(b) + 1)) if b and int(b) >= int(a) else {int(a)}
    return out


def waits_on(left: str, open_ids: set, repos: list, now: list, own: str = "") -> str:
    """Why a Ready item's Left lines say it waits, or "" (fleet P-112 1 (a), the user's yc 20 Dec): ids and names,
    never phrases. (i) it names an item open under «Needs you» or «Later» (a wait on the user is an item with an
    id); (ii) it names another repo of the registry as the one who moves («fleet's», «dotfiles'»); (iii) it names
    steps and none of the current ones. One rule for every backlog (backlog-check) and fleet's patterns
    (`fleet.py ready`, the bar's source)."""
    ids = sorted((set(ITEM_ID.findall(left)) & set(open_ids)) - {own})
    if ids:
        return f"it names {', '.join(ids)}, open under Needs you or Later"
    for r in repos:
        if re.search(r"(?<![\w/-])" + re.escape(r) + r"(?:'s|')(?=[\s,.;:)])", left):
            return f"it waits on {r} («{r}'s»)"
    named = step_numbers(left)
    if now and named and not (named & set(now)):
        return f"it names steps {', '.join(map(str, sorted(named)))} and none of the current {', '.join(map(str, sorted(set(now))))}"
    return ""


def sections(text: str) -> list[tuple[str, list[str]]]:
    """A markdown text cut at its `## ` headings: (heading, the lines under it), in order; the lines above the
    first heading come first, under "". The one reader of a heading's lines for every hook and fleet.py (P-108
    job 1, the user's yc 19 Dec, (a)). Its callers: inbox.py (the open lines, `under`), backlog-check.py
    (`items`), fleet.py (`inbox_open`, `fleet_lines`, `inbox_hops`). Readers that need line numbers, to move or
    date an entry (backlog-check's `due_reviews`, `old_entries`, `stale_ready`), keep their own loop: a second
    shape, left out on purpose."""
    out: list[tuple[str, list[str]]] = [("", [])]
    for line in text.splitlines():
        if line.startswith("## "):
            out.append((line[3:].strip(), []))
        else:
            out[-1][1].append(line)
    return out


MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
PARKED = re.compile(r"\*\*Parked \d{1,2} (?:" + "|".join(MONTHS) + r")\*\*")   # set aside, not counted (P-065)
A_DAY = r"(20\d\d-\d\d-\d\d|\d{1,2} (?:" + "|".join(MONTHS) + r")[a-z]*(?: 20\d\d)?)"
NOT_ASKED = "**Not asked:**"
NOT_ASKED_DAYS = 30
THE_USER = re.compile(r"\b(?:the user|you|yours?|he|him|his)\b", re.I)   # lifeos writes «his», dotfiles «your»


def backlog_items(text: str) -> dict[str, list[str]]:
    """{section: [item text]} of a backlog: a top-level `- ` line and what is under it. A line at column 0 that
    is not a `- ` item (a paragraph, a table, a `###` head) ends the item above it: lifeos W-219 took in the macro
    sessions' table and «### Session 1» under it, 576 words that were not its own (`/rollout P-115`, 21 Dec).
    Its callers: backlog-check.py (`items`), fleet.py (`you_backlog`, P-123)."""
    out: dict[str, list[str]] = {}
    for head, lines in sections(text)[1:]:
        section = head.split(",")[0].strip().lower()
        got, inside = out.setdefault(section, []), False
        for line in lines if section else []:
            if line.startswith("- "):
                got.append(line)
                inside = True
            elif line.strip() and not line[:1].isspace():
                inside = False
            elif inside and line.strip():
                got[-1] += "\n" + line
    return out


def near_day(text: str, today: datetime.date) -> datetime.date | None:
    """The day a text of A_DAY's shape says; with no year, the one nearest to today («5 Jan», read in December)."""
    try:
        if text[:4].isdigit():
            return datetime.date.fromisoformat(text)
        d, month, *year = text.split()
        days = [datetime.date(int(y), MONTHS.index(month[:3]) + 1, int(d))
                for y in (year or (today.year - 1, today.year, today.year + 1))]
        return min(days, key=lambda x: abs((x - today).days))
    except ValueError:
        return None


def label_text(item: str, label: str) -> str:
    """What an item says after a label, to its next `**Label:**` or its end, on one line; "" = no such label."""
    _, there, rest = item.partition(label)
    return " ".join(re.split(r"\*\*[^*\n]{1,40}:\*\*", rest)[0].split()) if there else ""


def asked_gap(item: str, today: datetime.date | None = None) -> str:
    """"" when an item's `**Not asked:**` line holds, else why not (fleet P-123): it says why, «until <date>» at most
    30 days ahead, or the user's own words with their day, «…», <day>, for 30 days from it. No other reason counts."""
    today = today or datetime.date.today()
    said = label_text(item, NOT_ASKED)
    if not said:
        return f"no {NOT_ASKED} line"
    if m := re.search(r"\buntil " + A_DAY, said):
        d = near_day(m[1], today)
        if d is None or d < today:
            return f"its {NOT_ASKED} ended ({m[1]})"
        return f"its {NOT_ASKED} is more than {NOT_ASKED_DAYS} days ahead ({m[1]})" if (d - today).days > NOT_ASKED_DAYS else ""
    if m := re.search(r"«[^»]+»,? \(?" + A_DAY, said):
        d = near_day(m[1], today)
        if d and 0 <= (today - d).days <= NOT_ASKED_DAYS:
            return ""
        return f"the user's words in its {NOT_ASKED} are more than {NOT_ASKED_DAYS} days old, or of no past day ({m[1]})"
    return f"its {NOT_ASKED} has neither «until <date>» nor the user's words with their day"


def names_user(item: str) -> bool:
    """Its `**Waits on:**` names the user, outside quotes («…»)."""
    return bool(THE_USER.search(re.sub(r"«[^»]*»", " ", label_text(item, "**Waits on:**"))))


def followed(check: str, key: str, data: dict, how: str = "") -> None:
    """At the stop after a block (`stop_hook_active`): was this check's block answered by a tool call, or by words
    only? Its feedback is the transcript's newest record that holds its alarm tag. `how` = the hook's own answer,
    logged instead (reply-check: `mended` or `ignored`, P-132)."""
    tag = f"[alarm {alarm_id(check, key)}]"
    recs = [d for d in records(data.get("transcript_path") or "") if not d.get("isSidechain")]
    at = max((i for i, d in enumerate(recs) if d.get("type") == "user"
              and any(tag in b.get("text", "") for b in blocks(d))), default=None)
    if at is None:
        return
    work = any(b.get("type") == "tool_use" for d in recs[at + 1:] if d.get("type") == "assistant" for b in blocks(d))
    stamp = recs[at].get("timestamp", "")
    _add({"followed": tag[7:-1], "how": how or ("work" if work else "words"), "at": stamp}, unless=f'"at": "{stamp}"' if stamp else "")


def typed_text(c) -> str | None:
    """The user's own typed words in a transcript record's content, or None (tool results, meta, echoes)."""
    if isinstance(c, list):
        if any(isinstance(x, dict) and x.get("type") == "tool_result" for x in c):
            return None
        c = "\n".join(x.get("text", "") for x in c if isinstance(x, dict) and x.get("type") == "text")
    if not isinstance(c, str) or not c.strip():
        return None
    s = c.strip()
    if s.startswith(("<local-command", "<system-reminder", "Caveat:", "<bash-", "<task-notification",
                     "This session is being continued", "# The brief of a lead")):
        return None
    return s


def typed(chat: pathlib.Path, since: str = ""):
    """(record, words) of each message a person typed in one chat since a day, in order; what was typed while Claude works
    is an attachment, not a user record (P-122: 114 of 956 were skipped), and its origin says who. A lead's brief and the
    master's word to a lead («From the master …») come the same way as the user's and are left out."""
    with chat.open(encoding="utf-8", errors="replace") as f:
        for line in f:
            if '"user"' not in line and '"queued_command"' not in line:
                continue
            try:
                r = json.loads(line)
            except ValueError:
                continue
            a = r.get("attachment") or {}
            queued = a.get("type") == "queued_command" and (a.get("origin") or {}).get("kind") == "human"
            if not (r.get("type") == "user" or queued) or r.get("isMeta") or r.get("isSidechain") or r.get("timestamp", "")[:10] < since:
                continue
            s = typed_text(a.get("prompt") if queued else (r.get("message") or {}).get("content"))
            if s is None or re.match(r"(?:<pasted_content[^>]*>\s*)?From the master\b", s) or "[Request interrupted by user" in s or "<command-name>" in s:
                continue
            yield r, s


SAID_DAYS = 14  # how far back words with no day are looked for


def unsaid(quote: str, day: str = "") -> str:
    """"" when the words are in one message typed on this computer (that day, or in the last SAID_DAYS), letters and digits
    alone compared, a cut («…», «[…]») allowed; else why not. A warning, never a refusal: Claude writes the quote and
    nobody looked for it (P-132, `research_notes/P-132/word-checks.md`), but each computer holds only its own chats."""
    bare = lambda s: "".join(c for c in s.lower() if c.isalnum())
    parts = [p for x in re.split(r"\[?(?:…|\.\.\.)\]?", quote) if (p := bare(x))]
    today = datetime.date.today()
    at = near_day(day, today) if day else None
    first, last = (at - datetime.timedelta(1), at + datetime.timedelta(1)) if at else (today - datetime.timedelta(SAID_DAYS), today + datetime.timedelta(1))  # UTC
    for chat in pathlib.Path("~/.claude/projects").expanduser().glob("*/*.jsonl"):
        try:
            if datetime.date.fromtimestamp(chat.stat().st_mtime) < first:
                continue
            for r, s in typed(chat, first.isoformat()):
                if r["timestamp"][:10] <= last.isoformat() and all(p in bare(s) for p in parts):
                    return ""
        except OSError:
            continue
    when = f"near {day}" if day else f"in the last {SAID_DAYS} days"
    return f"«{' '.join(quote.split())[:80]}» is in no message typed on {socket.gethostname()} {when}: look on the other computer, or give the user's own words"


INPUTS = pathlib.Path(os.environ.get("FLEET_INPUTS")
                      or (TRIAL / "inputs" if trial() else pathlib.Path("~/.local/state/fleet/inputs").expanduser()))


def record(hook: str, data: dict, seen: dict | None = None) -> None:
    """Keep the first real input a hook gets from Claude Code, per event, so a test can replay what is really
    sent (fleet P-102, 1a: handoff-stop judged the reply before the last, and only a live input showed it).
    `seen` = what the hook itself read besides the input (e.g. the transcript's newest reply). Never raises."""
    try:
        f = INPUTS / f"{hook}-{data.get('hook_event_name') or 'event'}.json"
        if not f.is_file():
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(json.dumps({"day": datetime.date.today().isoformat(), "host": socket.gethostname(),
                                     "input": data, "seen": seen or {}}, ensure_ascii=False, indent=1))
    except (OSError, TypeError, ValueError):
        pass
