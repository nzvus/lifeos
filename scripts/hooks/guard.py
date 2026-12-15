#!/usr/bin/env python3
"""Claude Code guards (PAT-91, PRD-41). One script, one subcommand per hook event.

  pre-edit   PreToolUse Edit|Write|MultiEdit: an edit under docs/spec/ (except changes/) is
             blocked unless a change folder is open (PRD-41: the spec changes only through one).
  pre-push   PreToolUse Bash: a `git push` is blocked while `docs/spec/map.md` is stale or check.py has errors
             (`map.mjs --check`; new files pushed with an old map were red three times),
             or a cheap whole-repo lint part fails: cpd, replaced, the English names, css-check
             (`lint_parts`; RULES_LOG 15 Dec: #578 red on 3 Italian names).
             Also any `sed -i` substitution with no line address and no count of exactly 1
             checked before it (global P-039; 1 Dec it changed two models, `grep -c` said 2).
             Also a `gh pr create` without `--draft` (one draft PR a session, marked ready once:
             1 Dec, 12 PRs and 10 production builds; his «ne fai troppe… vercel mi blocca»).
  post-edit  PostToolUse Edit|Write|MultiEdit: prettier --write, then eslint on the file;
             lint errors go back to Claude (exit 2). Then the English names, whole repo
             (`left.ts --check`, 1 s; RULES_LOG 15 Dec: 2 faults seen only after the commit).
             A .css file: scripts/css-check.py instead — a raw px, hex or font under 12 px
             may not grow past its baseline (Q-538 (a), W-198).
  stop       Stop: a reply that waits for CI or a merge is refused once (a push never waits
             for CI; his 15, 17 and 26 Nov; a merge, his 1 Dec). Then `vitest related` on the branch's changed files, then `tsc --noEmit` in each
             touched workspace (typecheck last: vitest does not typecheck). A failure blocks the
             stop once; a state that already passed is not run again.
             The same tests and typecheck also run before a `git push` (RULES_LOG 2 Dec: a kit
             test red on CI after `vitest related` ran from the root only; #407 the same way).
             And every test whose text names a changed path, any kind, deleted too
             (`text_tests`; RULES_LOG 14 Dec: a rename turned `guards.test.mjs` red on #575).
  prompt     UserPromptSubmit: while a BACKLOG item refused today has two refused rounds or
             more, each of his messages carries a line: the next reply is a study sheet of
             6–8 families, not one more round (design.md 3; W-46 refused five times, 2 Dec).

The user, 6 Nov: «come ci assicuriamo che ricostruendo… non abbiamo di nuovo lo stesso
problema?» (PROD-38). Hook input arrives as JSON on stdin (Claude Code hooks).
"""
import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(os.environ.get("CLAUDE_PROJECT_DIR") or Path(__file__).resolve().parents[2])
WORKSPACES = (".", "packages/kit")  # the app at the root (v1 retired 6 Nov), the kit
CODE = (".ts", ".tsx")
STATE = ROOT / ".claude/hooks-state"


def read_input() -> dict:
    try:
        return json.load(sys.stdin)
    except ValueError:
        return {}


def rel(path: str) -> str:
    try:
        return str(Path(path).resolve().relative_to(ROOT))
    except ValueError:
        return path


def workspace(relpath: str) -> str | None:
    """The kit for `packages/kit/…`, the root workspace (core, the web shell, the tools) for the rest of the code, None for docs."""
    if relpath.startswith("packages/kit/"):
        return "packages/kit"
    if relpath.startswith(("packages/core/", "shells/", "e2e/", "eslint/", "scripts/")) or "/" not in relpath:
        return "."
    return None


def open_changes() -> list[str]:
    changes = ROOT / "docs/spec/changes"
    return sorted(p.name for p in changes.iterdir() if p.is_dir() and p.name != "archive")


def run(cmd: list[str], cwd: Path, timeout: int = 300) -> tuple[int, str]:
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout)
    return p.returncode, (p.stdout + p.stderr).strip()


