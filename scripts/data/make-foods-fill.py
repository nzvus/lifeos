"""R-312: the data file for scripts/fill-foods.ts, from his export, USDA SR Legacy (2018-04)
and USDA Table of Nutrient Retention Factors, Release 6 (2007). Every number names its record.
usage: python3 -I make-foods-fill.py <export.json> <sr_dir> <retn06.txt> <out.json> [mode]
mode: none (R-312) · near (Q-54) · micros, near-micros (12 Dec, Q-486 (a), Q-487 (a): the micros
only, no fat kinds, no marche; «micros» also replaces each old unnamed estimate by its record)
Sources (public, US government): SR Legacy CSV
https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip ;
retention factors https://www.ars.usda.gov/ARSUserFiles/80400525/Data/retn/retn06.txt"""
import csv, json, sys, collections
from decimal import Decimal as D

exp, SR, RETN, OUT = sys.argv[1:5]
# «near» (his Q-54 (a)): the cibi with no generic record, each from its nearest one(s) — a mean
# when two — every value an «estimate:» (shown «stima», VIS-23); no cooked marche
MODE = sys.argv[5] if len(sys.argv) > 5 else ""
NEAR_MODE = MODE in ("near", "near-micros")
MICROS_ONLY = MODE in ("micros", "near-micros")
# the v1 agent's estimates, no record named (W-151): replaced in «micros», never a typed value
OLD = "estimate: valori tipici di composizione"
FORTIFIED = {"vitA", "vitD", "folate", "ca", "fe"}
NEAR = {
    "Amido di riso": [169714], "Crostatine cacaomb · Mulino Bianco": [167521],
    "Macinato misto di suino e bovino": [167902, 174036],
    "Midly Spice Chicken Wings · Culinea": [173630], "Muffins": [172765],
    "Panettone with cream and chocolate": [172704], "Savoiardi": [172821],
    "Sformato di patate con funghi porcini · Deluxe": [170442],
    "Teriyaki omáčka se sezamem": [171167], "Torta sbrisolona": [174967],
    "Waffle con cioccolato al latte": [167524], "farro alla mediterranea": [169746],
    # 12 Dec: his protein milk and drinking skyr are concentrated or thinned dairy, no record of
    # their own; the plain one is their nearest (the milk: 639 g a day)
    "High Protein - Latte Scremato Uht 80 G D": [173432], "Skyr da bere, naturale": [170894],
}

# cibo (his name) -> SR Legacy fdc_id; generic matches only, checked one by one
MAP = {
    "Fiocchi di latte proteici": 173417, "Latte fresco intero": 172217,
    "Latte scremato proteico senza lattosio": 173432, "Mozzarella proteica": 170847,
    "Panna fresca": 170859, "Parmigiano Reggiano grattugiato": 171247, "Skyr bianco": 170894,
    "Yogurt greco 0%": 170894, "Tuorlo d'uovo": 172184, "Mazzancolle (code)": 175179,
    "Merluzzo, filetti surgelati": 171955, "Tonno al naturale, sgocciolato": 173709,
    "Lamponi surgelati": 168209, "Melone cantalupo": 169092, "Mirtilli surgelati": 173950,
    "Prugne Fresche": 169949, "Succo di limone": 167747, "Gallette di mais": 168857,
    "Pane rustico": 174913, "Filone rustico (Certossa)": 174913, "Fiocchi d'avena": 173904,
    "Oats instant": 173904, "Basilico fresco": 172232, "Cannella": 171320, "Cumino": 170923,
    "Curcuma": 172231, "Curry in polvere": 170924, "Erba cipollina": 169994,
    "Menta fresca": 173474, "Noce moscata": 171326, "Origano secco": 171328,
    "Paprika dolce": 171329, "Pepe nero macinato": 170931, "Prezzemolo fresco": 170416,
    "Rosmarino fresco": 173473, "Sale": 173468, "Salvia secca": 170935, "Ceci lessati": 173757,
    "Hummus": 174289, "Petto di pollo, crudo": 171077, "Burro d'arachidi in polvere": 174267,
    "Burro di arachidi 100%": 172470, "Cocco rapè": 170170, "Crema 100% nocciole": 170583,
    "Crema 100% pistacchi": 170184, "Granella di nocciole": 170581, "Latte di cocco": 170173,
    "Mandorle a lamelle": 170567, "Noci": 170187, "Semi di chia": 170554,
    "Semi di girasole": 170562, "Semi di lino": 169414, "Semi di zucca": 170556,
    "Tahina": 170189, "Olio extravergine d'oliva": 171413, "Aceto balsamico di Modena": 172241,
    "Aceto di vino": 172240, "Capperi sotto aceto": 172238, "Ketchup": 168556,
    "Maionese": 171009, "Olive nere": 169094, "Passata di pomodoro": 170460,
    "Pesto alla genovese": 171579, "Salsa barbecue": 174523, "Salsa di soia": 174277,
    "Senape": 172234, "Proteine del siero (whey)": 173177, "Cacao amaro in polvere": 169593,
    "Cioccolato fondente 50%": 170271, "Cioccolato fondente 70%": 170273,
    "Confettura extra di ciliegie": 169641, "Confettura extra di fragole": 169641,
    "Marmellata di arance": 168819, "Miele": 169640, "Sciroppo d'acero": 169661,
    "Patate della Sila IGP": 170026, "Aglio": 169230, "Broccoli surgelati": 169968,
    "Carote": 170393, "Cipolla": 170000, "Cipolla disidratata in fiocchi": 170002,
    "Cuori di carciofo surgelati": 168387, "Zucchine fresche": 169291,
    "Doppio concentrato": 170459, "Formaggio Grattugiato Italiano": 171247,
    "Macinato di suino": 167902, "mozzarella Brimi": 170845,
    # 12 Dec (Q-487): plain generic matches, each checked on his label's kcal and macros; the
    # record is the one an earlier fill already named on the cibo
    "Patate": 170026, "Pistacchi sgusciati": 170184, "Peperoncino secco": 170932,
    "Salsa di pomodoro datterino": 170054, "Cioccolato fondente": 170271, "Uova": 171287,
    "Clementine": 168195, "Gran Brodo Manzo Star": 172923,
    "Frutti di bosco surgelati": [168209, 173950, 171710, 168173],
}
# app field -> SR nutrient ids (first present wins)
MICRO = {"vitA": [1106], "vitC": [1162], "vitD": [1114], "b12": [1178], "folate": [1190],
         "ca": [1087], "fe": [1089], "mg": [1090], "k": [1092], "se": [1103],
         # Q-486 (a): α-tocopherol, phylloquinone, total choline, zinc
         "vitE": [1109], "vitK": [1185], "choline": [1180], "zn": [1095]}
