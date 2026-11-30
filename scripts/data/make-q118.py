"""Q-118 + W-35 (30 Nov): the data file for scripts/fill-foods.ts.
- W-29's six products: Clementine and Uova made, Carote, Macinato di suino, Formaggio
  Grattugiato Italiano and Noci completed; packs, barcodes and prices from his Lidl receipt of
  29 Nov 18:12 (doc 2789-0058) and his six photos (~/Syncthing/Hints/20261129_1907…1909.jpg).
- W-35: a cooked marca («Cotte», as he made for Carote: the same macros, the raw weight, the
  vitamins lowered by USDA retention factors, Release 6) for each verdura and frozen fruit he
  cooks; the micros a cibo lacks, from a USDA record named per value; five cibi archived.
Every number names its source. Values he has are never touched (fill-foods keeps them).
usage: python3 -I make-q118.py <export.json> <sr_dir> <retn06.txt> <out.json>
Sources: as make-foods-fill.py (USDA SR Legacy 2018-04; retn06.txt)."""
import csv, json, sys, collections
from decimal import Decimal as D

exp, SR, RETN, OUT = sys.argv[1:5]
RECEIPT = "Lidl receipt 29-11-2026 18:12, doc 2789-0058"
DAY = "2026-11-29"

d = json.load(open(exp))["tables"]
items = {i["id"]: i for i in d["catalog_items"] if not i["deletedAt"] and not i["archivedAt"]}
vals = collections.defaultdict(dict)
srcs = collections.defaultdict(dict)
for v in d["catalog_values"]:
    if v["itemId"] in items and v["num"] is not None:
        vals[v["itemId"]][v["field"]] = D(v["num"])
        srcs[v["itemId"]][v["field"]] = (v["source"] or "typed")[:40]
cibi = {i["name"]: i["id"] for i in items.values() if i["catalog"] == "food"}

desc = {int(r["fdc_id"]): r["description"] for r in csv.DictReader(open(SR + "/food.csv"))}
nut = collections.defaultdict(dict)
for r in csv.DictReader(open(SR + "/food_nutrient.csv")):
    if r["amount"] != "":
        nut[int(r["fdc_id"])][int(r["nutrient_id"])] = D(r["amount"])

MICRO = {"vitA": [1106], "vitC": [1162], "vitD": [1114], "b12": [1178], "folate": [1190],
         "ca": [1087], "fe": [1089], "mg": [1090], "k": [1092], "se": [1103]}
FAT = {"fat_mufa": [1292], "fat_pufa6": [1316, 1269], "fat_sfa": [1258], "fat_trans": [1257]}
N3 = [[1404, 1270], [1278], [1272], [1280]]  # ALA (or 18:3), EPA, DHA, DPA
LABEL = {"kcal": [1008], "fat": [1004], "saturatedFat": [1258], "carbs": [1005],
         "sugars": [2000, 1063], "fibre": [1079], "protein": [1003]}


def first(fs, ids):
    """The mean over the records of the first nutrient id present; None if a record lacks it."""
    xs = []
    for f in fs:
        x = next((nut[f][i] for i in ids if i in nut[f]), None)
        if x is None:
            return None
        xs.append(x)
    return sum(xs, D(0)) / len(xs)


def q(x, places="0.01"):
    return format(x.quantize(D(places)).normalize(), "f") if x != 0 else "0"


def src(fs):
    s = " + ".join(f"USDA SR Legacy {x} «{desc[x]}»" for x in fs)
    return ("mean of " if len(fs) > 1 else "") + s


fill, foods, brands, prices, left = [], [], [], [], []


def micros(name, fs, only=None, fat=None, sat=None, dairy=False):
    """The micros (and fat kinds, scaled to `fat`; `sat` the label's saturates) a cibo lacks,
    from the records `fs`. `dairy`: vitamin A sits in the milk fat, so it is scaled to his fat."""
    mine = vals[cibi[name]] if name in cibi else {}
    for field, ids in MICRO.items():
        if only and field not in only or field in mine:
            continue
        x = first(fs, ids)
        if x is None:
            left.append(f"{name} · {field}: no value in {src(fs)}")
            continue
        if dairy and field == "vitA" and mine.get("fat") is not None:
            k = mine["fat"] / first(fs, [1004])
            fill.append({"cibo": name, "field": field, "num": q(x * k),
                         "source": src(fs) + f" · scaled to his fat ×{q(k, '0.001')} (in the milk fat)"})
            continue
        fill.append({"cibo": name, "field": field, "num": q(x), "source": src(fs)})
    if fat is None:
        return
    fat_sr = first(fs, [1004])
    if not fat_sr:
        return
    k = fat / fat_sr
    kinds = {f: first(fs, ids) for f, ids in FAT.items()}
    n3 = [first(fs, ids) for ids in N3]
    if any(x is not None for x in n3):
        kinds["fat_n3"] = sum((x for x in n3 if x is not None), D(0))
    for f, x in kinds.items():
        if f == "fat_sfa" and sat is not None:
            fill.append({"cibo": name, "field": f, "num": sat, "source": "label saturates"})
        elif x is not None and f not in mine:
            fill.append({"cibo": name, "field": f, "num": q(x * k),
                         "source": src(fs) + f" · scaled to the label's fat ×{q(k, '0.001')}"})


