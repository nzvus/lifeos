#!/usr/bin/env python3
"""Claude Code guards (PAT-91, PRD-41). One script, one subcommand per hook event.

  pre-edit   PreToolUse Edit|Write|MultiEdit: an edit under docs/spec/ (except changes/) is
             blocked unless a change folder is open (PRD-41: the spec changes only through one).
  pre-push   PreToolUse Bash: a `git push` is blocked while check.py has errors,
             or a cheap whole-repo part fails: cpd, replaced, the English names, css-check, reads.mjs,
             the map, old-forms and two tests (`lint_parts`; RULES_LOG 15 Dec: #578 red on 3 Italian names),
             or a page asks the browser for more script than its most (`weight_check`: a build, only
             when what the browser gets changed).
             Also any `sed -i` substitution with no line address and no count of exactly 1
             checked before it (global P-039; 1 Dec it changed two models, `grep -c` said 2).
             Also a `gh pr create` without `--draft` (one draft PR a session, marked ready once:
             1 Dec, 12 PRs and 10 production builds; his «ne fai troppe… vercel mi blocca»).
  post-edit  PostToolUse Edit|Write|MultiEdit: prettier --write, then eslint on the file;
             lint errors go back to Claude (exit 2). Then the English names, whole repo
             (`left.ts --check`, 1 s; RULES_LOG 15 Dec: 2 faults seen only after the commit).
             A .css file: scripts/css-check.py instead — a raw px, hex or font under 12 px
             may not grow past its baseline (Q-538 (a), W-198).
  stop       Stop: `vitest related` on the branch's changed files, then `tsc --noEmit` in each
             touched workspace (typecheck last: vitest does not typecheck). A failure blocks the
             stop once; a state that already passed is not run again.
             The same tests and typecheck also run before a `git push` (RULES_LOG 2 Dec: a kit
             test red on CI after `vitest related` ran from the root only; #407 the same way).
             And every test whose text names a changed path, any kind, deleted too
             (`text_tests`; RULES_LOG 14 Dec: a rename turned `guards.test.mjs` red on #575).
  checks     No hook: the related tests, the typecheck and the pages' weight, and the stamps the push
             passes on; `tests` = the first two alone, the stop's. A push whose stamps are not right
             runs it itself, in a turn of fleet's (`fleet.py heavy`), and stops it before the
             hook's own time is over; a push so refused says the command to run in the background.
  prompt     UserPromptSubmit: while a BACKLOG item refused today has two refused rounds or
             more, each of his messages carries a line: the next reply is a study sheet of
             6–8 families, not one more round (design.md 3; W-46 refused five times, 2 Dec).

The user, 6 Nov: «come ci assicuriamo che ricostruendo… non abbiamo di nuovo lo stesso
problema?» (PROD-38). Hook input arrives as JSON on stdin (Claude Code hooks).
"""
import contextlib
import hashlib
import json
import os
import re
import shlex
import signal
import subprocess
import sys
import tempfile
import time
from datetime import datetime
from pathlib import Path
from typing import NamedTuple

# each run and refusal in fleet's one log (W-228, fleet P-111): the copy beside the repo's other hooks
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / ".claude/hooks"))
from checklog import alarm, fleet_home, followed, ran  # noqa: E402

ROOT = Path(os.environ.get("CLAUDE_PROJECT_DIR") or Path(__file__).resolve().parents[2])
WORKSPACES = (".", "packages/kit")  # the app at the root (v1 retired 6 Nov), the kit
CODE = (".ts", ".tsx")
STATE = ROOT / ".claude/hooks-state"
START_AT = time.monotonic()
ENDS_BY = 560  # s from START_AT: the hook is killed at 600, and a killed hook lets the push through
NEEDS = 90  # s: checks that could start only later than this before ENDS_BY are not started
CHECK = "lifeos guard"  # its row in fleet:features/checks.md


def read_input() -> dict:
    try:
        return json.load(sys.stdin)
    except ValueError:
        return {}


