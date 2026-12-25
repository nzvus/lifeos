"""Every stato's cooking factors, from every source read (Q-449 (a), Q-448 (a), Q-450 (a); W-240).

  python3 scripts/states-factors.py              prints states-factors.generated.ts (then prettier)
  python3 scripts/states-factors.py --read DIR   reads the sources again into data/states-factors.json

Sources, each one vote per (stato, gruppo, micro):
  USDA  Table of Nutrient Retention Factors, release 6 (2007), public domain: the rows used, whole
  BOG   Bognár 2002, BFE-R-02-03, part II tables: per stato and gruppo only the median, the lowest
        and the highest, never its tables (it prints no licence, and this repo is public)
  LEE   Lee et al. 2018, Food Sci Biotechnol 27:333, table 2: vitamin C, true retention, fresh
  BUR   Bureau et al. 2015, LWT 64:735, table 2: vitamin C and folates, dry weight, frozen
DIR holds `retn06.txt` and `bognar.txt` (pdftotext -layout of the PDF).
The value = the median of the sources' medians; the band = the lowest and highest row or food of
any source; n = how many rows and foods. Values over 100 (true retention) count as 100.
"""
import collections, json, os, re, statistics, sys

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "states-factors.json")
MICROS = ["vitA", "vitC", "folate", "b12", "ca", "fe", "mg", "k", "na"]
med = statistics.median
cap = lambda v: min(100.0, v)

# ---------------------------------------------------------------- the pairs (stato, gruppo) the app offers
OFFER = {
    "lessato": ["veg", "tubers", "legumes", "meat", "fish", "eggs", "fruit", "grains"],
    "inUmido": ["veg", "tubers", "legumes", "meat", "fish", "fruit", "grains"],
    # task 5b: the pairs Bognár has and the app did not offer — eggs boiled (tab. 2), tubers and
    # meat steamed (tab. 31; 4–16)
    "alVapore": ["veg", "tubers", "meat", "fish"],
    "alForno": ["veg", "tubers", "meat", "fish", "eggs", "fruit", "grains"],
    "inPadella": ["veg", "meat", "fruit"],
    "fritto": ["veg", "tubers", "meat", "fish", "eggs"],
    "allaGriglia": ["tubers", "meat", "fish", "fruit"],
    "scaldato": ["veg", "tubers", "legumes", "meat", "fish", "eggs", "fruit", "grains"],
}
# Bognár's «bake» for flour is bread from dough, not a cooked grain baked: left out
NO_BOG = {("alForno", "grains_whole"), ("alForno", "grains_refined")}

for stato in OFFER:
    OFFER[stato] = [x for g in OFFER[stato] for x in (["grains_whole", "grains_refined"] if g == "grains" else [g])]

# ---------------------------------------------------------------- USDA R6: a row -> (gruppo, stato)
NUT = {"392": "vitA", "401": "vitC", "417": "folate", "418": "b12", "301": "ca",
       "303": "fe", "304": "mg", "306": "k", "307": "na"}
GROUP = [
    ("11", r"^POTATOES|^SWEETPOT", "tubers"), ("11", r"^VEG|^TOMATOES", "veg"),
    ("16", r"", "legumes"), ("05", r"", "meat"), ("10", r"", "meat"), ("13", r"", "meat"),
    ("17", r"", "meat"), ("15", r"", "fish"), ("01", r"^EGGS", "eggs"),
    ("20", r"^PASTA|^RICE|^FLOUR/MEAL,BOILED", "grains"), ("09", r"FRESH|CITRUS|FROZEN", "fruit"),
]
METHOD = [  # first match wins (the first round's list)
    ("scaldato", r"REHEAT"), ("alVapore", r"STEAM"),
    ("lessato", r"BOIL|BLD|SIMM|SIMR|CKD 1|CKD 2|CKD 4|STEWED|COOKED,DRAIN|DRAIN|BRAIS|COOKED,WATER"),
    ("fritto", r"FRIED|FRY|FRENCH|HASH"), ("inPadella", r"SAUT|STIR"),
    ("allaGriglia", r"BROIL|BRLD"), ("alForno", r"BAKED|BKD|ROAST"),
]
# the liquid is eaten: drippings, the water used, nothing drained, a fruit stewed, a meal boiled, a pilaf
LIQUID = r"W/DRIP|WATER USED|NOT DRAINED|^FRUITS.*STEWED|^FLOUR/MEAL,BOILED|SAUTEED\+SIMMERED"
# two things done in turn (boiled then browned or baked, kept): not one cottura's row
TWO = r"BOILED,BROWNED|STORED|DRAINED,BAKED"