# --- W-29: the two new cibi --------------------------------------------------------------
CLEM = [168195]
clem = {f: q(x) for f, ids in LABEL.items() if (x := first(CLEM, ids)) is not None}
left += [f"Clementine · {f}: no value in {src(CLEM)}" for f in LABEL if f not in clem]
clem["salt"] = q(first(CLEM, [1093]) * D("2.5") / 1000)  # sodium mg → salt g
foods.append({"name": "Clementine", "unit": "g", "group": "fruit", "label": clem,
              "source": src(CLEM) + " (the net has no nutrition label)"})
micros("Clementine", CLEM, fat=first(CLEM, [1004]))
prices.append({"cibo": "Clementine", "marca": "Lidl", "size": 1000, "unit": "g", "cents": 139,
               "day": DAY, "source": RECEIPT + ": «CLEMENTINE RETE» 2,49 − «Offerta Lidl Plus» 1,10"})

EGG_LABEL = {"kcal": "128", "fat": "8.7", "saturatedFat": "4", "carbs": "0.5", "sugars": "0.5",
             "fibre": "0", "protein": "12", "salt": "0.34"}
foods.append({"name": "Uova", "unit": "g", "group": "eggs", "label": EGG_LABEL,
              "source": "label Naturelle «6 uova fresche grandi», per 100 g without shell "
                        "(≈ 2 eggs); carbs and sugars «<0,5 g» stored as 0,5; fibre not on it"})
micros("Uova", [171287], fat=D("8.7"), sat=EGG_LABEL["saturatedFat"])
prices.append({"cibo": "Uova", "marca": "Naturelle", "size": 300, "unit": "g", "cents": 199,
               "day": DAY, "barcode": "8002790066299",
               "source": RECEIPT + ": «6 UOVA LOMB. TERRA L» 1,99; 300 g = 6 eggs, the label's "
                                   "«100 g di uova senza guscio pari a circa 2 uova»"})

# --- W-29: the four that exist -------------------------------------------------------------
prices += [
    {"cibo": "Carote", "marca": "marca non indicata", "size": 1250, "unit": "g", "cents": 119,
     "day": DAY, "source": RECEIPT + ": «CAROTE XXL 1250G» 1,19"},
    {"cibo": "Macinato di suino", "marca": "Lidl", "size": 800, "unit": "g", "cents": 699,
     "day": DAY, "barcode": "4056489924715",
     "source": RECEIPT + ": «MACINATO BOVINO/SUIN» Cad 6,99 Pz. 2; label «0,800 kg»"},
    {"cibo": "Formaggio Grattugiato Italiano", "marca": "Antichi Maestri", "size": 100,
     "unit": "g", "cents": 129, "day": DAY,
     "source": RECEIPT + ": «MIX FORM.DURI100%ITA» 1,29 (barcode 20823924 = his 100 g pack)"},
    {"cibo": "Noci", "marca": "Alesto", "size": 200, "unit": "g", "cents": 265, "day": DAY,
     "source": RECEIPT + ": «NOCI SGUSCIATE» 2,65; label «ca. 6,6 porzioni da 30 g»"},
    # the receipt's other lines that match his cibi (his «aggiusta… i prezzi»)
    {"cibo": "Patate", "marca": "Basic", "size": 4000, "unit": "g", "cents": 399, "day": DAY,
     "source": RECEIPT + ": «PATATE 4KG» 3,99"},
    {"cibo": "Savoiardi", "marca": "Sondey", "size": 500, "unit": "g", "cents": 125, "day": DAY,
     "source": RECEIPT + ": «SAVOIARDI» Cad 1,25 Pz. 2"},
    {"cibo": "Latte scremato proteico senza lattosio", "marca": "Lidl", "size": 1000,
     "unit": "ml", "cents": 159, "day": DAY,
     "source": RECEIPT + ": «HIGH PR.LATT.SEN.LAT» Cad 1,59 Pz. 12"},
]
brands.append({"cibo": "Noci", "name": "Alesto",
               "label": {"kcal": "712", "fat": "69.1", "saturatedFat": "6.8", "carbs": "3.7",
                         "sugars": "3", "fibre": "6.8", "protein": "15.9", "salt": "0.02"},
               "estimates": {"fat_n3": {"num": "9.9", "source": "label Alesto: «Acidi grassi "
                             "Omega-3 (acido alfa-linolenico): 9,9 g/100 g»"}}})

