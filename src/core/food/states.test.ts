// Q-303 (a): a cibo's stati — the weight typed as bought, the micros × the retention kept.
import { describe, expect, it } from "vitest";
import {
  allowed,
  applyPreps,
  known,
  measuredFor,
  OWN_FACTOR_FIELDS,
  ownOf,
  ownOver,
  sourceOf,
  withOwn,
  BANDS,
  pickKey,
  picksOf,
  preparationsFor,
  RETAINED,
  startFromName,
  startOf,
  boughtOf,
  boughtText,
  ownFactorOf,
  PREPS,
  prepsFor,
  touches,
} from "./states";

const prep = (k: string) => PREPS.find((s) => s.key === k)!;

describe("the stati (Q-303 (a))", () => {
  it("offers the pairs Bognár 2002 has: eggs boiled, tubers and meat steamed (FD-96, Q-449 (a); task 5b)", () => {
    const keys = (g: string) => prepsFor(g, "crudo").map((x) => x.key);
    expect(keys("eggs")).toContain("lessato");
    expect(keys("tubers")).toContain("alVapore");
    expect(keys("meat")).toContain("alVapore");
    // tab. 2: a boiled egg keeps its minerals, 80 % of vitamin C, folate and B12
    expect(prep("lessato").kept["eggs"]).toEqual([
      100, 80, 80, 80, 100, 100, 100, 100, 100,
    ]);
  });

  it("every row has a % for each retained micro, 1–100", () => {
    for (const s of PREPS)
      for (const row of Object.values(s.kept)) {
        expect(row).toHaveLength(RETAINED.length);
        for (const v of row) expect(v > 0 && v <= 100).toBe(true);
      }
  });

  it("a cottura starts from crudo, secco or surgelato; già cotto takes no cottura", () => {
    // keeping and warming are offered to every gruppo (Q-416 (a)): `allowed` decides the pick
    expect(prepsFor("legumes", "giàCotto").map((s) => s.key)).toEqual([
      "inFrigo",
      "inFreezer",
      "scaldato",
    ]);
    expect(prepsFor("legumes", "secco").map((s) => s.key)).toEqual([
      "lessato",
      "inUmido",
      "inFrigo",
      "inFreezer",
      "scaldato",
    ]);
    expect(prepsFor("tubers", "crudo").map((s) => s.key)).toContain("alForno");
    expect(prepsFor(null, "crudo")).toEqual([]);
  });

  it("a keeping no source has a number for changes nothing, until he types his own (Q-416 (a), Q-450 (a))", () => {
    const fridge = prepsFor("legumes", "giàCotto").find((s) => s.key === "inFrigo")!;
    expect(known(fridge, "legumes")).toBe(false);
    expect(known(fridge, "tubers")).toBe(true);
    expect(touches(fridge, "legumes")).toEqual([]);
    const chickpeas = { vitC: "10", carbs: "20", sugars: "1", fibre: "5", kcal: "120" };
    expect(applyPreps(chickpeas, "legumes", [fridge])).toEqual(chickpeas);
    // his own factor on it: over «keeps everything», and it is known from then on
    const [mine] = withOwn([fridge], "legumes", { inFrigo: { kept: { vitC: 80 } } });
    expect(known(mine!, "legumes")).toBe(true);
    expect(applyPreps(chickpeas, "legumes", [mine!])["vitC"]).toBe("8");
  });

  it("the weight lost changes no macro: only the micros the table gives", () => {
    const potatoes = {
      kcal: "84",
      protein: "2",
      vitC: "18.9",
      folate: "15",
      vitD: "0",
      cents: "20",
    };
    const out = applyPreps(potatoes, "tubers", [prep("lessato")]);
    expect(out.kcal).toBe("84");
    expect(out.protein).toBe("2");
    expect(out.cents).toBe("20");
    expect(out.vitD).toBe("0");
    // his Patate's cooked.vitC of 0012: 18.9 × 75 % (USDA R6 3308)
    expect(out.vitC).toBe("14.175");
    expect(out.folate).toBe("11.25");
  });

  it("two stati multiply; none changes nothing", () => {
    const v = { vitC: "100" };
    expect(applyPreps(v, "veg", [])).toBe(v);
    expect(applyPreps(v, "veg", [prep("lessato"), prep("scaldato")]).vitC).toBe("46.55");
  });

  it("says only what it changes", () => {
    expect(touches(prep("alForno"), "tubers").map((t) => t.field)).toEqual([
      "vitA",
      "vitC",
      "folate",
    ]);
  });

  it("«In umido» keeps the minerals «Lessato» drains: the liquid is eaten (Q-448 (a), FD-96)", () => {
    const v = Object.fromEntries(RETAINED.map((m) => [m, "100"]));
    for (const g of [
      "veg",
      "tubers",
      "meat",
      "fruit",
      "grains_whole",
      "grains_refined",
    ]) {
      const wet = applyPreps(v, g, [prep("inUmido")]);
      const drained = applyPreps(v, g, [prep("lessato")]);
      for (const m of ["mg", "k", "na"] as const) {
        expect(Number(wet[m]), g + " " + m).toBeGreaterThanOrEqual(95);
        expect(Number(wet[m]), g + " " + m).toBeGreaterThan(Number(drained[m]));
      }
    }
    // his ragù's meat and his porridge's oats: the potassium no source takes
    expect(applyPreps(v, "meat", [prep("lessato")])["k"]).toBe("55");
    expect(applyPreps(v, "meat", [prep("inUmido")])["k"]).toBe("100");
    expect(applyPreps(v, "grains_whole", [prep("inUmido")])["k"]).toBe("99");
    // no weight known for a dish with its liquid: the water as bought
    expect(prep("inUmido").yieldG).toBeUndefined();
  });

  it("boiled and drained, vegetables keep about half their vitamin C, not 70 % (Q-449 (a))", () => {
    const c = touches(prep("lessato"), "veg").find((t) => t.field === "vitC")!;
    expect(c.kept).toBe(49);
    expect(c.band).toEqual({ lo: 0, hi: 95, n: 29 });
    expect(sourceOf(prep("lessato"), "veg")).toContain("Bognár 2002, tab. 26, 28, 30");
    expect(sourceOf(prep("lessato"), "veg")).toContain("Lee 2018 (5 cibi)");
    expect(sourceOf(prep("lessato"), "veg")).toContain("Bureau 2015 (11 cibi)");
    // plants carry no B12: no factor shown
    expect(touches(prep("lessato"), "veg").some((t) => t.field === "b12")).toBe(false);
  });

  it("a food a study measured takes its own factor, fresh apart from frozen, under his own (Q-449 (a))", () => {
    const kept = (
      name: string,
      group: string,
      start: "crudo" | "surgelato" | "giàCotto",
    ) => measuredFor(name, group, start)?.["lessato"]?.kept;
    expect(kept("Broccoli", "veg", "crudo")).toEqual({ vitC: 53 });
    expect(kept("Broccoli surgelati", "veg", "surgelato")).toEqual({
      vitC: 45,
      folate: 50,
    });
    expect(kept("Carote", "veg", "crudo")).toEqual({ vitC: 55 });
    expect(kept("Patate", "tubers", "crudo")).toEqual({ vitC: 50 });
    expect(kept("Patate dolci", "tubers", "crudo")).toEqual({ vitC: 74 });
    expect(kept("Spinaci tritati", "veg", "surgelato")).toEqual({ vitC: 0, folate: 6 });
    // not that food: another gruppo, the name elsewhere, bought cooked, no frozen study
    expect(kept("Torta di carote", "veg", "crudo")).toBeUndefined();
    expect(kept("Carote", "sweets", "crudo")).toBeUndefined();
    expect(kept("Patate", "tubers", "giàCotto")).toBeUndefined();
    expect(kept("Patate", "tubers", "surgelato")).toBeUndefined();
    const measured = measuredFor("Broccoli surgelati", "veg", "surgelato");
    const [mine] = withOwn(
      [prep("lessato")],
      "veg",
      ownOver(measured, { lessato: { kept: { vitC: 60 } } }),
    );
    // his vitamin C wins, the study's folate stays, the rest is the gruppo's
    expect(mine!.kept["veg"]!.slice(1, 3)).toEqual([60, 50]);
    expect(mine!.kept["veg"]![7]).toBe(prep("lessato").kept["veg"]![7]);
    expect(mine!.source).toContain("Bureau 2015");
    expect(mine!.source).toContain("USDA R6");
    expect(ownOver(undefined, undefined)).toBeUndefined();
  });

  it("potatoes kept, then warmed, take USDA's «boiled, stored, browned» (Q-450 (a))", () => {
    const t = touches(prep("scaldato"), "tubers");
    expect(t.find((x) => x.field === "vitC")).toMatchObject({
      kept: 33,
      band: { lo: 33, hi: 95 },
    });
    expect(t.find((x) => x.field === "folate")).toMatchObject({ kept: 87 });
    // the other gruppi as before: nothing read whole says otherwise
    expect(touches(prep("scaldato"), "veg").find((x) => x.field === "vitC")!.kept).toBe(
      95,
    );
  });

  it("water follows the weight (CREA Tabella C): lost grams are water, taken up too (W-83)", () => {
    // patate lessate 93 g from 100: 80.6 g water → 73.6; dry pasta 236 g: 10 → 146
    expect(
      applyPreps({ water: "80.6", kcal: "84" }, "tubers", [prep("lessato")]),
    ).toEqual({
      water: "73.6",
      kcal: "84",
    });
    expect(applyPreps({ water: "10" }, "grains_refined", [prep("lessato")]).water).toBe(
      "146",
    );
    expect(applyPreps({ water: "60" }, "veg", [prep("inPadella")]).water).toBe("6");
    expect(applyPreps({ water: "30" }, "veg", [prep("inPadella")]).water).toBe("0");
    expect(touches(prep("lessato"), "tubers").at(-1)).toEqual({
      field: "weight",
      kept: 93,
    });
  });

  it("peel and bone are the cibo's parte edibile (FD-09), offered only with one", () => {
    expect(preparationsFor("fruit", null)).toEqual([]);
    expect(preparationsFor("fruit", 100)).toEqual([]);
    const [peel] = preparationsFor("fruit", 77);
    expect(peel!.key).toBe("parteEdibile");
    expect(peel!.refuse).toBe("sbucciato");
    // one stato for peel and bone (his W-84): only its name follows the refuse
    expect(preparationsFor("meat", 84)[0]).toMatchObject({
      key: "parteEdibile",
      refuse: "senzaOsso",
    });
    // every value × the share, never the price nor NOVA
    const out = applyPreps({ kcal: "100", vitC: "50", cents: "30", nova: "1" }, "fruit", [
      peel!,
    ]);
    expect(out).toEqual({ kcal: "77", vitC: "38.5", cents: "30", nova: "1" });
    expect(touches(peel!, "fruit")).toEqual([{ field: "all", kept: 77 }]);
  });

  it("guesses the start from a few stems, accents folded", () => {
    expect(startFromName("Ceci lessati")).toBe("giàCotto");
    expect(startFromName("Lamponi surgelati")).toBe("surgelato");
    expect(startFromName("Cipolla disidratata in fiocchi")).toBe("secco");
    expect(startFromName("Zucchine fresche")).toBe("crudo");
    expect(startFromName("Biscotti ai cereali")).toBeNull();
    expect(startFromName("Ricotta")).toBeNull();
  });
});