def pre_edit(data: dict) -> int:
    path = rel(data.get("tool_input", {}).get("file_path", ""))
    if path.startswith("docs/spec/") and not path.startswith("docs/spec/changes/"):
        if not open_changes():
            print(
                f"Blocked: {path} is the spec. It changes only through an open change "
                "(PRD-41): create docs/spec/changes/YYYY-MM-DD-name/ with proposal.md, "
                "delta.md, tasks.md first, or put his words in docs/spec/changes/BACKLOG.md.",
                file=sys.stderr,
            )
            return 2
    return 0


# Only a command: at a line's start or after ; & | ( — never the words in a commit message.
PUSH = re.compile(r"(?:^|[;&|(]|\n)\s*git\s+(?:-C\s+\S+\s+)?push\b")


# `sed -i` starting a command; its first argument is the script
SED = re.compile(
    r"(?:^|[;&|(]\s*|\bthen\s+)sed\s+((?:-[a-zA-Z]+\s+)*)('([^']*)'|\"([^\"]*)\"|(\S+))", re.M
)
# a heredoc's body is text, not commands
HEREDOC = re.compile(r"<<-?\s*(['\"]?)(\w+)\1[^\n]*\n.*?\n\s*\2\s*(?:\n|$)", re.S)
# a count compared to exactly one: `[ $(grep -c …) = 1 ]`, `-eq 1` (a bare `grep -c … &&` goes on at 2)
ONE = re.compile(r"grep -c[^\n]*?\)\"?\s*(?:=|==|-eq)\s*\"?1\"?\s*\]")


def unbounded_sed(cmd: str) -> bool:
    """A `sed -i` substitution with no line address, and no count of exactly 1 checked first."""
    body = HEREDOC.sub("\n", cmd)
    if ONE.search(body):
        return False
    for m in SED.finditer(body):
        if "i" not in m.group(1).replace("-", ""):
            continue
        script = m.group(3) or m.group(4) or m.group(5) or ""
        if any(re.match(r"\s*s(\W)", part) for part in re.split(r";\s*", script)):
            return True
    return False


# `gh pr create` as a command (not inside a heredoc's text)
PR_CREATE = re.compile(r"(?:^|[;&|(]|\n)\s*gh\s+pr\s+create\b")


def pre_push(data: dict) -> int:
    command = data.get("tool_input", {}).get("command", "")
    body = HEREDOC.sub("\n", command)
    if PR_CREATE.search(body) and "--draft" not in body:
        print(
            "Blocked: a PR is opened as a draft (`gh pr create --draft`), one a session; every "
            "slice is pushed to it and it is marked ready once (`gh pr ready`) at the end "
            "(CLAUDE.md rule 6; 1 Dec: 12 PRs, 10 production builds).",
            file=sys.stderr,
        )
        return 2
    if unbounded_sed(command):
        print(
            "Blocked: `sed -i 's/…/…/'` replaces every match, unseen (1 Dec: two models changed). "
            "Give it a line address (`345s/…/`), or check `[ $(grep -c '…' f) = 1 ] &&` first, "
            "or use Edit / a python replace with `assert s.count(old) == 1`.",
            file=sys.stderr,
        )
        return 2
    if not PUSH.search(command):
        return 0
    if not (ROOT / "scripts/map.mjs").exists():
        return 0
    code, out = run(["node", "scripts/map.mjs", "--check"], ROOT, timeout=30)
    if code != 0:
        print(
            "Blocked: docs/spec/map.md is stale (red on #371, #376, #407). Run `npm run map`, "
            f"commit it, then push.\n{out[-500:]}",
            file=sys.stderr,
        )
        return 2
    code, out = run(["python3", "scripts/check.py"], ROOT, timeout=60)
    if code != 0:
        errors = [line for line in out.splitlines() if line.startswith("[ERROR")]
        print("Blocked: check.py has errors (#491 went red on a 803-line file; RULES_LOG 5 Dec). "
              "Fix, then push.\n" + "\n".join(errors or out.splitlines()[-5:])[-2000:],
              file=sys.stderr)
        return 2
    failures = lint_parts()
    if failures:
        print("Blocked: a whole-repo part of `npm run lint` fails, as CI's static job would "
              "(RULES_LOG 15 Dec: #578 red on 3 Italian names). Fix, then push.\n\n"
              + "\n\n".join(failures)[-3000:], file=sys.stderr)
        return 2
    failures = related_checks()
    if failures:
        print("Blocked: related tests or typecheck fail in a touched workspace (PAT-91; "
              "RULES_LOG 2 Dec). Fix, then push.\n\n" + "\n\n".join(failures)[-3000:],
              file=sys.stderr)
        return 2
    return 0


