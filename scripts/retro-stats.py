#!/usr/bin/env python3
"""The cost of a stretch of work, for the retro's «Cost» line (Q-341 (a)).

usage: python3 scripts/retro-stats.py <from> <to>     (days, YYYY-MM-DD, Europe/Rome, both included)

Prints, for the days:
- model calls and tokens (output, cache write, cache read, input) by model, from the session
  transcripts (`~/.claude/projects/-home-nzvus-Projects-lifeos/**/*.jsonl`, subagents included;
  one reply is written as several lines with one `message.id`: counted once);
- sessions and active hours (gaps between replies over 10 min left out);
- PRs merged, CI runs, production builds (the Vercel status on each merge commit: «success»
  is a build, an ignored or rate-limited one is not);
- rounds turned down: «**Refused <day> <Mon>**» marks in BACKLOG.md dated inside the days;
- per merged PR: the tokens of the replies written on its branch (each reply carries `gitBranch`).
"""

import glob
import json
import os
import re
import subprocess
import sys
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

ROME = ZoneInfo("Europe/Rome")
TRANSCRIPTS = os.path.expanduser("~/.claude/projects/-home-nzvus-Projects-lifeos")
BACKLOG = os.path.join(os.path.dirname(__file__), "..", "docs/spec/changes/BACKLOG.md")
GAP = timedelta(minutes=10)
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()


def utc(ts: str) -> datetime:
    return datetime.fromisoformat(ts.replace("Z", "+00:00"))


def window(a: str, b: str) -> tuple[datetime, datetime]:
    start = datetime.combine(date.fromisoformat(a), datetime.min.time(), ROME)
    end = datetime.combine(date.fromisoformat(b) + timedelta(days=1), datetime.min.time(), ROME)
    return start.astimezone(timezone.utc), end.astimezone(timezone.utc)


def replies(start: datetime, end: datetime) -> list[dict]:
    """One row per model reply inside the window."""
    seen: dict[str, dict] = {}
    for f in glob.glob(os.path.join(TRANSCRIPTS, "**", "*.jsonl"), recursive=True):
        if datetime.fromtimestamp(os.path.getmtime(f), timezone.utc) < start:
            continue
        with open(f, encoding="utf-8") as fh:
            for line in fh:
                if '"usage"' not in line:
                    continue
                try:
                    d = json.loads(line)
                except json.JSONDecodeError:
                    continue
                m = d.get("message") or {}
                u = m.get("usage")
                if d.get("type") != "assistant" or not u or "timestamp" not in d:
                    continue
                t = utc(d["timestamp"])
                if not (start <= t < end):
                    continue
                key = m.get("id") or d.get("requestId") or d.get("uuid")
                seen[key] = {  # the last line of a reply holds its final usage
                    "t": t,
                    "model": m.get("model", "?"),
                    "session": d.get("sessionId", "?"),
                    "branch": d.get("gitBranch") or "?",
                    "sub": "/subagents/" in f,
                    "out": u.get("output_tokens", 0),
                    "write": u.get("cache_creation_input_tokens", 0),
                    "read": u.get("cache_read_input_tokens", 0),
                    "in": u.get("input_tokens", 0),
                }
    return sorted(seen.values(), key=lambda r: r["t"])


def gh(*args: str) -> str:
    return subprocess.run(["gh", *args], capture_output=True, text=True, check=True).stdout


def M(n: float) -> str:
    return f"{n / 1e6:.1f} M" if n >= 1e5 else f"{n / 1e3:.0f} k"


def sums(rows: list[dict]) -> dict:
    return {k: sum(r[k] for r in rows) for k in ("out", "write", "read", "in")}


def main() -> None:
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    a, b = sys.argv[1], sys.argv[2]
    start, end = window(a, b)
    rows = replies(start, end)

    print(f"# {a} … {b} (Europe/Rome)")
    s = sums(rows)
    sessions = {r["session"] for r in rows if not r["sub"]}
    active = sum(
        ((y["t"] - x["t"]) for x, y in zip(rows, rows[1:]) if y["t"] - x["t"] <= GAP),
        timedelta(),
    )
    print(
        f"model calls {len(rows)} · sessions {len(sessions)} · active {active.total_seconds() / 3600:.1f} h"
        f" · output {M(s['out'])} · cache write {M(s['write'])} · cache read {M(s['read'])}"
    )
    by_model: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        by_model[r["model"] + (" (subagent)" if r["sub"] else "")].append(r)
    for k, v in sorted(by_model.items(), key=lambda kv: -len(kv[1])):
        t = sums(v)
        print(f"  {k}: {len(v)} calls · output {M(t['out'])} · cache write {M(t['write'])} · cache read {M(t['read'])}")

    prs = json.loads(
        gh("pr", "list", "--state", "merged", "--limit", "300", "--search",
           f"merged:{start.date().isoformat()}..{end.date().isoformat()}",
           "--json", "number,title,headRefName,mergedAt,mergeCommit")
    )
    prs = [p for p in prs if start <= utc(p["mergedAt"]) < end]
    runs = json.loads(
        gh("run", "list", "--limit", "1000", "--created",
           f"{start.date().isoformat()}..{end.date().isoformat()}", "--json", "createdAt,conclusion")
    )
    runs = [r for r in runs if start <= utc(r["createdAt"]) < end]
    builds = 0
    for p in prs:
        sha = (p.get("mergeCommit") or {}).get("oid")
        if not sha:
            continue
        st = json.loads(gh("api", f"repos/{{owner}}/{{repo}}/commits/{sha}/status"))
        if any(x["context"] == "Vercel" and x["state"] == "success" for x in st.get("statuses", [])):
            builds += 1
    red = sum(1 for r in runs if r["conclusion"] == "failure")
    print(f"PRs merged {len(prs)} · CI runs {len(runs)} ({red} red) · production builds {builds}")

    refused = 0
    for m in re.finditer(r"\*\*Refused (\d{1,2}) (\w{3})", open(BACKLOG, encoding="utf-8").read()):
        if m.group(2) in MONTHS:
            mon = MONTHS.index(m.group(2)) + 1
            for y in {start.astimezone(ROME).year, end.astimezone(ROME).year}:
                try:
                    d = date(y, mon, int(m.group(1)))
                except ValueError:
                    continue
                if date.fromisoformat(a) <= d <= date.fromisoformat(b):
                    refused += 1
                    break
    print(f"rounds turned down {refused}")

    if prs:
        print("per PR (replies on its branch):")
        for p in sorted(prs, key=lambda p: p["mergedAt"]):
            v = [r for r in rows if r["branch"] == p["headRefName"]]
            t = sums(v)
            print(f"  #{p['number']} {p['headRefName']}: {len(v)} calls · output {M(t['out'])} · cache read {M(t['read'])}")
        rest = [r for r in rows if r["branch"] not in {p["headRefName"] for p in prs}]
        print(f"  elsewhere (main, unmerged branches): {len(rest)} calls · output {M(sums(rest)['out'])}")


if __name__ == "__main__":
    main()