def git_dirs(folder: Path) -> tuple[Path, Path] | None:
    """The checkout a folder is in, and the repository it belongs to (one for all its worktrees)."""
    p = subprocess.run(["git", "-C", str(folder), "rev-parse", "--path-format=absolute",
                        "--show-toplevel", "--git-common-dir"], capture_output=True, text=True)
    lines = p.stdout.splitlines()
    return (Path(lines[0]), Path(lines[1])) if p.returncode == 0 and len(lines) == 2 else None


def root_for(data: dict) -> Path:
    """The checkout this call works in: the edited file's, the `git -C` or `cd` before a push, else
    the session's folder. CLAUDE_PROJECT_DIR is the main checkout in a worktree session too, so
    every guard looked at the wrong tree and passed (RULES_LOG 22 Dec). Another repo: ROOT stays."""
    args = data.get("tool_input") or {}
    at = Path(data.get("cwd") or ROOT)
    if args.get("file_path"):
        at = (at / args["file_path"]).parent
    body = HEREDOC.sub("\n", args.get("command", ""))
    push = PUSH.search(body)
    if push:
        for to in (re.findall(rf"{START}cd\s+({WORD})", body[:push.start()])
                   + re.findall(rf"\s-C\s+({WORD})", push.group())):
            at = at / Path(to.strip("'\"")).expanduser()
    # os.path: a path too long is no folder; Path.is_dir raises on it before Python 3.14 (CI)
    while not os.path.isdir(at) and at != at.parent:
        at = at.parent
    here, main = git_dirs(at), git_dirs(ROOT)
    return here[0] if here and main and here[1] == main[1] else ROOT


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


def run(cmd: list[str], cwd: Path, timeout: float = 300, more=lambda: 0, grace: float = 0) -> tuple[int, str]:
    """A command in its own process group: on timeout the whole group is killed. On 20 Dec
    `subprocess.run`'s timeout killed `npx` only and left vitest running 26 min (W-232). The same
    when this process is told to end. `more`: seconds more, asked when the timeout is over.
    `grace`: s it has to end its own children, which are in groups of their own."""
    p = subprocess.Popen(cmd, cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                         text=True, start_new_session=True)
    began = time.monotonic()
    try:
        try:
            out, err = p.communicate(timeout=timeout)
        except subprocess.TimeoutExpired:
            if (left := more()) <= 0:
                raise
            out, err = p.communicate(timeout=left)
    except BaseException as e:
        with contextlib.suppress(ProcessLookupError, subprocess.TimeoutExpired):
            if grace:
                os.killpg(p.pid, signal.SIGTERM)
                p.communicate(timeout=grace)
        with contextlib.suppress(ProcessLookupError):
            os.killpg(p.pid, signal.SIGKILL)
        out, err = p.communicate()
        if not isinstance(e, subprocess.TimeoutExpired):
            raise
        return 124, (f"timed out after {time.monotonic() - began:.0f} s, its process group killed\n"
                     f"{(out + err).strip()}")
    return p.returncode, (out + err).strip()


def refuse(key: str, text: str) -> int:
    """Refuse the call: the reason goes back to Claude with its alarm's id (W-228)."""
    print(f"{text}\n[alarm {alarm(CHECK, key, text)}]", file=sys.stderr)
    return 2


def pre_edit(data: dict) -> int:
    path = rel(data.get("tool_input", {}).get("file_path", ""))
    if path.startswith("docs/spec/") and not path.startswith("docs/spec/changes/"):
        if not open_changes():
            return refuse("spec-no-change",
                f"Blocked: {path} is the spec. It changes only through an open change "
                "(PRD-41): create docs/spec/changes/YYYY-MM-DD-name/ with proposal.md, "
                "delta.md, tasks.md first, or put his words in docs/spec/changes/BACKLOG.md.")
    return 0


