#!/usr/bin/env python3
"""checklog: one line per alarm a check raises, so each check's false alarms can be counted
(fleet P-094, the user's yc 15 Dec on hints batch 2, question 2 (a); idea: ruflo-protector, which demotes a
rule with over 30% of its alarms marked wrong).

A check calls `alarm(check, key, text)` and appends the id it returns to what it prints (`[alarm 1a2b3c4d]`).
`key` is stable for one kind of alarm (e.g. "bare-lines"), so the id stays the same while the counts in the
text change. The same id on the same day is written once. A false alarm is marked with
`~/Projects/fleet/fleet.py checks wrong <id> "why"`; `fleet.py checks --report` counts per check.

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

LOG = pathlib.Path(os.environ.get("FLEET_CHECKLOG")
                   or pathlib.Path("~/.local/state/fleet").expanduser() / f"checks-{socket.gethostname()}.jsonl")


def alarm(check: str, key: str, text: str, repo: str | None = None) -> str:
    repo = repo or pathlib.Path(os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd()).name
    aid = hashlib.sha1(f"{check}|{repo}|{key}".encode()).hexdigest()[:8]
    today = datetime.date.today().isoformat()
    try:
        LOG.parent.mkdir(parents=True, exist_ok=True)
        seen = LOG.read_text(encoding="utf-8") if LOG.is_file() else ""
        if f'"day": "{today}", "id": "{aid}"' not in seen:
            with LOG.open("a", encoding="utf-8") as f:
                f.write(json.dumps({"day": today, "id": aid, "check": check, "repo": repo, "key": key,
                                    "text": text[:300]}, ensure_ascii=False) + "\n")
    except OSError:
        pass
    return aid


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