def post_edit(data: dict) -> int:
    path = rel(data.get("tool_input", {}).get("file_path", ""))
    if path.endswith(".css") and (ROOT / path).exists():
        # Q-538 (a), W-198: a raw px, hex or small font may not grow (scripts/css-check.py)
        code, out = run([sys.executable, "scripts/css-check.py", path], ROOT)
        if code != 0:
            print(f"{out[-2000:]}", file=sys.stderr)
            return 2
        return 0
    ws = workspace(path)
    if not ws or not path.endswith(CODE) or not (ROOT / path).exists():
        return 0
    run(["npx", "--no-install", "prettier", "--write", "--log-level=warn", path], ROOT)
    code, out = run(
        ["npx", "--no-install", "eslint", "--pass-on-unpruned-suppressions",
         *suppressions(ws), str(Path(path).relative_to(ws))],
        ROOT / ws,
    )
    if code != 0:
        print(f"eslint on {path} (PAT-90; fix it, never add to the baseline):\n{out[-3000:]}",
              file=sys.stderr)
        return 2
    # The English names, whole repo (1 s): caught at the edit that makes the fault, by Claude
    # and every worker (RULES_LOG 15 Dec: 2 faults found only after their commit).
    code, out = run(["npx", "--no-install", "tsx", "scripts/rename/left.ts", "--check"], ROOT, 60)
    if code != 0:
        print(f"names (Q-523 (b); fix it, never raise the baseline):\n{out[-1500:]}",
              file=sys.stderr)
        return 2
    return 0


def suppressions(ws: str) -> list[str]:
    baseline = ROOT / ws / "lint-baseline.json"
    return ["--suppressions-location", "lint-baseline.json"] if baseline.exists() else []


GENERIC = {"index.ts", "index.tsx", "page.tsx", "layout.tsx", "route.ts", "README.md",
           "package.json", "types.ts", "schema.ts", "utils.ts"}


def changed_paths() -> list[str]:
    """Every path this branch touches, any kind, deleted and renamed-away ones too."""
    base = subprocess.run(["git", "merge-base", "HEAD", "origin/main"], cwd=ROOT,
                          capture_output=True, text=True).stdout.strip() or "HEAD"
    names = set()
    for cmd in (["git", "diff", "--name-only", "--no-renames", base],
                ["git", "ls-files", "--others", "--exclude-standard"]):
        names.update(subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
                     .stdout.split())
    return sorted(names)


def text_tests(paths: list[str]) -> list[str]:
    """Test files that name a changed path in their text (its path, or its file name when that
    is not a generic one): `vitest related` follows imports only, so a test reading a .yml, a
    .css or a table by its name was skipped (RULES_LOG 14 Dec: #575 red on `guards.test.mjs`
    after migrate-v2.yml was renamed; #407 the ORCA table; kit.css)."""
    terms = set()
    for p in paths:
        if re.search(r"\.test\.", p):
            continue
        terms.add(p)
        name = Path(p).name
        if name not in GENERIC:
            terms.add(name)
    if not terms:
        return []
    args = ["git", "grep", "-l", "-F"]
    for t in sorted(terms):
        args += ["-e", t]
    out = subprocess.run(args + ["--", "*.test.ts", "*.test.tsx", "*.test.mjs"], cwd=ROOT,
                         capture_output=True, text=True).stdout.split()
    return sorted(set(out))