# --- W-35: the micros a cibo lacks ------------------------------------------------------------
MAP = {  # cibo -> generic records, checked one by one
    "Gran Brodo Manzo Star": [172923], "Savoiardi": [172821],
    "Coca-Cola Zero": [174851], "Acqua": [173647],
    "Crema di nocciole e cacao": [168000], "Crema proteica di arachidi al caramello": [172470],
    "Crusca in bastoncini": [169722], "Frutti di bosco surgelati": [168209, 173950, 171710, 168173],
    "Gnocchi di patate": [170440], "Lievito alimentare in scaglie": [175043],
    "Mazzancolle (code)": [175179], "Pan bauletto di grano duro": [174913],
    "Pane grattugiato": [174928], "Peperoncino secco": [170932], "Pistacchi sgusciati": [170184],
    "Salsa di pomodoro datterino": [170054], "Semi di chia": [170554],
    "Skyr da bere, naturale": [170894], "Stracchino proteico": [173417],
    "Sottilette proteiche (formaggio fuso a fette)": [171290],
    "Macinato di suino": [167902, 174036], "farro alla mediterranea": [169746],
}
# US flour is fortified, Italian is not (Q-54 (a)): from a baked good's record, only selenium
ONLY = {"Savoiardi": {"se", "mg", "k", "vitC", "b12"}, "Pan bauletto di grano duro": {"vitA"},
        "Pane grattugiato": {"vitA"}}
DAIRY = {"Skyr da bere, naturale", "Stracchino proteico",
         "Sottilette proteiche (formaggio fuso a fette)"}
for name, fs in MAP.items():
    if name in cibi:
        micros(name, fs, only=ONLY.get(name), dairy=name in DAIRY)
for name in ["Creatina", "Inulina in polvere", "Psillio (bucce)"]:
    if name in cibi and "vitA" not in vals[cibi[name]]:
        fill.append({"cibo": name, "field": "vitA", "num": "0",
                     "source": "a pure compound or fibre: no vitamin A (none on its label)"})

# --- W-35: the cooked marche ------------------------------------------------------------------
ret = collections.defaultdict(dict)
for line in open(RETN, encoding="latin-1"):
    p = [x.strip("~") for x in line.strip().split("^")]
    if len(p) > 5 and p[5]:
        ret[p[0]][p[3]] = (p[2], D(p[5]))
NBR = {"vitA": ["320", "392"], "vitC": ["401"], "vitD": ["328", "324"], "b12": ["418"],
       "folate": ["435", "417"], "ca": ["301"], "fe": ["303"], "mg": ["304"], "k": ["306"],
       "se": ["317"]}
COOKED = [("Zucchine fresche", "Cotte", "3785"), ("Cuori di carciofo surgelati", "Cotti", "3789"),
          ("Cipolla", "Cotta", "3460"), ("Patate", "Cotte", "3308"),
          ("Mirtilli surgelati", "Cotti", "0155"), ("Frutti di bosco surgelati", "Cotti", "0155")]
for cibo, marca, code in COOKED:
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
        label = (r or next(iter(ret[code].values())))[0]
        est[field] = {"num": q(D(b["num"]) * pct / 100),
                      "source": f"{b['source']} × USDA retention factors R6 {code} «{label}» {pct}%"}
    brands.append({"cibo": cibo, "name": marca, "estimates": est})

ARCHIVE = ["Crostatine cacaomb · Mulino Bianco", "Muffins", "Waffle con cioccolato al latte",
           "Panettone with cream and chocolate", "Torta sbrisolona"]
archive = [{"cibo": n, "why": "his 30 Nov: «puoi anche archiviare… ma non le ho più mangiate»"}
           for n in ARCHIVE]

json.dump({"foods": foods, "fill": fill, "brands": brands, "prices": prices, "archive": archive},
          open(OUT, "w"), ensure_ascii=False, indent=1)
print(len(foods), "new cibi;", len(fill), "values for", len({x["cibo"] for x in fill}), "cibi;",
      len(brands), "marche;", len(prices), "prices;", len(archive), "archived")
print("left (no value in the record):")
for x in left:
    print("  ", x)
for b in brands:
    print(b["cibo"], "›", b["name"], {k: v["num"] for k, v in b["estimates"].items()})