# Only a command: at a line's start or after ; & | ( — never the words in a commit message.
# What may stand before the program (`timeout 100`, `X=1`, `then`), and git's own options before
# `push`: `timeout 60 git push` and `git -c … push` went unseen (RULES_LOG 22 Dec, 10 pushes).
WORD = r"""(?:[^\s'";&|]|'[^']*'|"[^"]*")+"""
# Each option is read one way only: `--x` was both `--` + `x` and `-` + `-x`, and `-c` both an option
# alone and one with a value, so 25 options took minutes and a killed hook lets the push through
# (W-243). An option with a value (`-c`, `-C`, `-k`, `-s`) takes the next word unless that is an
# option; a run of them goes in pairs, as it did.
LIMIT = r"""(?:\s+-[ks]\s+-[ks](?=\s)(?:\s+(?!-\S)\S+)??|\s+-[ks](?=\s)(?!\s+-[ks]\s)(?:\s+(?!-\S)\S+)?|\s+(?!-[ks]\s)-\S+)*"""
START = rf"(?:^|[;&|(]|\n)\s*(?:(?:then|do|time|nohup|env|timeout{LIMIT}\s+[\d.]+[smh]?|\w+={WORD})\s+)*"
FLAG = rf"-[\w-]+(?:={WORD})?"
VALUE = rf"(?!{FLAG}\s){WORD}\s+"
OPTIONS = rf"(?:-[Cc]\s+-[Cc]\s+(?:{VALUE})??|-[Cc]\s+(?!-[Cc]\s)(?:{VALUE})?|(?!-[Cc]\s){FLAG}\s+)*"
PUSH = re.compile(rf"{START}git\s+{OPTIONS}push\b")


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
PR_CREATE = re.compile(rf"{START}gh\s+pr\s+create\b")


def pre_push(data: dict) -> int:
    command = data.get("tool_input", {}).get("command", "")
    body = HEREDOC.sub("\n", command)
    if PR_CREATE.search(body) and "--draft" not in body:
        return refuse("pr-not-draft",
            "Blocked: a PR is opened as a draft (`gh pr create --draft`), one a session; every "
            "slice is pushed to it and it is marked ready once (`gh pr ready`) at the end "
            "(CLAUDE.md rule 5; 1 Dec: 12 PRs, 10 production builds).")
    if unbounded_sed(command):
        return refuse("sed-unbounded",
            "Blocked: `sed -i 's/…/…/'` replaces every match, unseen (1 Dec: two models changed). "
            "Give it a line address (`345s/…/`), or check `[ $(grep -c '…' f) = 1 ] &&` first, "
            "or use Edit / a python replace with `assert s.count(old) == 1`.")
    if not PUSH.search(command):
        return 0
    if not (ROOT / "scripts/check.py").exists():
        return 0
    code, out = run(["python3", "scripts/check.py"], ROOT, timeout=60)
    if code != 0:
        errors = [line for line in out.splitlines() if line.startswith("[ERROR")]
        return refuse("check-errors",
              "Blocked: check.py has errors (#491 went red on a 803-line file; RULES_LOG 5 Dec). "
              "Fix, then push.\n" + "\n".join(errors or out.splitlines()[-5:])[-2000:])
    failures = lint_parts()
    if failures:
        return refuse("lint-part",
              "Blocked: a whole-repo part of `npm run lint` fails, as CI's static job would "
              "(RULES_LOG 15 Dec: #578 red on 3 Italian names). Fix, then push.\n\n"
              + "\n\n".join(failures)[-3000:])
    due, weight = tests_due(), weight_due()
    if not due and not weight:
        return 0
    try:
        # only tests that read a text need no turn
        failures = apart("checks", bool(weight) or not due.light, ENDS_BY - NEEDS)
    except NotRun as e:
        return refuse("lane-busy",
              f"Blocked: {e}, so the related tests, the typecheck or the pages' weight are not "
              "known. Run this in the background, then push again: it passes at once on what this "
              f"writes.\n{e.command}")
    if failures and tests_due():
        return refuse("push-tests",
              "Blocked: related tests or typecheck fail in a touched workspace (PAT-91; "
              f"RULES_LOG 2 Dec). Fix, then push.\n\n{failures[-3000:]}")
    if failures:
        return refuse("push-weight",
              "Blocked: the build or the pages' weight, as in CI's build job (12 of the 48 commits "
              f"red there, 23 to 26 Dec).\n\n{failures[-3000:]}")
    return 0