def changed_files() -> list[str]:
    """Files changed on this branch (committed or not) plus untracked ones."""
    base = subprocess.run(["git", "merge-base", "HEAD", "origin/main"], cwd=ROOT,
                          capture_output=True, text=True).stdout.strip() or "HEAD"
    names = set()
    for cmd in (["git", "diff", "--name-only", base],
                ["git", "ls-files", "--others", "--exclude-standard"]):
        names.update(subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
                     .stdout.split())
    return sorted(n for n in names if n.endswith(CODE) and workspace(n) and (ROOT / n).exists())


WAITS_ON_CI = re.compile(
    r"\bwaiting\s+(?:for|on)\s+(?:the\s+)?CI\b"
    r"|\b(?:once|until|when|after)\b[^.\n]{0,40}\bCI\b[^.\n]{0,30}"
    r"\b(?:finish|end|green|pass|done|result|complete)"
    r"|\b(?:once|until|when)\s+(?:#\d+|it|the\s+PR)\s+(?:is\s+)?merge[sd]\b"
    r"|\bwatching\b[^.\n]{0,40}\bmerge"
    r"|\b(?:isn't|is\s+not|not)\s+(?:yet\s+)?merged\s+yet\b|\bisn't\s+merged\b[^.\n]{0,40}\bwatch",
    re.I,
)


def last_reply(data: dict) -> str:
    """The reply that is about to end the turn: from the hook input, else the transcript."""
    text = data.get("last_assistant_message")
    if isinstance(text, str):
        return text
    try:
        lines = Path(data.get("transcript_path", "")).read_text().splitlines()
    except OSError:
        return ""
    for line in reversed(lines[-50:]):
        try:
            row = json.loads(line)
        except ValueError:
            continue
        if row.get("type") == "assistant":
            parts = row.get("message", {}).get("content", [])
            return " ".join(p.get("text", "") for p in parts if p.get("type") == "text")
    return ""


# The whole-repo parts of `npm run lint` that take under 2 s together (measured 15 Dec: 0.06,
# 1.0, 0.04, 0.09 s); eslint runs per file in post-edit, map.mjs and check.py above.
LINT_PARTS = (
    ["node", "scripts/cpd.mjs"],
    ["node", "scripts/replaced.mjs"],
    ["npx", "--no-install", "tsx", "scripts/rename/left.ts", "--check"],
    ["python3", "scripts/css-check.py"],
)


def lint_parts() -> list[str]:
    """Each cheap lint part on its own, so one failing does not hide the next (memory
    lint-before-push: a chain stops at its first failure)."""
    failures = []
    for cmd in LINT_PARTS:
        if not any((ROOT / part).is_file() for part in cmd if part.startswith("scripts/")):
            continue
        code, out = run(cmd, ROOT, timeout=60)
        if code != 0:
            failures.append(f"{' '.join(cmd)}:\n{out[-1500:]}")
    return failures


