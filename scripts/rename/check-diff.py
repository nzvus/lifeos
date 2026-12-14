"""Proves a rename diff holds renames only (change 2026-12-13-names-folders, task 3): every file the
working tree changed against HEAD is cut into tokens on both sides; each changed token must be a
name whose English (scripts/rename/words.json, the renamer's own rule) is the new one. Allowed
besides: `{ x }` -> `{ x: english }` (a key kept) and `a as a` -> `a`. Anything else is printed.
  python3 scripts/rename/check-diff.py [--files a b ...]"""
import difflib, json, re, subprocess, sys
_M = json.load(open("scripts/rename/words.json"))
W = _M["words"]
ALT = _M.get("alt", {})
def english(name):
    # a second word (`alt`) wherever its name is: the renamer chose it by scope, the check
    # accepts it as that name's English
    return ALT.get(CUR + "|" + name) or ALT.get(name) or english1(name)
CUR = ""
def english1(name):
    def piece(m):
        p = m.group(0); to = W.get(p.lower())
        if not to: return p
        if len(p) > 1 and p == p.upper(): return re.sub(r"([a-z])([A-Z])", r"\1_\2", to).upper()
        if p[0].isupper(): return to[0].upper() + to[1:]
        return to
    return re.sub(r"[A-Z]{2,}(?![a-z])|[A-Z]?[a-zà-ÿ]+", piece, name)
TOK = re.compile(r"[A-Za-z_$][\w$]*|\s+|.", re.S)
# `--range A B`: a commit range instead of HEAD against the working tree
RANGE = sys.argv[sys.argv.index("--range")+1:][:2] if "--range" in sys.argv else None
files = sys.argv[sys.argv.index("--files")+1:] if "--files" in sys.argv else \
    subprocess.run(["git","diff","--name-only",*(RANGE or [])],capture_output=True,text=True).stdout.split()
files = [f for f in files if re.search(r"\.(ts|tsx)$", f) and not f.startswith("scripts/rename/")]
bad = 0; renamed = 0
for f in files:
    CUR = f
    old = subprocess.run(["git","show",(RANGE[0] if RANGE else "HEAD")+":"+f],capture_output=True,text=True).stdout
    new = subprocess.run(["git","show",RANGE[1]+":"+f],capture_output=True,text=True).stdout if RANGE else open(f).read()
    # layout is not meaning: whitespace, and a trailing comma before a closing bracket (prettier
    # wraps a line a longer name made too long)
    lay = lambda t: re.sub(r",(\s*[)\]}>])", r"\1", t)
    a = [x for x in TOK.findall(lay(old)) if not x.isspace()]
    b = [x for x in TOK.findall(lay(new)) if not x.isspace()]
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == "equal": continue
        A, B = a[i1:i2], b[j1:j2]
        if op == "replace" and len(A) == len(B) and all(x == y or y in (english(x), english1(x)) for x, y in zip(A, B)):
            renamed += sum(x != y for x, y in zip(A, B)); continue
        sa, sb = " ".join(A), " ".join(B)
        # a kept key: `voce` -> `voce: entry`, or a dropped alias `x as x` -> `x`
        if op == "insert" and re.fullmatch(r":\s*[\w$]+", sb): continue
        if op in ("replace",) and re.fullmatch(r"[\w$]+", sa) and re.fullmatch(r"[\w$]+\s*:\s*[\w$]+", sb):
            k, v = re.split(r"\s*:\s*", sb)
            if k == sa and english(sa) == v: renamed += 1; continue
        if op == "delete" and re.fullmatch(r"\s+as\s+[\w$]+", sa): continue
        if op == "replace" and re.fullmatch(r"[\w$]+(\s+as\s+[\w$]+)?", sa) and re.fullmatch(r"[\w$]+", sb) and english(sa.split()[0]) == sb: renamed += 1; continue
        # an import renamed on one side only, its original still to come: `X` -> `X as english(X)`
        # or `english(X) as X` (a name and its English, joined by `as`)
        prev = next((t for t in reversed(a[:i1]) if not t.isspace()), "")
        nxt = next((t for t in b[j2:] if not t.isspace()), "")
        m = re.fullmatch(r"\s*as\s+([\w$]+)\s*", sb)
        if op == "insert" and m and english(prev) == m.group(1): renamed += 1; continue
        m = re.fullmatch(r"\s*([\w$]+)\s+as\s*", sb)
        if op == "insert" and m and english(nxt) == m.group(1): renamed += 1; continue
        # an alias dropped once both sides are English: `English as Italiano` -> `English`
        nb = next((t for t in b[j1:] if not t.isspace()), "")
        m = re.fullmatch(r"\s*([\w$]+)\s+as\s*|\s*as\s+([\w$]+)\s*", sa)
        if op == "delete" and m and english(m.group(1) or m.group(2)) in (prev, nb): renamed += 1; continue
        bad += 1
        print(f"{f}: {sa!r} -> {sb!r}")
print(f"{len(files)} files, {renamed} names renamed, {bad} other changes")
sys.exit(1 if bad else 0)