def post_edit(data: dict) -> int:
    path = rel(data.get("tool_input", {}).get("file_path", ""))
    if path.endswith(".css") and (ROOT / path).exists():
        # Q-538 (a), W-198: a raw px, hex or small font may not grow (scripts/css-check.py)
        code, out = run([sys.executable, "scripts/css-check.py", path], ROOT)
        if code != 0:
            return refuse("css", f"{out[-2000:]}")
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
        return refuse("eslint", f"eslint on {path} (PAT-90; fix it, never add to the baseline):\n{out[-3000:]}")
    # The English names, whole repo (1 s): caught at the edit that makes the fault, by Claude
    # and every worker (RULES_LOG 15 Dec: 2 faults found only after their commit).
    code, out = run(["npx", "--no-install", "tsx", "scripts/rename/left.ts", "--check"], ROOT, 60)
    if code != 0:
        return refuse("names", f"names (Q-523 (b); fix it, never raise the baseline):\n{out[-1500:]}")
    return 0


def suppressions(ws: str) -> list[str]:
    baseline = ROOT / ws / "lint-baseline.json"
    return ["--suppressions-location", "lint-baseline.json"] if baseline.exists() else []


GENERIC = {"index.ts", "index.tsx", "page.tsx", "layout.tsx", "route.ts", "README.md",
           "package.json", "types.ts", "schema.ts", "utils.ts",
           "proposal.md", "delta.md", "tasks.md"}  # every change folder has these three


def branch_base() -> str:
    """The commit of main this branch stands on."""
    return subprocess.run(["git", "merge-base", "HEAD", "origin/main"], cwd=ROOT,
                          capture_output=True, text=True).stdout.strip() or "HEAD"


def content(paths: list[str], first: str = "") -> str:
    """What these files hold now, as one stamp; a deleted one counts too."""
    digest = hashlib.sha256(first.encode())
    for f in paths:
        digest.update(f.encode() + ((ROOT / f).read_bytes() if (ROOT / f).is_file() else b"-"))
    return digest.hexdigest()


def changed_paths() -> list[str]:
    """Every path this branch touches, any kind, deleted and renamed-away ones too."""
    base = branch_base()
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
    args = ["git", "grep", "-F"]
    for t in sorted(terms):
        args += ["-e", t]
    out = subprocess.run(args + ["--", "*.test.ts", "*.test.tsx", "*.test.mjs"], cwd=ROOT,
                         capture_output=True, text=True).stdout.splitlines()
    # a comment that cites a document does not read it: one in a database test ran that test on
    # every push of a change folder (26 Dec)
    return sorted({name for name, _, line in (hit.partition(":") for hit in out)
                   if not COMMENT.match(line)})


COMMENT = re.compile(r"\s*(?://|/\*|\*)")


def light(tests: list[str]) -> bool:
    """Tests that need no turn: none starts a database, and one worker is enough. The
    two that name BACKLOG.md take 33 s and 0.5 GB, yet a push of text waited 240 s behind other
    sessions' builds and was refused, four times in a row (26 Dec). Never with memory short."""
    if any(".db.test." in t or "pglite" in (ROOT / t).read_text(encoding="utf-8").lower()
           for t in tests):
        return False
    try:
        kb = int(re.search(r"MemAvailable:\s+(\d+)", Path("/proc/meminfo").read_text()).group(1))
    except (OSError, AttributeError):
        return False
    return kb >= 6_000_000


def changed_files() -> list[str]:
    """Files changed on this branch (committed or not) plus untracked ones."""
    base = branch_base()
    names = set()
    for cmd in (["git", "diff", "--name-only", base],
                ["git", "ls-files", "--others", "--exclude-standard"]):
        names.update(subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
                     .stdout.split())
    return sorted(n for n in names if n.endswith(CODE) and workspace(n) and (ROOT / n).exists())


# No guard on a reply's words about CI or a merge (his «yc» on tune-rules 1 (a), 19 Dec): 57
# blocks since 19 Nov, 42 followed by no tool, 28 only reworded (fleet's count). The rule stays
# as text, CLAUDE.md rule 5. Undo: `git revert` of this commit.


