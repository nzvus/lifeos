"""W-201: `food-sources.json`, the rows of the public tables that the fills cite, so CI can compute
each value again (`scripts/food-values.ts`). A fill that cites a new row: run this again, commit.
usage: python3 -I make-food-sources.py <sr_dir> <ciqual2020_eng.csv> <retn06.txt> <crea_dir> <off_dir> <FOOD_DES.txt>
Sources: USDA SR Legacy 2018-04 and Retention Factors R6 (public domain, links in
make-foods-fill.py), SR28's FOOD_DES for the refuse, the share not eaten, which
SR Legacy's files leave out (USDA ARS, `sr28asc.zip`, public domain); ANSES-CIQUAL 2020 (Open Licence, https://ciqual.anses.fr); CREA, Tabelle di
composizione degli alimenti (https://www.alimentinutrizione.it/tabelle-nutrizionali/<code>, one
saved page per code in <crea_dir>, `<code>.html`). Per 100 g, in the app's own units and fields.
Open Food Facts (ODbL, https://world.openfoodfacts.org/api/v2/product/<barcode>.json, one saved answer per
barcode in <off_dir>): only the numbers and the NOVA group of a barcode cited with its name.
Left out: CREA's vitamin A (retinol equivalents, a sixth of beta-carotene, not RAE)."""
import collections, csv, glob, html, json, os, re, sys

SR, CIQUAL, RETN, CREA, OFF, DES = sys.argv[1:7]
HERE = os.path.dirname(os.path.abspath(__file__))

SR_IDS = {
    "kcal": 1008, "water": 1051, "protein": 1003, "fat": 1004, "saturatedFat": 1258,
    "carbs": 1005, "sugars": 2000, "fibre": 1079, "vitA": 1106, "vitC": 1162, "vitD": 1114,
    "vitE": 1109, "vitK": 1185, "b12": 1178, "folate": 1190, "folateFood": 1187,
    "folicAcid": 1186, "choline": 1180, "ca": 1087, "fe": 1089, "mg": 1090, "k": 1092,
    "zn": 1095, "se": 1103, "na": 1093, "fat_sfa": 1258, "fat_mufa": 1292, "fat_trans": 1257,
}
CIQUAL_COLS = {
    "kcal": "Energy, Regulation EU No 1169/2011 (kcal", "water": "Water", "protein": "Protein (g",
    "fat": "Fat", "saturatedFat": "FA saturated", "carbs": "Carbohydrate", "sugars": "Sugars",
    "fibre": "Fibres", "vitC": "Vitamin C", "vitD": "Vitamin D", "vitE": "Vitamin E",
    "vitK": "Vitamin K1", "b12": "Vitamin B12", "folate": "Vitamin B9", "ca": "Calcium",
    "fe": "Iron", "mg": "Magnesium", "k": "Potassium", "zn": "Zinc", "se": "Selenium",
    "i": "Iodine", "na": "Sodium", "fat_sfa": "FA saturated", "fat_mufa": "FA mono",
    "fat_pufa6": "FA 18:2", "fat_n3": "FA 18:3",
}
CREA_ROWS = {
    "kcal": "Energia (kcal)", "water": "Acqua (g)", "protein": "Proteine (g)", "fat": "Lipidi (g)",
    "saturatedFat": "Acidi grassi saturi", "carbs": "Carboidrati disponibili (g)",
    "sugars": "Zuccheri solubili (g)", "fibre": "Fibra totale (g)", "na": "Sodio (mg)",
    "k": "Potassio (mg)", "ca": "Calcio (mg)", "fe": "Ferro (mg)", "mg": "Magnesio (mg)",
    "zn": "Zinco (mg)", "se": "Selenio (μg)", "vitC": "Vitamina C (mg)", "vitE": "Vitamina E (mg)",
    "vitD": "Vitamina D (μg)", "b12": "Vitamina B12 (μg)", "folate": "Folati (μg)",
    "i": "Iodio (μg)",
}
OFF_KEYS = {
    "kcal": "energy-kcal", "fat": "fat", "saturatedFat": "saturated-fat", "carbs": "carbohydrates",
    "sugars": "sugars", "fibre": "fiber", "protein": "proteins", "salt": "salt", "fat_n3": "alpha-linolenic-acid",
}
RETN_IDS = {
    "ca": 301, "fe": 303, "mg": 304, "k": 306, "zn": 309, "vitC": 401, "folate": 417,
    "choline": 421, "b12": 418, "vitA": 392,
}