describe("Q-330's round (stato §22)", () => {
  it("each median sits inside its band, which has a row for each micro", () => {
    for (const s of PREPS)
      for (const [g, row] of Object.entries(s.kept)) {
        const b = BANDS[s.key]?.[g];
        if (!b) continue;
        row.forEach((v, i) => {
          expect(b.lo[i]! <= b.hi[i]!).toBe(true);
          expect(v >= b.lo[i]! && v <= b.hi[i]!).toBe(true);
        });
      }
  });

  it("a touch carries its band: Patate lessate's C 50–80 % over 9 rows and foods; In frigo's share 4.3–7", () => {
    expect(touches(prep("lessato"), "tubers").find((t) => t.field === "vitC")).toEqual({
      field: "vitC",
      kept: 75,
      band: { lo: 50, hi: 80, n: 9 },
    });
    expect(touches(prep("inFrigo"), "tubers")).toEqual([
      { field: "resistant", kept: 4.3, band: { lo: 4.3, hi: 7 } },
    ]);
  });

  it("every pick the chain allows, each once, none it refuses", () => {
    const opts = prepsFor("tubers", "crudo");
    const picks = picksOf(opts, "crudo");
    expect(picks[0]).toEqual([]);
    for (const p of picks) expect(allowed(p, "crudo")).toBe(true);
    const keys = picks.map((p) => pickKey(p.map((s) => s.key)));
    expect(new Set(keys).size).toBe(keys.length);
    // Lessato → In frigo → Scaldato is one; In frigo alone is not
    expect(keys).toContain(pickKey(["scaldato", "inFrigo", "lessato"]));
    expect(keys).not.toContain(pickKey(["inFrigo"]));
  });
});

