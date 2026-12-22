#!/usr/bin/env python3
"""Stop hook: a setup file changed and fleet was not told (fleet P-047, features/report-to-fleet.md).

Watched here: CLAUDE.md, .claude/**, dot_claude/**, scripts/hooks/**, tools/hooks/**, scripts/check.py, every
script settings.json runs, `watch` and the files of `[features]` but its backlog (P-049) in .claude/fleet.toml, and this repo's Claude
memory folder; RULES_LOG.md is read by /compare anyway, so it needs no line. The same list as fleet.py `watched`.
When one changed since the last stop and fleet's inbox got no line from this repo (`repo` in .claude/fleet.toml),
the hook stops Claude once with the command to write it. Never twice for the same changes; silent otherwise.
Counted: only a file this session's tool calls name (/tune-rules 21 Dec 3a). Not counted (/tune-rules 21 Dec 2a, 14 of 17 dotfiles blocks): a file byte-equal to fleet's master of the same
name (fleet rolled it out), another repo's memory carried in `dot_claude/private_projects/` (its own hook reports it),
and a file a pull or a `merge fleet/P-NNN` brought since the last stop, unchanged since (the reflog says so).
Silent in a lead `fleet.py crew start` started (P-117): the master reads its report. The sign is crew's own log, not
an environment variable: `claude --bg` runs a lead in a process its daemon started before.
State: ~/.cache/fleet/report/<repo>.json (outside the repo; `FLEET_REPORT_STATE` names another folder; a run in a rollout's worktree uses ~/.cache/fleet/trial/report, P-118). Fleet's `review` stays the net for a missed line.
Master copy: fleet features/hooks/report.py. Every repo's copy is identical (`fleet.py conform`).
"""
import hashlib
import json
import os
import re
import socket
import subprocess
import sys
import time
import tomllib
from pathlib import Path

from checklog import TRIAL, alarm, blocks, fleet_home, followed, here, ran, records, trial  # each run, block and what followed it is logged (P-094)

WATCH = ["CLAUDE.md", "RULES_LOG.md", ".claude/**/*", "dot_claude/**/*", "scripts/hooks/**/*", "tools/hooks/**/*",
         "scripts/check.py"]
NOT_WATCHED = {"settings.local.json", "hooks-state", "__pycache__"}
NO_LINE = {"RULES_LOG.md"}
HOME = Path.home()
HUB = fleet_home()   # P-108: fleet's folder from its one reader, there or not
BROUGHT = re.compile(r"^(pull\b(?!.*\((pick|finish|continue|abort)\))|merge fleet/)")  # not this session's work
WORKTREES = ".claude/worktrees/"  # an agent's git worktree: a copy of the repo, not a setup change (inbox 21 Dec, twice)


def tilde(p: Path) -> str:
    """A path with the home as `~`, as a line to paste."""
    return "~" + str(p)[len(str(HOME)):] if p.is_relative_to(HOME) else str(p)


def skipped(rel: str) -> bool:
    """A path the setup watch leaves out: local state, caches, and agents' worktrees."""
    return bool(NOT_WATCHED & set(rel.split("/"))) or rel.startswith(WORKTREES)


def master_copy(rel: str, digest: str, hub: Path = HUB) -> bool:
    """A file equal to fleet's master of the same name: `<x>/hooks/<f>` or `<x>/skills/<name>/<f>` (fleet knows it)."""
    parts = rel.split("/")
    if len(parts) >= 3 and parts[0] in (".claude", "dot_claude") and parts[1] in ("hooks", "skills"):
        m = hub / "features" / "/".join(parts[1:])
        return m.is_file() and hashlib.sha256(m.read_bytes()).hexdigest()[:12] == digest
    return False


def other_memory(rel: str, root: Path) -> bool:
    """Another repo's memory in the chezmoi source: that repo's own hook watches it in ~/.claude/projects."""
    parts = rel.split("/")
    own = "private_" + re.sub(r"[^A-Za-z0-9]", "-", str(root.resolve()))
    return parts[:2] == ["dot_claude", "private_projects"] and len(parts) > 2 and parts[2] != own


def brought(root: Path, since: float) -> set[str]:
    """The files a pull or a fleet merge brought since `since` (unix time), from HEAD's reflog."""
    r = subprocess.run(["git", "-C", str(root), "reflog", "--date=unix", "--format=%H %gd %gs", "-200"],
                       capture_output=True, text=True)
    rows = [l.split(" ", 2) for l in r.stdout.splitlines() if l.count(" ") >= 2]
    out: set[str] = set()
    for i, (sha, gd, what) in enumerate(rows):
        t = re.search(r"\{(\d+)\}", gd)
        if not t or int(t.group(1)) <= since:
            break
        if BROUGHT.search(what) and i + 1 < len(rows):
            base = subprocess.run(["git", "-C", str(root), "merge-base", rows[i + 1][0], sha],
                                  capture_output=True, text=True).stdout.strip() or rows[i + 1][0]
            out |= set(subprocess.run(["git", "-C", str(root), "diff", "--name-only", base, sha],
                                      capture_output=True, text=True).stdout.split("\n")) - {""}
    if out:  # only a file not edited since: the working tree equals HEAD
        dirty = set(subprocess.run(["git", "-C", str(root), "diff", "--name-only", "HEAD"],
                                   capture_output=True, text=True).stdout.splitlines())
        out -= dirty
    return out


