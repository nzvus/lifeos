#!/usr/bin/env python3
"""Stop hook: a reply that says «New chat: yes» needs the handoff written first (P-030; RULES_LOG 2026-12-15).

The rule «New chat: yes … the handoff first» failed as text (fleet: 3 cases caught by the user on 15 Dec; a
replay: 34 sessions in 5 repos; P-098). This hook reads the session's transcript: when the last reply says
«New chat: yes», or hands the handoff to the user in «Your next step», and the handoff file (`handoff` in
.claude/fleet.toml, else HANDOFF.md) was not written in this session (its mtime is before the session's first
line, or, in a file that marks read entries `(picked up …)`, its newest entry carries the mark: a pick-up is
a write, not a handoff), the stop is refused once with the reason, so Claude writes it in the same turn.

`--replay <transcript.jsonl>…` prints each reply an older, tool-call reading would refuse (used for P-098's
count; the live test above reads the file).
Master copy: fleet features/hooks/handoff-stop.py.
"""
import datetime
import json
import os
import re
import sys
import tomllib
from pathlib import Path

try:  # each refusal is logged, so false ones can be counted (features/hooks/checklog.py, P-094)
    from checklog import alarm, record
except ImportError:
    def alarm(*_a, **_k):
        return ""

    def record(*_a, **_k):  # an older checklog copy: no recording, the hook still runs
        return None

ASKS = re.compile(r"New chat:\s*\**\s*yes|Your next step:[^\n]*handoff", re.I)
WRITES = re.compile(r">>?\s*\S*HANDOFF\.md|HANDOFF\.md['\"]?\s*,\s*['\"]?[wa]|git (add|commit)[^\n]*HANDOFF\.md"
                    r"|open\([^)]*HANDOFF\.md[^)]*['\"][wa]", re.I)


def handoff_path(root: Path) -> Path:
    """`handoff` in .claude/fleet.toml (lifeos: ~/.claude/plans/handoff-lifeos.md), else HANDOFF.md at the root."""
    conf = root / ".claude" / "fleet.toml"
    rel = tomllib.loads(conf.read_text(encoding="utf-8")).get("handoff", "HANDOFF.md") if conf.is_file() else "HANDOFF.md"
    return root / Path(rel).expanduser()


def fresh(handoff: Path) -> bool:
    """In a file that marks read entries `(picked up …)`, only a newest entry without the mark is a new handoff:
    marking one picked up also writes the file (P-098 pre-mortem, mode 1). A file without marks: any write."""
    heads = [l for l in handoff.read_text(encoding="utf-8", errors="replace").splitlines() if l.startswith("## ")]
    return not any("(picked up" in h for h in heads) or "(picked up" not in heads[0]


def writes_handoff(block: dict) -> bool:
    """True when a tool call writes HANDOFF.md."""
    if block.get("type") != "tool_use":
        return False
    inp = block.get("input") or {}
    if block.get("name") in ("Edit", "Write", "MultiEdit"):
        return Path(str(inp.get("file_path", ""))).name.lower().startswith("handoff")
    if block.get("name") == "Bash":
        cmd = str(inp.get("command", ""))
        return "HANDOFF.md" in cmd and bool(WRITES.search(cmd))
    return False


def scan(path: Path):
    """Yield (reply text, handoff written before it) for each assistant text that asks a new chat."""
    written = False
    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        try:
            d = json.loads(line)
        except ValueError:
            continue
        if d.get("type") != "assistant" or d.get("isSidechain"):
            continue
        for b in (d.get("message") or {}).get("content") or []:
            if not isinstance(b, dict):
                continue
            if writes_handoff(b):
                written = True
            elif b.get("type") == "text" and ASKS.search(b.get("text", "")):
                yield b["text"], written


def main() -> int:
    if sys.argv[1:2] == ["--replay"]:
        for p in sys.argv[2:]:
            for text, written in scan(Path(p)):
                if not written:
                    hit = ASKS.search(text).group(0)
                    print(f"{Path(p).stem[:8]} refused: «{hit}»")
        return 0
    data = json.load(sys.stdin)
    if data.get("stop_hook_active"):  # refused once already: never a loop
        return 0
    path = Path(data.get("transcript_path") or "")
    if not path.is_file():
        return 0
    start, newest = None, ""
    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        try:
            d = json.loads(line)
        except ValueError:
            continue
        start = start or d.get("timestamp")
        if d.get("type") != "assistant" or d.get("isSidechain"):
            continue
        for b in (d.get("message") or {}).get("content") or []:
            if isinstance(b, dict):
                if b.get("type") == "text":
                    newest = b.get("text", "")
    # the transcript is written after the Stop hooks run: its newest text is the reply before the last one
    # (seen 17 Dec, dotfiles on x1yoga: «New chat: yes» passed). Claude Code gives the last reply itself.
    record("handoff-stop", data, {"transcript_newest": newest[-400:]})  # the live input, once (P-102)
    newest = data.get("last_assistant_message") or newest
    hit = ASKS.search(newest)
    if not hit:
        return 0
    root = Path(os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or ".")
    handoff = handoff_path(root)
    if start and handoff.is_file() and fresh(handoff):
        t0 = datetime.datetime.fromisoformat(start.replace("Z", "+00:00")).timestamp()
        if handoff.stat().st_mtime >= t0:  # any tool wrote it in this session (mtime, not the tool call)
            return 0
    why = (f"This reply says «{hit.group(0)}» but the handoff ({handoff}) was not written in this session. Write the "
           "handoff now (global CLAUDE.md, P-030: «yes: the handoff first»; newest entry on top, P-026), then "
           "end the reply; never ask the user to write it, never offer it.")
    tag = alarm("handoff-stop", "new-chat-yes", why)
    print(json.dumps({"decision": "block", "reason": why + (f" [alarm {tag}]" if tag else "")}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