describe("a cibo's own share of resistant starch (Q-338 (a))", () => {
  it("read from «stato.inFrigo.rs», it replaces the gruppo's share in what the stato moves", () => {
    const own = ownOf({ "stato.inFrigo.rs": "10", "stato.lessato.vitC": "60" });
    expect(own).toEqual({
      inFrigo: { kept: {}, rs: 10 },
      lessato: { kept: { vitC: 60 } },
    });
    const fridge = PREPS.filter((s) => s.key === "inFrigo");
    const per100 = { carbs: "18", sugars: "0.9", fibre: "1.6", kcal: "88" };
    const gruppo = applyPreps(per100, "tubers", fridge);
    const his = applyPreps(per100, "tubers", withOwn(fridge, "tubers", own));
    // 17.1 g of starch: 4.3 % by the gruppo, 10 % by his
    expect(Number(gruppo["fibre"])).toBeCloseTo(1.6 + 0.7353);
    expect(Number(his["fibre"])).toBeCloseTo(1.6 + 1.71);
    expect(OWN_FACTOR_FIELDS).toContain("stato.inFrigo.rs");
    expect(OWN_FACTOR_FIELDS).not.toContain("stato.lessato.rs");
  });
});

describe("how a cibo is bought, and a stato off for it (FD-96; his W-141 M2, M3)", () => {
  it("his own start over the name's, the name's over «crudo»", () => {
    expect(startOf("Lamponi surgelati")).toBe("surgelato");
    expect(startOf("Lamponi surgelati", "crudo")).toBe("crudo");
    expect(startOf("Lamponi", "surgelato")).toBe("surgelato");
    expect(startOf("Lamponi", "bollito")).toBe("crudo");
    expect(startOf("Lamponi", null)).toBe("crudo");
  });

  it("what it is when bought is a set: cooked and frozen together (his W-166; Q-456 (a))", () => {
    expect(boughtOf("Lamponi surgelati")).toEqual(["surgelato"]);
    expect(boughtOf("Minestrone", "surgelato,giàCotto")).toEqual([
      "surgelato",
      "giàCotto",
    ]);
    // cooked comes first in the chain: no cottura after it
    expect(startOf("Minestrone", "surgelato,giàCotto")).toBe("giàCotto");
    // none, said by him, over the name's guess
    expect(boughtText([])).toBe("crudo");
    expect(boughtOf("Lamponi surgelati", boughtText([]))).toEqual([]);
    expect(boughtText(["giàCotto", "surgelato"])).toBe("surgelato,giàCotto");
  });

  it("«stato.<key>.off» is a cibo's own field, and no factor: the gruppo's row stays", () => {
    expect(OWN_FACTOR_FIELDS).toContain("stato.fritto.off");
    expect(ownFactorOf("stato.fritto.off")).toEqual(["fritto", "off"]);
    expect(ownOf({ "stato.fritto.off": "1" })).toEqual({ fritto: { kept: {} } });
    const fried = PREPS.filter((s) => s.key === "fritto");
    expect(withOwn(fried, "veg", { fritto: { kept: {}, off: true } })).toEqual(fried);
  });
});
