#!/usr/bin/env python3
"""Stop hook: the last reply keeps features/reply.md's shape (P-115 step 3; P-082 had no script to hold it).

Judged only when the reply already holds one of reply.md's headings (I read it as, Questions, Done, Next,
New chat, Your next step): a short reply with none passes, and the hook never asks a reply to add one (P-115
pre-mortem, mode 1). A heading is a line that starts with the label in bold (`**Done**`, `**Next:**`) or as a
markdown heading (`## Done`); «New chat:» and «Your next step» count at a line's start, bold or not. Lines in
code fences are skipped. Faults:
- the headings out of reply.md's order;
- a «New chat» line with no «because».
Refused once, with the faults, so Claude fixes the reply in the same turn; the stop after a refusal
(`stop_hook_active`) always passes, and logs `mended` when the new reply has none of these faults, `ignored` when it
has (P-132: the right answer to this check is words, so a tool call after it says nothing). A question's pick is not
looked for by its words: of 115 questions not seen as a choice, 30 had no pick word (P-132). A lead's reply
(`FLEET_LEAD`, set by `crew start`) is not judged: features/lead.md gives its report another shape.

`--replay <transcript.jsonl>…` prints, for each turn's last reply, the faults it would be refused for.
Master copy: fleet features/hooks/reply-check.py.
"""
import json
import os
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
    for h, i in heads:
        if h == "New chat" and "because" not in lines[i].lower():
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
    if os.environ.get("FLEET_LEAD"):
        return 0
    ran("reply-check")
    reply = data.get("last_assistant_message")
    if data.get("stop_hook_active"):  # refused once already: never twice for the same reply
        if reply:  # not from the transcript: it lags, and the refused reply would be read as the new one
            followed("reply-check", "shape", data, "ignored" if faults(reply) else "mended")
        return 0
    record("reply-check", data)  # the live input, once (P-102)
    if reply is None:  # the transcript lags one reply (handoff-stop, 17 Dec): a fallback only
        reply = next((b.get("text", "") for d in reversed(records(data.get("transcript_path") or ""))
                      if d.get("type") == "assistant" and not d.get("isSidechain")
                      for b in reversed(blocks(d)) if b.get("type") == "text"), "")
    found = faults(reply)
    if not found:
        return 0
    why = ("This reply's shape breaks features/reply.md: " + "; ".join(found) + ". Fix the reply now and send it "
           "again: the headings in reply.md's order, «New chat: yes/no, because …». Do not add a heading the reply did not need.")
    tag = alarm("reply-check", "shape", why)
    print(json.dumps({"decision": "block", "reason": why + (f" [alarm {tag}]" if tag else "")}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
