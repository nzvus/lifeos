"""The replay's chosen sample (15 Dec, his «yc»: an hour a slice was too much). From a full run, the
fewest pages, in the full run's order, that still hold every (kind of page, feature) pair once: a kind of page is its path with
days and ids taken out (`/oggi/DAY`, `/voce/ID`); a feature is a class or a short `data-*` value
found in its HTML (a kind of voce, a piece, a state). Greedy set cover, the largest gain first, ties
by path. A slice replays only these (`replay.mjs --only`); the full run stays the step's last check.

    python3 -I scripts/replay/sample.py <full run dir> > <sample.json>
"""
import json, re, sys
from pathlib import Path

run = Path(sys.argv[1])
index = json.loads((run / "index.json").read_text())


def name(url: str) -> str:
    # replay.mjs's own file name for a url (its sha's first 6 come from index order, so read the dir)
    return re.sub(r"[^A-Za-z0-9._-]+", "_", url)[:150]


def shape(url: str) -> str:
    u = url.split("?")[0]
    u = re.sub(r"\d{4}-\d{2}-\d{2}", "DAY", u)
    return re.sub(r"[0-9a-f]{8}-[0-9a-f-]{27,}", "ID", u)


files = {}
for f in (run / "pages").glob("*.html"):
    files.setdefault(f.name.rsplit("-", 1)[0], []).append(f)
CLASS = re.compile(r'class="([^"]*)"')
DATA = re.compile(r'(data-[a-z-]+)="([^"]{0,30})"')
SKIP = re.compile(r"^[\d.,:%\s-]*$|[0-9a-f]{8}-")
pages = {}
for url in index:
    if url == "/profilo/esporta":
        continue
    fs = files.get(name(url), [])
    if len(fs) != 1:
        continue
    html = fs[0].read_text()
    feats = {c for m in CLASS.finditer(html) for c in m.group(1).split()}
    feats |= {f"{k}={v}" for k, v in DATA.findall(html) if not SKIP.search(v)}
    q = url.split("?", 1)[1] if "?" in url else ""
    feats |= {"q:" + p.split("=")[0] for p in q.split("&") if p}
    s = shape(url)
    pages[url] = {(s, f) for f in feats} | {(s, "")}

need = set().union(*pages.values())
pick = []
while need:
    url = max(sorted(pages), key=lambda u: len(pages[u] & need))
    pick.append(url)
    need -= pages[url]
print(f"{len(pick)} of {len(pages)} pages hold all {len(set().union(*pages.values()))} pairs",
      file=sys.stderr)
# in the full run's order: a page may read what an earlier one left (/oggi/elenco opens the area
# last visited), so the sample visits them as the full run did
order = {u: i for i, u in enumerate(index)}
print(json.dumps(sorted(pick, key=order.__getitem__), indent=1))
