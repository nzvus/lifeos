"""The one walk of BACKLOG for its refused items: the guard's `prompt` and the session's first note."""
import re


def refused(lines: list[str], today) -> dict[str, int]:
    """Each W item with today's fixed mark `**Refused D Mon**`, and how many marks it has, of any day."""
    mark = f"**Refused {today.day} {today.strftime('%b')}**"
    counts: dict[str, int] = {}
    hit: set[str] = set()
    item = None
    for line in lines:
        m = re.match(r"^- \*\*(W-\d+)\*\*", line)
        if m:
            item = m.group(1)
        elif not line.startswith(" "):
            item = None
        if item:
            counts[item] = counts.get(item, 0) + len(re.findall(r"\*\*Refused \d+ \w+\*\*", line))
            if mark in line:
                hit.add(item)
    return {i: counts[i] for i in sorted(hit)}
