"""The comments' hand pass (change 2026-12-13-names-folders, task 3): screen labels written bare in a
comment («nella fascia», «Aggiungi») put in «», like every other screen word, before comments.ts
swaps the words around them. Each text must occur exactly once. python3 scripts/rename/wraps.py"""
import json
R = json.load(open("scripts/rename/wraps.json"))
for p, a, b in R:
    s = open(p).read()
    assert s.count(a) == 1, (p, a, s.count(a))
for p, a, b in R:
    s = open(p).read(); open(p, "w").write(s.replace(a, b))
print(len(R), "wraps")