def named(transcript: str) -> str | None:
    """Every tool input of this session as one text (an Edit's or Write's path, a Bash command, a script it wrote),
    so a changed file counts only when this session named it (/tune-rules 21 Dec 3a: 5 of 5 words-only replies read
    «not this session's»: another session, a sync, an agent's worktree). None when there is no transcript.
    shortcut: a file reached only by a glob (`sed -i *.md`) is not named, so not reported; upgrade if one is missed."""
    recs = records(transcript) if transcript else []
    if not recs:
        return None
    return "\n".join(json.dumps(b.get("input", {}), ensure_ascii=False)
                     for d in recs if d.get("type") == "assistant" for b in blocks(d) if b.get("type") == "tool_use")


def crew_lead(sid: str) -> bool:
    """This session is in the log `fleet.py crew start` writes on this computer (the id is the session id's start)."""
    log = HOME / ".local/state/fleet" / f"crew-{socket.gethostname()}.jsonl"
    return bool(sid) and any(d.get("id") == sid[:8] for d in records(log))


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


def watched(root: Path, conf: dict, home: Path) -> dict[str, str]:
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
            if p.is_file() and not skipped(p.relative_to(root).as_posix()):
                out[p.relative_to(root).as_posix()] = hashlib.sha256(p.read_bytes()).hexdigest()[:12]
    mem = HOME / ".claude/projects" / re.sub(r"[^A-Za-z0-9]", "-", str(home.resolve())) / "memory"  # the main checkout's, for its worktrees too
    for p in sorted(mem.glob("*.md")) if mem.is_dir() else []:
        out[f"memory/{p.name}"] = hashlib.sha256(p.read_bytes()).hexdigest()[:12]
    return out


def main() -> None:
    try:
        event = json.load(sys.stdin)
    except (json.JSONDecodeError, ValueError):
        event = {}
    main_root = Path(os.environ.get("CLAUDE_PROJECT_DIR") or Path(__file__).resolve().parents[2])
    root = here(event)
    cf = root / ".claude/fleet.toml"
    conf = tomllib.loads(cf.read_text(encoding="utf-8")) if cf.is_file() else {}
    repo = conf.get("repo")
    if not repo or repo == "fleet":
        return
    ran("report")
    fleet_conf = HUB / ".claude/fleet.toml"
    inbox = "~/Syncthing/Inbox/fleet.md"
    if fleet_conf.is_file():
        inbox = tomllib.loads(fleet_conf.read_text(encoding="utf-8")).get("inbox", inbox)
    inbox_p = Path(inbox).expanduser()
    lines = sum(1 for l in inbox_p.read_text(encoding="utf-8").splitlines() if line_repo(l) == repo) if inbox_p.is_file() else 0
    state_p = Path(os.environ.get("FLEET_REPORT_STATE") or (TRIAL / "report" if trial() else HOME / ".cache/fleet/report")) / f"{repo}.json"
    base_p = state_p
    if root.resolve() != main_root.resolve():  # an entered worktree: a baseline of its own, begun from the main checkout's
        state_p = state_p.with_name(f"{repo}--{root.name}.json")
    now = watched(root, conf, main_root)
    old = next((json.loads(p.read_text()) for p in (state_p, base_p) if p.is_file()), None)

    def save(reminded: str = "") -> None:
        state_p.parent.mkdir(parents=True, exist_ok=True)
        state_p.write_text(json.dumps({"files": now, "lines": lines, "reminded": reminded, "at": time.time()}, indent=1) + "\n")

    if old is None:  # first run: the baseline, nothing to say
        return save()
    before = old.get("files", {})
    changed = sorted(p for p in set(now) | set(before) if now.get(p) != before.get(p) and p not in NO_LINE
                     and not skipped(p))  # an old baseline may hold a worktree's files
    pulled = brought(root, old["at"]) if changed and old.get("at") else set()
    changed = [p for p in changed if not (master_copy(p, now.get(p, "")) or other_memory(p, main_root) or p in pulled)]
    mine = named(event.get("transcript_path") or "")
    if mine is not None:  # no transcript: every change counts, as before
        changed = [p for p in changed if p in mine]
    if not changed or lines > old.get("lines", 0) or crew_lead(event.get("session_id") or ""):
        return save()
    key = hashlib.sha256(json.dumps([changed, [now.get(p) for p in changed]]).encode()).hexdigest()[:12]
    if key == old.get("reminded") or event.get("stop_hook_active"):
        if event.get("stop_hook_active"):
            followed("report", "setup-changed", event)
        return save()  # said once: fleet's `review` is the net from here
    # keep the old baseline, so a line written now counts against the same files at the next stop
    state_p.parent.mkdir(parents=True, exist_ok=True)
    state_p.write_text(json.dumps({"files": before, "lines": old.get("lines", 0), "reminded": key, "at": old.get("at", 0)}, indent=1) + "\n")
    shown = ", ".join(changed[:8]) + (f" and {len(changed) - 8} more" if len(changed) > 8 else "")
    why = (f"Setup files changed here and fleet was not told (fleet P-047): {shown}. If this session changed them, "
           f"write one line: `python3 {tilde(HUB)}/fleet.py inbox add fleet \"{repo}: <what changed>, because <why>\"`. "
           "Not this session's (a pull, Syncthing, a fleet rollout): say so in one line and stop.")
    print(json.dumps({"decision": "block", "reason": f"{why} [alarm {alarm('report', 'setup-changed', why)}]"}))


if __name__ == "__main__":
    main()