FAT = {"fat_mufa": [1292], "fat_pufa6": [1316, 1269], "fat_sfa": [1258], "fat_trans": [1257]}
N3 = [[1404, 1270], [1278], [1272], [1280]]  # ALA (or 18:3), EPA, DHA, DPA

d = json.load(open(exp))["tables"]
items = {i["id"]: i for i in d["catalog_items"] if not i["deletedAt"] and not i["archivedAt"]}
vals = collections.defaultdict(dict)
srcs = collections.defaultdict(dict)
for v in d["catalog_values"]:
    if v["itemId"] in items and v["num"] is not None:
        vals[v["itemId"]][v["field"]] = D(v["num"])
        srcs[v["itemId"]][v["field"]] = v["source"] or ""
cibi = {i["name"]: i["id"] for i in items.values() if i["catalog"] == "food"}

desc = {}
for r in csv.DictReader(open(SR + "/food.csv")):
    desc[int(r["fdc_id"])] = r["description"]
if NEAR_MODE:
    MAP = NEAR
else:
    MAP = {k: v if isinstance(v, list) else [v] for k, v in MAP.items()}
need = {f for fs in MAP.values() for f in fs}
nut = collections.defaultdict(dict)
for r in csv.DictReader(open(SR + "/food_nutrient.csv")):
    f = int(r["fdc_id"])
    if f in need and r["amount"] != "":
        nut[f][int(r["nutrient_id"])] = D(r["amount"])

def first(fs, ids):
    """The value of the first nutrient id present, as the mean over the records; None if any lacks it."""
    xs = []
    for f in fs:
        x = next((nut[f][i] for i in ids if i in nut[f]), None)
        if x is None:
            return None
        xs.append(x)
    return sum(xs, D(0)) / len(xs)

def q(x, places="0.01"):
    return format(x.quantize(D(places)).normalize(), "f") if x != 0 else "0"

