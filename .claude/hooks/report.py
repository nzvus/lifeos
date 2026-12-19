#!/usr/bin/env python3
"""Stop hook: a setup file changed and fleet was not told (fleet P-047, features/report-to-fleet.md).

Watched here: CLAUDE.md, .claude/**, dot_claude/**, scripts/hooks/**, tools/hooks/**, scripts/check.py, every
script settings.json runs, `watch` and the files of `[features]` but its backlog (P-049) in .claude/fleet.toml, and this repo's Claude
memory folder; RULES_LOG.md is read by /compare anyway, so it needs no line. The same list as fleet.py `watched`.
When one changed since the last stop and fleet's inbox got no line from this repo (`repo` in .claude/fleet.toml),
the hook stops Claude once with the command to write it. Never twice for the same changes; silent otherwise.
State: ~/.cache/fleet/report/<repo>.json (outside the repo). Fleet's `review` stays the net for a missed line.
Master copy: fleet features/hooks/report.py. Every repo's copy is identical (`fleet.py conform`).
"""
import hashlib
import json
import os
import re
import sys
import tomllib
from pathlib import Path

from checklog import alarm, followed, ran  # each run, block and what followed it is logged (P-094)

WATCH = ["CLAUDE.md", "RULES_LOG.md", ".claude/**/*", "dot_claude/**/*", "scripts/hooks/**/*", "tools/hooks/**/*",
         "scripts/check.py"]
NOT_WATCHED = {"settings.local.json", "hooks-state", "__pycache__"}
NO_LINE = {"RULES_LOG.md"}
HOME = Path.home()


def line_repo(line: str) -> str:
    """The repo an inbox line comes from: `- [host] lifeos: …`, `[from a lifeos session, …]`, or a Done line's quote."""
    s = line.strip().removeprefix("- ")
    if "→" in s.split('"', 1)[0] and '"' in s:  # Done: `- 2026-12-01 → <where>: "<the line>"`
        s = s.split('"', 1)[1]
    m = re.match(r"\[from an? ([\w.-]+) session", s)
    if m:
        return m.group(1)
    s = re.sub(r"^\[[\w.-]+\]\s*", "", s)  # the device tag
    m = re.match(r"([\w.-]+)", s)
    return m.group(1).rstrip(".") if m else ""


def watched(root: Path, conf: dict) -> dict[str, str]:
    pats = WATCH + list(conf.get("watch", []))
    for k, v in conf.get("features", {}).items():
        if k != "backlog":  # the repo's work, not its setup: no line for every triage (P-049)
            pats += [v] if isinstance(v, str) else list(v)
    for st in (root / ".claude/settings.json", root / "dot_claude/settings.json"):
        if st.is_file():
            pats += re.findall(r"\$CLAUDE_PROJECT_DIR\\?\"?/([\w./-]+)", st.read_text(encoding="utf-8"))
    out = {}
    for pat in pats:
        for p in root.glob(pat):
            if p.is_file() and not NOT_WATCHED & set(p.relative_to(root).parts):
                out[p.relative_to(root).as_posix()] = hashlib.sha256(p.read_bytes()).hexdigest()[:12]
    mem = HOME / ".claude/projects" / re.sub(r"[^A-Za-z0-9]", "-", str(root.resolve())) / "memory"
    for p in sorted(mem.glob("*.md")) if mem.is_dir() else []:
        out[f"memory/{p.name}"] = hashlib.sha256(p.read_bytes()).hexdigest()[:12]
    return out


def main() -> None:
    try:
        event = json.load(sys.stdin)
    except (json.JSONDecodeError, ValueError):
        event = {}
    root = Path(os.environ.get("CLAUDE_PROJECT_DIR") or Path(__file__).resolve().parents[2])
    cf = root / ".claude/fleet.toml"
    conf = tomllib.loads(cf.read_text(encoding="utf-8")) if cf.is_file() else {}
    repo = conf.get("repo")
    if not repo or repo == "fleet":
        return
    ran("report")
    fleet_conf = HOME / "Projects/fleet/.claude/fleet.toml"
    inbox = "~/Syncthing/Inbox/fleet.md"
    if fleet_conf.is_file():
        inbox = tomllib.loads(fleet_conf.read_text(encoding="utf-8")).get("inbox", inbox)
    inbox_p = Path(inbox).expanduser()
    lines = sum(1 for l in inbox_p.read_text(encoding="utf-8").splitlines() if line_repo(l) == repo) if inbox_p.is_file() else 0
    state_p = HOME / ".cache/fleet/report" / f"{repo}.json"
    now = watched(root, conf)
    old = json.loads(state_p.read_text()) if state_p.is_file() else None

    def save(reminded: str = "") -> None:
        state_p.parent.mkdir(parents=True, exist_ok=True)
        state_p.write_text(json.dumps({"files": now, "lines": lines, "reminded": reminded}, indent=1) + "\n")

    if old is None:  # first run: the baseline, nothing to say
        return save()
    before = old.get("files", {})
    changed = sorted(p for p in set(now) | set(before) if now.get(p) != before.get(p) and p not in NO_LINE)
    if not changed or lines > old.get("lines", 0):
        return save()
    key = hashlib.sha256(json.dumps([changed, [now.get(p) for p in changed]]).encode()).hexdigest()[:12]
    if key == old.get("reminded") or event.get("stop_hook_active"):
        if event.get("stop_hook_active"):
            followed("report", "setup-changed", event)
        return save()  # said once: fleet's `review` is the net from here
    # keep the old baseline, so a line written now counts against the same files at the next stop
    state_p.parent.mkdir(parents=True, exist_ok=True)
    state_p.write_text(json.dumps({"files": before, "lines": old.get("lines", 0), "reminded": key}, indent=1) + "\n")
    shown = ", ".join(changed[:8]) + (f" and {len(changed) - 8} more" if len(changed) > 8 else "")
    why = (f"Setup files changed here and fleet was not told (fleet P-047): {shown}. If this session changed them, "
           f"write one line: `python3 ~/Projects/fleet/fleet.py inbox add fleet \"{repo}: <what changed>, because <why>\"`. "
           "Not this session's (a pull, Syncthing, a fleet rollout): say so in one line and stop.")
    print(json.dumps({"decision": "block", "reason": f"{why} [alarm {alarm('report', 'setup-changed', why)}]"}))


if __name__ == "__main__":
    main()
