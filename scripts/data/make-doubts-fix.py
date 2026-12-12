"""Builds foods-fill-2026-12-12-doubts.json from his export (W-179, his 12 Dec night «ci sono un
sacco di warning… aggiustare eventualmente i macro»): the cibi whose carbohydrates were copied
from USDA, whose «total carbohydrate» holds the fibre (an EU label does not, Reg. 1169/2011
Annex I 7) — «over 100 g» in FD-08. Carbs lose the fibre; each source checked by
hand against its USDA entry (every number matched: protein, fat, fibre, kcal).
Usage: python3 scripts/data/make-doubts-fix.py <export.json> <out.json>"""
import json, sys, collections

US_CARBS = {
    "Pistacchi sgusciati": "USDA SR Legacy 170184 «Nuts, pistachio nuts, raw»",
    "Cipolla disidratata in fiocchi": "USDA SR Legacy 170002 «Onions, dehydrated flakes»",
}
t = json.load(open(sys.argv[1]))["tables"]
live = {i["id"]: i for i in t["catalog_items"] if not i["deletedAt"] and i["catalog"] == "food"}
num = collections.defaultdict(dict)
for v in t["catalog_values"]:
    if v["num"] is not None and v["itemId"] in live:
        num[v["itemId"]][v["field"]] = float(v["num"])
out = []
for id, n in num.items():
    name = live[id]["name"]
    if name not in US_CARBS or "carbs" not in n or "fibre" not in n:
        continue
    c = round(n["carbs"] - n["fibre"], 1)
    # its kinds are shares of the carbs (`macroKinds`): they need no change
    values = {"carbs": str(c)}
    out.append({"cibo": name, "values": values,
                "source": f"W-179: {US_CARBS[name]}, carbs {n['carbs']} − fibre {n['fibre']} (EU label)"})
json.dump({"fill": [], "brands": [], "label": out}, open(sys.argv[2], "w"), ensure_ascii=False, indent=1)
for o in out: print(o)