def usda_bin(grp, desc):
    g = next((k for c, rx, k in GROUP if c == grp and re.search(rx, desc)), None)
    if not g:
        return None
    if re.search(TWO, desc) or ("COATING" in desc and "WO/" not in desc):
        return None
    if g == "grains" and desc.startswith("FLOUR/MEAL"):
        return (g, "inUmido")
    m = next((k for k, rx in METHOD if re.search(rx, desc)), None)
    if not m:
        return None
    if re.search(LIQUID, desc):
        # only what is cooked in a liquid; a roast with its drippings stays out, as in round 1
        return (g, "inUmido") if m == "lessato" else None
    if "BRAIS" in desc:  # braised without its drippings: no stato of its own
        return None
    return (g, m)


# Q-450 (a)'s two rows, wanted whether or not a stato takes them
WARMED, BOILED = "POTATOES,BOILED,STORED,BROWNED", "POTATOES,BOILED(PARED)DRAIN"


def read(folder):
    """The sources' texts -> what the factors are made of (data/states-factors.json)."""
    usda = collections.defaultdict(dict)  # "group|desc" -> micro -> v
    for line in open(os.path.join(folder, "retn06.txt"), encoding="latin-1"):
        f = [x.strip("~") for x in line.rstrip("\r\n").split("^")]
        grp, desc, nut, val = f[1], f[2], f[3], f[5]
        if nut in NUT and val != "" and (usda_bin(grp, desc) or desc in (WARMED, BOILED)):
            usda[f"{grp}|{desc}"][NUT[nut]] = float(val)

    ROWS = {"Sodium": "na", "Potassium": "k", "Calcium": "ca", "Magnesium": "mg", "Iron": "fe",
            "Vitamin B12": "b12", "Folate": "folate", "Vitamin C": "vitC"}
    A11 = ["boil A", "boil B", "steam A", "steam B", "stew A", "stew B", "pan A", "pan B", "oven A", "oven B", "deep A"]
    V9 = ["boil A", "boil B", "steam A", "steam B", "stew B", "pan A", "pan B", "bake B", "deep A"]
    # table -> (gruppo, its columns in the PDF's order, vitamin A's row: plants carotenoids, animals retinol)
    TABLES = {
        2: ("eggs", ["boil A", "pan B", "pan B"], "Retinol"),
        3: ("meat", ["stew A", "stew B", "pan A", "pan B", "oven A", "oven B", "deep A"], "Retinol"),
        4: ("meat", A11, "Retinol"), 6: ("meat", A11, "Retinol"), 8: ("meat", A11, "Retinol"),
        10: ("meat", A11, "Retinol"), 12: ("meat", A11, "Retinol"), 14: ("meat", A11, "Retinol"),
        16: ("meat", A11, "Retinol"),
        20: ("fish", A11, "Retinol"), 22: ("fish", A11, "Retinol"), 24: ("fish", A11, "Retinol"),
        26: ("veg", V9, "Carotenoide"), 28: ("veg", V9, "Carotenoide"),
        30: ("veg", ["boil A", "boil B", "steam A", "steam B", "stew B", "bake B"], "Carotenoide"),
        31: ("tubers", ["boil A", "boil A", "boil B", "steam A", "steam A", "stew B", "pan B", "bake B", "deep B"], "Carotenoide"),
        35: ("legumes", ["boil A", "boil B", "boil A", "boil B", "stew B"], "Carotenoide"),
        36: ("fruit", ["boil A", "boil B", "stew B", "jam B", "bake B"], "Carotenoide"),
        # whole | polished; table 38's pasta: only «boil A» (its «B» keeps 0.65 of the potassium: not a dish with its liquid)
        37: ("grains", ["boil A", "boil B", "stew B", "boil A", "boil B", "stew B"], "Carotenoide"),
        38: ("grains", ["boil A", "x", "boil A", "x", "x", "x", "x"], "Carotenoide"),
    }
    # Bognár splits whole grain from polished and white flour: the app's two gruppi
    GRAIN = {37: ["grains_whole"] * 3 + ["grains_refined"] * 3,
             38: ["grains_whole", "x", "grains_refined", "x", "x", "x", "x"]}
    NUM = re.compile(r"(?<![\w.,])(\d[.,]\d{1,2}|-)(?![\w.,])")  # table 28 prints one «0,70»
    text = open(os.path.join(folder, "bognar.txt"), encoding="utf-8").read().split("\n")
    starts = {int(m.group(1)): i for i, l in enumerate(text)
              if (m := re.match(r"\s*Table (\d+): Average retention factors", l)) and i > 1500}
    bog = collections.defaultdict(lambda: collections.defaultdict(dict))  # (g, col) -> "tab N[.k]" -> micro -> v
    for t, (g, cols, vita) in TABLES.items():
        i = starts[t]
        end = min([s for s in starts.values() if s > i] + [i + 62])
        seen = set()
        for l in text[i:end]:
            name = next((n for n in list(ROWS) + [vita] if re.match(r"\s*" + re.escape(n) + r"\s", l)), None)
            if not name:
                continue
            micro = "vitA" if name == vita else ROWS[name]
            vals = NUM.findall(l[len(name) + l.index(name):])
            assert len(vals) == len(cols), (t, name, vals, cols)
            assert micro not in seen, (t, name)
            seen.add(micro)
            for k, (c, v) in enumerate(zip(cols, vals)):
                if c == "x" or v == "-":
                    continue
                bog[(GRAIN.get(t, [g] * 9)[k] if t in GRAIN else g, c)][f"tab. {t} col. {k + 1}"][micro] = float(v.replace(",", ".")) * 100
        assert seen == set(MICROS), (t, sorted(set(MICROS) - seen))

    # a Bognár column -> the stato, by gruppo (the solid part where the table has it; the dish where it has only B)
    COL = {
        "lessato": lambda g: ["boil A"],
        "alVapore": lambda g: ["steam A"],
        "inUmido": lambda g: ["boil B", "stew B"],
        "alForno": lambda g: ["oven A"] if g in ("meat", "fish") else ["bake B"],
        "inPadella": lambda g: ["pan B"] if g == "tubers" else ["pan A"],
        "fritto": lambda g: ["pan B"] if g == "eggs" else ["deep B"] if g == "tubers" else ["deep A"],
    }
    bognar = {}
    for stato, groups in OFFER.items():
        for g in groups:
            if stato not in COL or (stato, g) in NO_BOG:
                continue
            rows = {(k, c): v for c in COL[stato](g) for k, v in bog.get((g, c), {}).items()}
            if not rows:
                continue
            by = {m: [cap(r[m]) for r in rows.values() if m in r] for m in MICROS}
            bognar[f"{stato} {g}"] = {
                "tables": sorted({int(k.split()[1]) for k, _ in rows}), "columns": len(rows),
                "kept": {m: [med(v), min(v), max(v)] for m, v in by.items() if v}}
    return {"usda": usda, "bognar": bognar}