fill, correct, missing_map = [], [], []
for name, f in MAP.items():
    if name not in cibi:
        missing_map.append(name)
        continue
    src = " + ".join(f"USDA SR Legacy {x} «{desc[x]}»" for x in f)
    if not NEAR_MODE and len(f) > 1:
        src = "mean of " + src
    if NEAR_MODE:
        src = "estimate: nearest generic, " + ("mean of " if len(f) > 1 else "") + src
    mine = vals[cibi[name]]
    # US flour is fortified (folic acid added), Italian is not: from such a record, never the
    # nutrients fortification adds (his Q-54 (a), found by Claude on the waffles' 357 mg calcium)
    fortified = (NEAR_MODE or MICROS_ONLY) and any(nut[x].get(1186, D(0)) > 5 for x in f)
    # «near»: its label's missing fibre too (his «completando tutti i campi»)
    extra = {"fibre": [1079]} if NEAR_MODE and "fibre" not in mine else {}
    for field, ids in {**MICRO, **extra}.items():
        if fortified and field in FORTIFIED:
            continue
        x = first(f, ids)
        if x is None:
            continue
        was = srcs[cibi[name]].get(field, "")
        if MODE == "micros" and field in mine and was.startswith(OLD):
            # selenium follows the soil: US grain carries several times Europe's (oats 28,9 µg
            # against his 9), so a US record never replaces his estimate of it
            if field != "se" and D(q(x)) != mine[field]:
                correct.append({"cibo": name, "field": field, "num": q(x), "was": was,
                                "source": src, "before": format(mine[field].normalize(), "f")})
        elif not (MICROS_ONLY and field in mine):
            fill.append({"cibo": name, "field": field, "num": q(x), "source": src})
    if MICROS_ONLY:
        continue
    # fat kinds: shares of his label fat (the kinds are shares within the macro)
    fat_sr = first(f, [1004])
    his_fat = mine.get("fat")
    if fat_sr and fat_sr > 0 and his_fat is not None and his_fat > 0:
        k = his_fat / fat_sr
        kinds = {fld: first(f, ids) for fld, ids in FAT.items()}
        n3 = [first(f, ids) for ids in N3]
        if any(x is not None for x in n3):
            kinds["fat_n3"] = sum((x for x in n3 if x is not None), D(0))
        for fld, x in kinds.items():
            if x is None:
                continue
            # his own label saturates win over the scaled record
            val = mine["saturatedFat"] if fld == "fat_sfa" and "saturatedFat" in mine else x * k
            fill.append({"cibo": name, "field": fld, "num": q(val),
                         "source": src + (" · label saturates" if fld == "fat_sfa" and "saturatedFat" in mine else f" · scaled to his fat ×{q(k, '0.001')}")})

# Retention factors, Release 6: code -> SR nutrient number -> %
ret = collections.defaultdict(dict)
for line in open(RETN, encoding="latin-1"):
    p = [x.strip("~") for x in line.strip().split("^")]
    if len(p) > 5 and p[5]:
        ret[p[0]][p[3]] = (p[2], D(p[5]))
NBR = {"vitA": ["320", "392"], "vitC": ["401"], "vitD": ["328", "324"], "b12": ["418"],
       "folate": ["435", "417"], "ca": ["301"], "fe": ["303"], "mg": ["304"], "k": ["306"],
       "se": ["317"]}
COOKED = [] if NEAR_MODE or MICROS_ONLY else [("Carote", "Cotte", "3455"), ("Broccoli surgelati", "Cotti", "3789"),
          ("Lamponi surgelati", "Cotti", "0155")]
brands = []
for cibo, marca, code in COOKED:
    # the cibo's value as it will stand: his where he has one, else the one filled now
    base = {x["field"]: x for x in fill if x["cibo"] == cibo}
    for field, n in vals[cibi[cibo]].items():
        if field in NBR:
            base[field] = {"num": str(n), "source": f"its cibo's own value ({srcs[cibi[cibo]][field]})"}
    est = {}
    for field, nbrs in NBR.items():
        b = base.get(field)
        if b is None:
            continue
        r = next((ret[code][n] for n in nbrs if n in ret[code]), None)
        pct = r[1] if r else D(100)
        label = r[0] if r else ret[code][next(iter(ret[code]))][0]
        est[field] = {"num": q(D(b["num"]) * pct / 100),
                      "source": f"{b['source']} × USDA retention factors R6 {code} «{label}» {pct}%"}
    brands.append({"cibo": cibo, "name": marca, "estimates": est})

json.dump({"fill": fill, "brands": brands, **({"correct": correct} if correct else {})},
          open(OUT, "w"), ensure_ascii=False, indent=1)
print(len(correct), "old estimates replaced on", len({x["cibo"] for x in correct}), "cibi")
print(len(fill), "values for", len({x["cibo"] for x in fill}), "cibi;", len(brands), "marche")
print("not in his catalog:", missing_map)
unmatched = sorted(n for n in cibi if n not in MAP)
print("no USDA match (left as they are):", len(unmatched), unmatched)
for b in brands:
    print(b["cibo"], "›", b["name"], {k: v["num"] for k, v in b["estimates"].items()})