cited = " ".join(open(f, encoding="utf8").read() for f in glob.glob(HERE + "/foods-fill-*.json"))
ids = lambda pattern: sorted(set(re.findall(pattern, cited)))
out = {}


def number(s):
    """A table's cell: a number, 0 for traces; None for empty and for «< x», which is no value."""
    s = (s or "").strip().replace(",", ".")
    if s.lower() in ("traces", "tr"):
        return 0.0
    return float(s) if re.fullmatch(r"\d+(\.\d+)?", s) else None


def put(key, name, values):
    out[key] = {"name": name, **{k: v for k, v in values.items() if v is not None}}


names = {r["fdc_id"]: r["description"] for r in csv.DictReader(open(SR + "/food.csv"))}
ndb = {r["NDB_number"].zfill(5): r["fdc_id"] for r in csv.DictReader(open(SR + "/sr_legacy_food.csv"))}
sr = {i: ndb.get(i, i) if len(i) == 5 else i for i in ids(r"SR Legacy (\d+)")}
rows = collections.defaultdict(dict)
wanted = set(sr.values())
for r in csv.DictReader(open(SR + "/food_nutrient.csv")):
    if r["fdc_id"] in wanted and r["amount"] != "":
        rows[r["fdc_id"]][int(r["nutrient_id"])] = float(r["amount"])
for i, fdc in sr.items():
    n = rows[fdc]
    v = {f: n.get(k) for f, k in SR_IDS.items()}
    v["fat_pufa6"] = n.get(1316, n.get(1269))
    ala = n.get(1404, n.get(1270))
    if ala is not None:
        v["fat_n3"] = round(ala + sum(n.get(k, 0) for k in (1278, 1272, 1280)), 4)
    put(f"USDA SR Legacy {i}", names[fdc], v)

refused = ids(r"SR28 NDB (\d{5})")
for line in open(DES, encoding="latin1"):
    c = [x.strip("~\r\n ") for x in line.split("^")]
    if c[0] in refused:
        put(f"USDA SR28 NDB {c[0]}", c[2], {"edible": 100 - float(c[8] or 0)})

want = ids(r"CIQUAL (\d+) «")
for r in csv.DictReader(open(CIQUAL)):
    if r["alim_code"] in want:
        col = lambda p: next(r[h] for h in r if h.startswith(p))
        v = {f: number(col(p)) for f, p in CIQUAL_COLS.items()}
        if v["fat_n3"] is not None:
            long = [number(col(p)) or 0 for p in ("FA 20:5", "FA 22:6")]
            v["fat_n3"] = round(v["fat_n3"] + sum(long), 4)
        put(f"CIQUAL {r['alim_code']}", r["alim_nom_eng"], v)

for code in ids(r"CREA (\d{6})"):
    page = html.unescape(open(f"{CREA}/{code}.html", encoding="utf8").read())
    plain = lambda s: re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", s)).strip()
    title = plain(re.search(r"<title>(.*?)</title>", page, re.S)[1]).split(" - ", 1)[1]
    cells = {}
    for tr in re.findall(r"<tr.*?</tr>", page, re.S):
        td = [plain(x) for x in re.findall(r"<t[dh].*?</t[dh]>", tr, re.S)]
        if len(td) > 2:
            cells.setdefault(td[0], td[2])
    put(f"CREA {code}", title, {f: number(cells.get(k)) for f, k in CREA_ROWS.items()})

for code in ids(r"Open Food Facts (\d+) «"):
    p = json.load(open(f"{OFF}/{code}.json", encoding="utf8"))["product"]
    assert p["code"] == code, code
    n = p["nutriments"]
    v = {f: n.get(k + "_100g") for f, k in OFF_KEYS.items()}
    v["nova"] = p.get("nova_group")
    put(f"Open Food Facts {code}", (p.get("product_name") or "").strip() or p["brands"], v)

for line in open(RETN, encoding="latin1"):
    c = [x.strip("~\r\n ") for x in line.split("^")]
    key = f"USDA retention factors R6 {c[0]}"
    if key + " " in cited:
        field = next((f for f, n in RETN_IDS.items() if str(n) == c[3]), None)
        out.setdefault(key, {"name": c[2]})
        if field:
            out[key][field] = float(c[5])

lost = [i for i in want if f"CIQUAL {i}" not in out]
assert not lost, f"CIQUAL codes that do not exist: {lost}"
with open(HERE + "/food-sources.json", "w", encoding="utf8") as f:
    f.write("{\n" + ",\n".join(f"{json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in sorted(out.items())) + "\n}\n")
print(len(out), "rows")