if "--read" in sys.argv:
    got = read(sys.argv[sys.argv.index("--read") + 1])
    with open(DATA, "w", encoding="utf-8") as f:
        json.dump(got, f, ensure_ascii=False, indent=1)
    sys.exit()

data = json.load(open(DATA, encoding="utf-8"))
usda = collections.defaultdict(lambda: collections.defaultdict(dict))  # (g, stato) -> desc -> micro -> v
usda_all = collections.defaultdict(dict)
for key, kept in data["usda"].items():
    grp, desc = key.split("|", 1)
    usda_all[desc].update(kept)
    b = usda_bin(grp, desc)
    if b:
        usda[b][desc].update(kept)

# ---------------------------------------------------------------- the two studies read in full
# Lee 2018, table 2, vitamin C, true retention % (boiled, steamed); fresh. PMC6049644, read 11 Dec.
LEE = {  # food: (gruppo, boiled, steamed)
    "broccoli": ("veg", 52.85, 111.21), "chard": ("veg", 0.0, 0.0), "carrot": ("veg", 55.33, 70.51),
    "spinach": ("veg", 40.12, 44.75), "zucchini": ("veg", 63.71, 89.24),
    "potato": ("tubers", 49.79, 83.65), "sweet potato": ("tubers", 73.86, 59.44),
}
# Bureau 2015, table 2, mg/kg dry weight: (T0, boiled BW, steamed ST); blanched frozen.
BUR_C = {
    "green bean": (971, 725, 858), "pea": (1115, 389, 926), "brussels sprout": (7058, 5233, 5486),
    "leek": (643, 89, 357), "broccoli": (7863, 3543, 7283), "zucchini": (1912, 1075, 1863),
    "spinach": (2411, 385, 1662), "hashed spinach": (810, 0, 366), "yellow bean": (1174, 999, 1093),
    "cauliflower": (4982, 3854, 4666), "carrot": (204, 0, 183),
}
BUR_F = {"green bean": (1223, 997, 1091), "broccoli": (2540, 1272, 2768),
         "hashed spinach": (5076, 322, 3419), "cauliflower": (2512, 1326, 1677)}