ONE_WORKER = ["--maxWorkers=1"]
# The whole-repo parts of `npm run lint` that take under 2 s together (measured 15 Dec: 0.06,
# 1.0, 0.04, 0.09 s); eslint runs per file in post-edit, check.py above.
LINT_PARTS = (
    ["node", "scripts/cpd.mjs"],
    ["node", "scripts/map.mjs"],
    ["node", "scripts/replaced.mjs"],
    ["node", "scripts/wall.mjs"],
    ["node", "scripts/reuse.mjs"],
    ["node", "scripts/front-map.mjs", "--check"],
    ["npx", "--no-install", "tsx", "scripts/rename/left.ts", "--check"],
    ["python3", "scripts/css-check.py"],
    # not in `npm run lint`: CI's `reads.test.mjs` runs it (2,4 s; 22 Dec, red on a new reader with no kind)
    ["node", "scripts/reads.mjs"],
    # CI's tests that read the whole repo, so no changed file's import leads to them (0,6 and 1,7 s;
    # red in #759, and on 24 Dec «zod by its pieces» and the glossary)
    ["node", "scripts/old-forms.mjs"],
    ["npx", "--no-install", "vitest", "run", *ONE_WORKER,
     "scripts/client-weight.test.mjs", "shells/web/src/i18n/glossary.test.ts"],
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


class NotRun(Exception):
    """The checks did not run to their end: nothing is known. `command` runs them outside the hook."""

    def __init__(self, why: str, command: str):
        super().__init__(why)
        self.command = command


def apart(what: str, big: bool, wait: float) -> str:
    """`guard.py <what>` as a process of its own, stopped before the hook's time is over; what failed,
    or "". A big one stands in the computer's one line (`fleet.py heavy`: on 23 Dec tests beside a
    build took all the laptop's memory, W-259), never `--alone`: fleet gives `checks` the memory
    it needs beside a small job (27 Dec: alone, pushes held the computer 40 % of an hour). Killed for
    memory (137) = not run, never a red test.
    `wait`: s from the hook's start by which its turn must have come. No fleet here, or inside a turn
    already: the same process with no turn, never none."""
    fleet = fleet_home() / "fleet.py"
    turn = big and not os.environ.get("FLEET_SLOT") and fleet.is_file()
    cmd = [*([str(fleet), "heavy", "--minutes", "30"] if turn else []),
           sys.executable, str(Path(__file__).resolve()), what]
    since = lambda: time.monotonic() - START_AT  # noqa: E731
    with tempfile.TemporaryDirectory(prefix="guard-") as box:
        begun = Path(box) / "begun"
        os.environ["GUARD_BEGUN"] = str(begun)
        code, out = run(cmd, ROOT, timeout=max(1, wait - since()), grace=10,
                        more=lambda: ENDS_BY - since() if begun.exists() else 0)
        if code in (0, 1) and begun.exists():
            return out if code else ""
        why = (f"no turn for the checks in {since():.0f} s" if code == 124 and not begun.exists()
               else f"the checks were stopped after {since():.0f} s" if code == 124
               else f"the checks did not run to their end (exit {code}: {out[-300:]})")
    raise NotRun(why, f"  cd {shlex.quote(str(ROOT))} && {shlex.join(cmd)}")


def checks(data: dict, parts=None) -> int:
    """The big checks themselves, with no turn of their own: exit 1 and what failed."""
    if begun := os.environ.pop("GUARD_BEGUN", ""):
        Path(begun).touch()
    for part in parts or (related_checks, weight_check):
        if failures := part():
            print("\n\n".join(failures))
            return 1
    return 0


def tests(data: dict) -> int:
    return checks(data, (related_checks,))


def workers() -> list[str]:
    """Vitest's workers by the memory that is free, never one per core: on the database tests each
    took up to 1.9 GB, and with four sessions the laptop fell under 2 GB (22 Dec). 2 GB a worker,
    4 GB left to the rest; one at least, so no check is dropped."""
    try:
        kb = int(re.search(r"MemAvailable:\s+(\d+)", Path("/proc/meminfo").read_text()).group(1))
    except (OSError, AttributeError):
        return []
    # in a turn, 3: four pass the 10 GB of its box (27 Dec)
    most = 3 if os.environ.get("FLEET_SLOT") else (os.cpu_count() or 2) - 1
    n = max(1, min(most, (kb // 1024 - 4096) // 2048))
    return [f"--maxWorkers={n}"]


def limit() -> int:
    """Seconds one vitest may take. In a turn by hand 25 min: on 31 Dec 2,961 green tests took over
    540 s and were called red. In the hook `apart` stops it well before."""
    return 1500 if os.environ.get("FLEET_SLOT") else 540


def tail(code: int, out: str) -> str:
    """The end of what failed; one stopped at its limit says so first (its first line was cut off)."""
    said = out.splitlines()[0] + " (no test is known to be red)\n" if code == 124 and out else ""
    return said + out[-2500:]


class Due(NamedTuple):
    """The related tests still to run for this tree, and the stamp they write when they pass."""
    files: list[str]
    tests: list[str]
    now: str
    light: bool  # no code of a workspace: only tests that read a text


def tests_due() -> Due | None:
    """None: nothing to test, or this state passed already."""
    files, paths = changed_files(), changed_paths()
    named = text_tests(paths)
    if not files and not named:
        return None
    now = content(paths)
    stamp = STATE / "stop-passed"
    if stamp.exists() and stamp.read_text() == now:
        return None
    return Due(files, named, now, not files and light(named))


def related_checks() -> list[str]:
    """`vitest related` then `tsc` in each workspace the branch touches, from that workspace
    (the kit's suite runs only from `packages/kit`). A state that passed is not run again."""
    if not (due := tests_due()):
        return []
    files, tests, now, alone = due
    failures = []
    for ws in WORKSPACES:
        mine = [str(Path(f).relative_to(ws)) for f in files if workspace(f) == ws]
        if not mine:
            continue
        code, out = run(["npx", "--no-install", "vitest", "related", "--run", *workers(),
                         "--passWithNoTests", *mine], ROOT / ws, timeout=limit())
        if code != 0:
            failures.append(f"vitest related in {ws}:\n{tail(code, out)}")
            continue
        code, out = run(["npx", "--no-install", "tsc", "--noEmit"], ROOT / ws)
        if code != 0:
            failures.append(f"tsc in {ws}:\n{out[-2500:]}")
    by_ws: dict[str, list[str]] = {}
    for t in tests:
        by_ws.setdefault(workspace(t) or ".", []).append(t)
    for ws, named in by_ws.items():
        code, out = run(["npx", "--no-install", "vitest", "run", *(ONE_WORKER if alone else workers()),
                         "--passWithNoTests",
                         *[t if ws == "." else str(Path(t).relative_to(ws)) for t in named]],
                        ROOT / ws, timeout=limit())
        if code != 0:
            failures.append(f"tests naming a changed file, in {ws}:\n{tail(code, out)}")
    if not failures:
        STATE.mkdir(parents=True, exist_ok=True)
        (STATE / "stop-passed").write_text(now)
    return failures


# What changes the script a page asks for. Of 190 commits in CI, 23 to 26 Dec, the 12 red on weight
# all touched these; none of the 45 with core or texts alone did, so those push as fast as before.
BROWSER = re.compile(r"(?:shells/web|packages/(?:kit|app))/src/.*\.tsx?$"
                     r"|package-lock\.json$|shells/web/next\.config\.ts$|scripts/client-weight\.mjs$")
CODE_READ = re.compile(r".*\.(?:tsx?|mjs|json)$")


def weight_due() -> str:
    """The stamp to write once the pages are weighed; "" when what the browser gets did not change,
    or passed already."""
    paths = [p for p in changed_paths() if CODE_READ.match(p) and ".test." not in p]
    if not any(map(BROWSER.match, paths)) or not (ROOT / "scripts/push-weight.mjs").is_file():
        return ""
    now = content(paths, branch_base())
    stamp = STATE / "weight-passed"
    return "" if stamp.exists() and stamp.read_text() == now else now


def weight_check() -> list[str]:
    """A build and each page's weight as CI will read it (`scripts/push-weight.mjs`), when what the
    browser gets changed; a state that passed is not built again. Not here, by their cost: the
    layout spec (187 s a run, 78 runs for the 16 reds CI's own 6 minutes found, 23 to 26 Dec) and
    the kit's photos."""
    if not (now := weight_due()):
        return []
    for cmd in (["npm", "run", "build"], ["node", "scripts/push-weight.mjs"]):
        code, out = run(cmd, ROOT)
        if code != 0:
            return [f"{' '.join(cmd)}:\n{out[-2500:]}"]
    STATE.mkdir(parents=True, exist_ok=True)
    (STATE / "weight-passed").write_text(now)
    return []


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


DRAWINGS = Path(os.environ.get("LIFEOS_DRAWINGS") or
                Path.home() / "Syncthing/.fleet-carry/from-lifeos")


def drawings(data: dict) -> list[str]:
    """The drawings this session made for the user with no answer beside them (W-207): a page of
    DRAWINGS written since the session began and named in what it did."""
    log = Path(data.get("transcript_path") or "/nowhere")
    if not log.is_file() or not DRAWINGS.is_dir() or not (ROOT / "scripts/reuse.mjs").is_file():
        return []
    with log.open(errors="replace") as h:
        began = next((m[1] for m in (re.search(r'"timestamp":"([^"]+)"', line) for line in h) if m), "")
    if not began:
        return []
    since = datetime.fromisoformat(began.replace("Z", "+00:00")).timestamp()
    new = sorted({p.parent for p in DRAWINGS.glob("*/*.html") if p.stat().st_mtime > since})
    if not new:
        return []
    said = log.read_text(errors="replace")
    out = []
    for d in new:
        # written by this session, not only read or listed: the Write tool, or a command that copies there
        there = rf'from-lifeos/{re.escape(d.name)}(?![\w-])'
        if not re.search(rf'"file_path":"[^"]*{there}|(?:\b(?:cp|mv|rsync|tee)\b|>)[^\n]{{0,300}}?{there}', said):
            continue
        code, text = run(["node", "scripts/reuse.mjs", "--drawing", str(d)], ROOT, 60)
        if code != 0:
            out.append(text[-1500:])
    return out


def stop(data: dict) -> int:
    if data.get("stop_hook_active"):
        followed(CHECK, "stop-tests", data)  # was the block answered with work, or with words?
    try:
        due = tests_due()
        failures = apart("tests", not due.light, 240) if due else ""
    except NotRun as e:
        # the push guard runs the same checks: Claude's turn is not held for a busy computer
        print(json.dumps({"systemMessage": f"Not checked at this stop: {e}."}))
        return 0
    drawn = drawings(data)
    if not failures and not drawn:
        return 0
    reason = "\n\n".join(
        (["Related tests or typecheck fail on the changed files (PAT-91):", failures] if failures else [])
        + (["A drawing for the user does not say what it is made of (W-207):", *drawn] if drawn else []))
    if data.get("stop_hook_active"):
        # Already blocked once this turn: tell the user, never loop.
        print(json.dumps({"systemMessage": reason[:1500]}))
        return 0
    tag = alarm(CHECK, "stop-tests", reason)
    print(json.dumps({"decision": "block", "reason": f"{reason}\n[alarm {tag}]"}))
    return 0


if __name__ == "__main__":
    handlers = {"pre-edit": pre_edit, "pre-push": pre_push, "post-edit": post_edit, "stop": stop,
                "prompt": prompt, "checks": checks, "tests": tests}
    if len(sys.argv) != 2 or sys.argv[1] not in handlers:
        sys.exit(f"usage: guard.py {{{'|'.join(handlers)}}}")
    # told to end: `run` ends its command first
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(143))
    if sys.argv[1] in ("checks", "tests"):  # no hook: no input, the checkout it is called in
        call = {"cwd": os.getcwd()}
    else:
        ran(CHECK)
        call = read_input()
    ROOT = root_for(call)
    STATE = ROOT / ".claude/hooks-state"
    sys.exit(handlers[sys.argv[1]](call))
