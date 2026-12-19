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
calls `followed(check, key, data)` at the next stop: a tool call since its block is «work», none is «words».
`records(path)` and `blocks(record)` are the one reader of a transcript for every hook.

Log: ~/.local/state/fleet/checks-<host>.jsonl, one file per machine (never synced: two writers, one file).
Never raises: a check must not break because its log could not be written.
Master copy: fleet features/hooks/checklog.py; every repo's copy is identical (`fleet.py conform`).
"""
import datetime
import hashlib
import json
import os
import pathlib
import socket
import tomllib

LOG = pathlib.Path(os.environ.get("FLEET_CHECKLOG")
                   or pathlib.Path("~/.local/state/fleet").expanduser() / f"checks-{socket.gethostname()}.jsonl")


def _repo() -> str:
    """This repo's name: `repo` in .claude/fleet.toml (one name for a worktree and for dotfiles' «chezmoi» folder),
    else the folder's name."""
    root = pathlib.Path(os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd())
    try:
        return tomllib.loads((root / ".claude/fleet.toml").read_text(encoding="utf-8")).get("repo") or root.name
    except (OSError, ValueError):
        return root.name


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


def ran(check: str) -> None:
    """One line per run (day, check, repo), so `checks --report` can say how often a check ran and stayed silent."""
    try:
        LOG.parent.mkdir(parents=True, exist_ok=True)
        with LOG.with_name(LOG.name.replace("checks-", "runs-").replace(".jsonl", ".tsv")).open("a", encoding="utf-8") as f:
            f.write(f"{datetime.date.today().isoformat()}\t{check}\t{_repo()}\n")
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


def followed(check: str, key: str, data: dict) -> None:
    """At the stop after a block (`stop_hook_active`): was this check's block answered by a tool call, or by words
    only? Its feedback is the transcript's newest record that holds its alarm tag."""
    tag = f"[alarm {alarm_id(check, key)}]"
    recs = [d for d in records(data.get("transcript_path") or "") if not d.get("isSidechain")]
    at = max((i for i, d in enumerate(recs) if d.get("type") == "user"
              and any(tag in b.get("text", "") for b in blocks(d))), default=None)
    if at is None:
        return
    work = any(b.get("type") == "tool_use" for d in recs[at + 1:] if d.get("type") == "assistant" for b in blocks(d))
    stamp = recs[at].get("timestamp", "")
    _add({"followed": tag[7:-1], "how": "work" if work else "words", "at": stamp}, unless=f'"at": "{stamp}"' if stamp else "")


INPUTS = pathlib.Path(os.environ.get("FLEET_INPUTS") or pathlib.Path("~/.local/state/fleet/inputs").expanduser())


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