studies = collections.defaultdict(lambda: collections.defaultdict(dict))  # (g, stato, micro) -> source -> food -> v
for food, (g, b, s) in LEE.items():
    studies[(g, "lessato", "vitC")]["Lee 2018"][food] = b
    studies[(g, "alVapore", "vitC")]["Lee 2018"][food] = s
for micro, tab in (("vitC", BUR_C), ("folate", BUR_F)):
    for food, (t0, bw, st) in tab.items():
        studies[("veg", "lessato", micro)]["Bureau 2015"][food] = 100 * bw / t0
        studies[("veg", "alVapore", micro)]["Bureau 2015"][food] = 100 * st / t0

half = lambda v: int(v + 0.5)  # halves up, not to the even
out = {}
for stato, groups in OFFER.items():
    for g in groups:
        u = usda.get(("grains" if g.startswith("grains") else g, stato), {})
        b = data["bognar"].get(f"{stato} {g}")
        kept, lo, hi = [], [], []
        for micro in MICROS:
            pools = {}
            uv = [r[micro] for r in u.values() if micro in r]
            bv = b["kept"].get(micro) if b else None
            if uv: pools["USDA R6"] = uv
            if bv: pools["Bognár 2002"] = bv
            for src, foods in studies.get((g, stato, micro), {}).items():
                pools[src] = list(foods.values())
            assert pools, (stato, g, micro)
            if micro == "b12" and g not in ("meat", "fish", "eggs"):
                pools = {"-": [100.0]}  # plants carry no B12: nothing to keep, no factor on the tile
            everything = [cap(v) for p in pools.values() for v in p]
            kept.append(half(med([med([cap(v) for v in p]) for p in pools.values()])))
            lo.append(half(min(everything))); hi.append(half(max(everything)))
        src = []
        if u: src.append(f"USDA R6 ({len(u)} {'riga' if len(u) == 1 else 'righe'})")
        if b: src.append("Bognár 2002, tab. " + ", ".join(map(str, b["tables"])))
        for s in ("Lee 2018", "Bureau 2015"):
            k = max((len(studies.get((g, stato, m), {}).get(s, {})) for m in MICROS), default=0)
            if k: src.append(f"{s} ({k} cibi)")
        nrows = len(u) + (b["columns"] if b else 0) + sum(len(f) for f in studies.get((g, stato, "vitC"), {}).values())
        out[(stato, g)] = dict(kept=kept, lo=lo, hi=hi, n=nrows, source=" · ".join(src))