def related_checks() -> list[str]:
    """`vitest related` then `tsc` in each workspace the branch touches, from that workspace
    (the kit's suite runs only from `packages/kit`). A state that passed is not run again."""
    files = changed_files()
    paths = changed_paths()
    if not files and not text_tests(paths):
        return []
    digest = hashlib.sha256()
    for f in paths:
        digest.update(f.encode() + ((ROOT / f).read_bytes() if (ROOT / f).is_file() else b"-"))
    stamp = STATE / "stop-passed"
    if stamp.exists() and stamp.read_text() == digest.hexdigest():
        return []
    failures = []
    for ws in WORKSPACES:
        mine = [str(Path(f).relative_to(ws)) for f in files if workspace(f) == ws]
        if not mine:
            continue
        code, out = run(["npx", "--no-install", "vitest", "related", "--run",
                         "--passWithNoTests", *mine], ROOT / ws, timeout=540)
        if code != 0:
            failures.append(f"vitest related in {ws}:\n{out[-2500:]}")
            continue
        code, out = run(["npx", "--no-install", "tsc", "--noEmit"], ROOT / ws)
        if code != 0:
            failures.append(f"tsc in {ws}:\n{out[-2500:]}")
    by_ws: dict[str, list[str]] = {}
    for t in text_tests(changed_paths()):
        by_ws.setdefault(workspace(t) or ".", []).append(t)
    for ws, tests in by_ws.items():
        code, out = run(["npx", "--no-install", "vitest", "run", "--passWithNoTests",
                         *[t if ws == "." else str(Path(t).relative_to(ws)) for t in tests]], ROOT / ws, timeout=540)
        if code != 0:
            failures.append(f"tests naming a changed file, in {ws}:\n{out[-2500:]}")
    if not failures:
        STATE.mkdir(parents=True, exist_ok=True)
        stamp.write_text(digest.hexdigest())
    return failures


def refusals(today) -> dict[str, int]:
    """Items of BACKLOG refused today, with their count of `**Refused D Mon**` marks (any day)."""
    backlog = ROOT / "docs/spec/changes/BACKLOG.md"
    if not backlog.exists():
        return {}
    mark_today = f"**Refused {today.day} {today.strftime('%b')}**"
    counts: dict[str, int] = {}
    hit: set[str] = set()
    item = None
    for line in backlog.read_text(encoding="utf-8").splitlines():
        m = re.match(r"^- \*\*(W-\d+)\*\*", line)
        if m:
            item = m.group(1)
        elif not line.startswith(" "):
            item = None
        if item:
            counts[item] = counts.get(item, 0) + len(re.findall(r"\*\*Refused \d+ \w+\*\*", line))
            if mark_today in line:
                hit.add(item)
    return {i: counts[i] for i in sorted(hit) if counts[i] >= 2}


def prompt(data: dict) -> int:
    from datetime import date
    loops = refusals(date.today())
    if loops:
        names = ", ".join(f"{i} ({n} refused rounds)" for i, n in loops.items())
        print(json.dumps({"hookSpecificOutput": {
            "hookEventName": "UserPromptSubmit",
            "additionalContext": (
                f"REFUSAL LOOP: {names}. For these items the next drawing is a study sheet: "
                "6–8 different families, each named after its source (a kit piece, a known "
                "chart type, a reference he gave), never one more round; a look he cannot "
                "name is asked as a reference (a screenshot). design.md 3.")}}))
    return 0


def stop(data: dict) -> int:
    if not data.get("stop_hook_active") and WAITS_ON_CI.search(last_reply(data)[-800:]):
        print(json.dumps({"decision": "block", "reason": (
            "This reply waits for CI or a merge. CI runs in the background, a push never waits "
            "for its result, and a merge is his (CLAUDE.md; his 15, 17, 26 Nov and 1 Dec): push "
            "what is done to the session's draft PR and go on. If nothing is left, say so "
            "without waiting.")}))
        return 0
    failures = related_checks()
    if not failures:
        return 0
    reason = "Related tests or typecheck fail on the changed files (PAT-91):\n\n" + \
        "\n\n".join(failures)
    if data.get("stop_hook_active"):
        # Already blocked once this turn: tell the user, never loop.
        print(json.dumps({"systemMessage": reason[:1500]}))
        return 0
    print(json.dumps({"decision": "block", "reason": reason}))
    return 0


if __name__ == "__main__":
    handlers = {"pre-edit": pre_edit, "pre-push": pre_push, "post-edit": post_edit, "stop": stop,
                "prompt": prompt}
    if len(sys.argv) != 2 or sys.argv[1] not in handlers:
        sys.exit(f"usage: guard.py {{{'|'.join(handlers)}}}")
    sys.exit(handlers[sys.argv[1]](read_input()))
