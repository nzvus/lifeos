#!/usr/bin/env python3
"""Stop hook: the last reply keeps features/reply.md's shape (P-115 step 3; P-082 had no script to hold it).

Judged only when the reply already holds one of reply.md's headings (I read it as, Questions, Done, Next,
New chat, Your next step): a short reply with none passes, and the hook never asks a reply to add one (P-115
pre-mortem, mode 1). A heading is a line that starts with the label in bold (`**Done**`, `**Next:**`) or as a
markdown heading (`## Done`); «New chat:» and «Your next step» count at a line's start, bold or not. Lines in
code fences are skipped. Faults:
- the headings out of reply.md's order;
- a question that offers a choice («(a) … (b)», «yes or no») with no pick marked «recommended» or «my pick»,
  unless it asks a fact («which …», «what …» before the options) (each item numbered 1, 2, 3 … under Questions; with no numbers, the block as one);
- a «New chat» line with no «because».
Refused once, with the faults, so Claude fixes the reply in the same turn; the stop after a refusal
(`stop_hook_active`) always passes.

`--replay <transcript.jsonl>…` prints, for each turn's last reply, the faults it would be refused for.
Master copy: fleet features/hooks/reply-check.py.
"""
import json
import re
import sys
from pathlib import Path

# each run, refusal and what followed it is logged (features/hooks/checklog.py, P-094); `conform` fails a copy
# of this hook with no checklog.py beside it, and a missing one is a hook error Claude Code shows, not a quiet no-op
from checklog import alarm, blocks, followed, ran, record, records

# reply.md «The order», in its order
ORDER = ["I read it as", "Questions", "Done", "Next", "New chat", "Your next step"]
BOLD = re.compile(r"^\s*(?:>\s*)?(?:#+\s*\**|\*\*)\s*(I read it as|Questions?|Done|Next|New chat|Your next step)\b", re.I)
PLAIN = re.compile(r"^\s*(?:>\s*)?(New chat|Your next step)\s*[:(]", re.I)
ITEM = re.compile(r"^\s{0,3}(?:\*\*)?\(?(\d+)[.)]")
# a question that offers a choice: options (a) and (b), or yes or no. A question that asks for a fact (which bud,
# what did you mean) has no pick to mark. shortcut: options written another way («A or B») are not seen; widen
# CHOICE if the replay finds such questions with no pick.
CHOICE = re.compile(r"\(?\ba\)[\s\S]*\(?\bb\)|\byes or no\b|\byes/no\b", re.I)
# «Which notice comes late? (a) … (b) …»: the user is asked a fact, the options only help; no pick to mark (the
# replay of 21 Dec: 3 of 7 such blocks)
FACT = re.compile(r"\b(which|what)\b", re.I)
PICK = re.compile(r"recommended|\bmy pick\b", re.I)


def label(line: str) -> str | None:
    m = BOLD.match(line) or PLAIN.match(line)
    if not m:
        return None
    word = m.group(1).lower()
    return next(h for h in ORDER if h.lower() == word or (h == "Questions" and word == "question"))


def headings(text: str) -> list[tuple[str, int]]:
    """(heading, line index) for each heading line outside code fences."""
    out, fence = [], False
    for i, line in enumerate(text.splitlines()):
        if line.lstrip().startswith("```"):
            fence = not fence
        elif not fence and (h := label(line)):
            out.append((h, i))
    return out


def faults(text: str) -> list[str]:
    heads = headings(text)
    if not heads:
        return []
    lines = text.splitlines()
    out = []
    rank = [ORDER.index(h) for h, _ in heads]
    for a, b in zip(heads, heads[1:]):
        if ORDER.index(b[0]) < ORDER.index(a[0]):
            out.append(f"«{b[0]}» comes after «{a[0]}»; reply.md's order is {', '.join(ORDER[min(rank):])}")
            break
    for n, (h, i) in enumerate(heads):
        end = heads[n + 1][1] if n + 1 < len(heads) else len(lines)
        if h == "Questions":
            body = lines[i:end]
            starts, want = [], 1
            for k, l in enumerate(body):  # 1., 2., 3. …: a list that starts again at 1 (steps) is inside a question
                if k and (m := ITEM.match(l)) and int(m.group(1)) == want:
                    starts.append(k)
                    want += 1
            parts = [body[a:b] for a, b in zip(starts, starts[1:] + [len(body)])] if starts else [body]
            for p in parts:
                t = "\n".join(p)
                c = CHOICE.search(t)
                if c and not FACT.search(t[:c.start()]) and not PICK.search(t):
                    first = p[0].strip()[:60] if starts else "the Questions block"
                    out.append(f"no pick marked recommended in «{first}»")
        elif h == "New chat":
            if "because" not in lines[i].lower():
                out.append(f"«{lines[i].strip()[:60]}» has no «because …»")
    return out


def turn_replies(path: Path):
    """The last reply text of each turn (a typed user message starts a turn)."""
    last = None
    for d in records(path):
        if d.get("isSidechain"):
            continue
        if d.get("type") == "user" and not any(b.get("type") == "tool_result" for b in blocks(d)):
            if last:
                yield last
            last = None
        elif d.get("type") == "assistant":
            for b in blocks(d):
                if b.get("type") == "text" and b.get("text", "").strip():
                    last = b["text"]
    if last:
        yield last


def main() -> int:
    if sys.argv[1:2] == ["--replay"]:
        for p in sys.argv[2:]:
            for text in turn_replies(Path(p)):
                if f := faults(text):
                    print(f"{Path(p).stem[:8]} refused: {'; '.join(f)}")
        return 0
    data = json.load(sys.stdin)
    ran("reply-check")
    if data.get("stop_hook_active"):  # refused once already: never twice for the same reply
        followed("reply-check", "shape", data)
        return 0
    record("reply-check", data)  # the live input, once (P-102)
    reply = data.get("last_assistant_message")
    if reply is None:  # the transcript lags one reply (handoff-stop, 17 Dec): a fallback only
        reply = next((b.get("text", "") for d in reversed(records(data.get("transcript_path") or ""))
                      if d.get("type") == "assistant" and not d.get("isSidechain")
                      for b in reversed(blocks(d)) if b.get("type") == "text"), "")
    found = faults(reply)
    if not found:
        return 0
    why = ("This reply's shape breaks features/reply.md: " + "; ".join(found) + ". Fix the reply now and send it "
           "again: the headings in reply.md's order, each question with its pick marked recommended, «New chat: "
           "yes/no, because …». Do not add a heading the reply did not need.")
    tag = alarm("reply-check", "shape", why)
    print(json.dumps({"decision": "block", "reason": why + (f" [alarm {tag}]" if tag else "")}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