# Q-450 (a): potatoes kept, then warmed — USDA's «boiled, stored, browned» over its «boiled (pared), drained»
st, bo = usda_all[WARMED], usda_all[BOILED]
old = out[("scaldato", "tubers")]
kw = [min(100, half(100 * st[m] / bo[m])) for m in MICROS]
out[("scaldato", "tubers")] = dict(
    kept=kw, lo=[min(a, b) for a, b in zip(kw, old["lo"])], hi=[max(a, b) for a, b in zip(kw, old["hi"])],
    n=old["n"] + 1, source="USDA R6: patate «boiled, stored, browned» su «boiled (pared), drained»; la banda arriva a «reheated»")

# ---------------------------------------------------------------- a cibo's own measured factor
# name stems (Italian, English), anchored at the name's start; fresh from Lee, frozen from Bureau
STEMS = {
    "broccoli": "broccol", "chard": "bietol|chard", "carrot": "carot|carrot", "spinach": "spinac|spinach",
    "hashed spinach": "spinaci? (tritat|a cubetti)|(hashed|chopped) spinach", "zucchini": "zucchin|courgette",
    "potato": "patat|potato", "sweet potato": "patat\\w* dolc|batata|sweet potato",
    "green bean": "fagiolin|green bean", "yellow bean": "fagiolini gialli|yellow (french )?bean",
    "pea": "pisell|peas?\\b", "brussels sprout": "cavol\\w+ di bruxelles|brussels",
    "leek": "porr|leek", "cauliflower": "cavolfior|cauliflower",
}
ORDER = ["sweet potato", "hashed spinach", "yellow bean"]  # the longer name first
foods = []
for frozen, label in ((False, "Lee 2018, verdura fresca, ritenzione vera"), (True, "Bureau 2015, verdura surgelata, sul peso secco")):
    names = sorted({f for (g, s, m), by in studies.items() for src, fs in by.items()
                    if src.startswith("Bureau") == frozen for f in fs},
                   key=lambda f: (f not in ORDER, f))
    for food in names:
        kept, group = {}, None
        for (g, s, m), by in studies.items():
            for src, fs in by.items():
                if src.startswith("Bureau") == frozen and food in fs:
                    group = g
                    if g in OFFER[s]: kept.setdefault(s, {})[m] = half(cap(fs[food]))
        foods.append(dict(food=food, stem=STEMS[food], frozen=frozen, group=group, kept=kept, source=label))

p = print
p("/**\n * core/food/states-factors.generated.ts — every stato's factors, by gruppo, from every source read\n"
  " * (Q-449 (a), Q-448 (a), Q-450 (a); change 2026-12-11-stati-2 «The study»). Generated by\n"
  " * `scripts/states-factors.py`: rerun, never edit. Pure.\n */")
p("/** % kept of each retained micro, in `RETAINED`'s order. */\ntype Row = readonly number[];")
p("/** A gruppo's factors for a stato: the median of the sources' medians, the lowest and highest row or food, how many, the sources. */")
p("export type Factors = { kept: Row; lo: Row; hi: Row; n: number; source: string };")
p("export const FACTORS: Readonly<Record<string, Readonly<Record<string, Factors>>>> = {")
for stato in OFFER:
    p(f"  {stato}: {{")
    for g in OFFER[stato]:
        o = out[(stato, g)]
        for gg in [g]:
            p(f"    {gg}: {{ kept: {o['kept']}, lo: {o['lo']}, hi: {o['hi']}, n: {o['n']}, source: {json.dumps(o['source'], ensure_ascii=False)} }},")
    p("  },")
p("};")
p("/** A food a study measured itself: its name's stem (start of the name, accents folded), fresh or frozen, its gruppo, % kept by stato and micro. */")
p("export type Measured = { stem: string; frozen: boolean; group: string; kept: Readonly<Record<string, Readonly<Record<string, number>>>>; source: string };")
p("export const MEASURED: readonly Measured[] = [")
for f in foods:
    p(f"  {{ stem: {json.dumps(f['stem'])}, frozen: {'true' if f['frozen'] else 'false'}, group: {json.dumps(f['group'])}, kept: {json.dumps(f['kept'])}, source: {json.dumps(f['source'], ensure_ascii=False)} }},")
p("];")
