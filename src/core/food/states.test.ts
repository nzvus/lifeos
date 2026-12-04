// Q-303 (a): a cibo's stati — the weight typed as bought, the micros × the retention kept.
import { describe, expect, it } from "vitest";
import {
  allowed,
  applyStati,
  OWN_FACTOR_FIELDS,
  ownOf,
  withOwn,
  BANDS,
  pickKey,
  picksOf,
  preparazioniFor,
  RETAINED,
  startFromName,
  STATI,
  statiFor,
  touches,
} from "./states";

const stato = (k: string) => STATI.find((s) => s.key === k)!;

describe("the stati (Q-303 (a))", () => {
  it("every row has a % for each retained micro, 1–100", () => {
    for (const s of STATI)
      for (const row of Object.values(s.kept)) {
        expect(row).toHaveLength(RETAINED.length);
        for (const v of row) expect(v > 0 && v <= 100).toBe(true);
      }
  });

  it("a cottura starts from crudo, secco or surgelato; già cotto takes no cottura", () => {
    expect(statiFor("legumes", "giàCotto").map((s) => s.key)).toEqual(["scaldato"]);
    // scaldato is offered with some pick (after a conservazione): `allowed` decides the pick
    expect(statiFor("legumes", "secco").map((s) => s.key)).toEqual([
      "lessato",
      "scaldato",
    ]);
    expect(statiFor("tubers", "crudo").map((s) => s.key)).toContain("alForno");
    expect(statiFor(null, "crudo")).toEqual([]);
  });

  it("the weight lost changes no macro: only the micros the table gives", () => {
    const patate = {
      kcal: "84",
      protein: "2",
      vitC: "18.9",
      folate: "15",
      vitD: "0",
      cents: "20",
    };
    const out = applyStati(patate, "tubers", [stato("lessato")]);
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
    expect(applyStati(v, "veg", [])).toBe(v);
    expect(applyStati(v, "veg", [stato("lessato"), stato("scaldato")]).vitC).toBe("66.5");
  });

  it("says only what it changes", () => {
    expect(touches(stato("alForno"), "tubers").map((t) => t.field)).toEqual([
      "vitA",
      "vitC",
      "folate",
    ]);
  });

  it("water follows the weight (CREA Tabella C): lost grams are water, taken up too (W-83)", () => {
    // patate lessate 93 g from 100: 80.6 g water → 73.6; dry pasta 236 g: 10 → 146
    expect(
      applyStati({ water: "80.6", kcal: "84" }, "tubers", [stato("lessato")]),
    ).toEqual({
      water: "73.6",
      kcal: "84",
    });
    expect(applyStati({ water: "10" }, "grains_refined", [stato("lessato")]).water).toBe(
      "146",
    );
    expect(applyStati({ water: "60" }, "veg", [stato("inPadella")]).water).toBe("6");
    expect(applyStati({ water: "30" }, "veg", [stato("inPadella")]).water).toBe("0");
    expect(touches(stato("lessato"), "tubers").at(-1)).toEqual({
      field: "weight",
      kept: 93,
    });
  });

  it("peel and bone are the cibo's parte edibile (FD-09), offered only with one", () => {
    expect(preparazioniFor("fruit", null)).toEqual([]);
    expect(preparazioniFor("fruit", 100)).toEqual([]);
    const [peel] = preparazioniFor("fruit", 77);
    expect(peel!.key).toBe("parteEdibile");
    expect(peel!.refuse).toBe("sbucciato");
    // one stato for peel and bone (his W-84): only its name follows the refuse
    expect(preparazioniFor("meat", 84)[0]).toMatchObject({
      key: "parteEdibile",
      refuse: "senzaOsso",
    });
    // every value × the share, never the price nor NOVA
    const out = applyStati({ kcal: "100", vitC: "50", cents: "30", nova: "1" }, "fruit", [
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
    for (const s of STATI)
      for (const [g, row] of Object.entries(s.kept)) {
        const b = BANDS[s.key]?.[g];
        if (!b) continue;
        row.forEach((v, i) => {
          expect(b.lo[i]! <= b.hi[i]!).toBe(true);
          // the medians were rounded to 5 by hand: within 5 of the band
          expect(v >= b.lo[i]! - 5 && v <= b.hi[i]! + 5).toBe(true);
        });
      }
  });

  it("a touch carries its band: Patate lessate's C 25–75 % over 7 cibi; In frigo's share 4.3–7", () => {
    expect(touches(stato("lessato"), "tubers").find((t) => t.field === "vitC")).toEqual({
      field: "vitC",
      kept: 75,
      band: { lo: 25, hi: 75, n: 7 },
    });
    expect(touches(stato("inFrigo"), "tubers")).toEqual([
      { field: "resistant", kept: 4.3, band: { lo: 4.3, hi: 7 } },
    ]);
  });

  it("every pick the chain allows, each once, none it refuses", () => {
    const opts = statiFor("tubers", "crudo");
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
    const frigo = STATI.filter((s) => s.key === "inFrigo");
    const per100 = { carbs: "18", sugars: "0.9", fibre: "1.6", kcal: "88" };
    const gruppo = applyStati(per100, "tubers", frigo);
    const his = applyStati(per100, "tubers", withOwn(frigo, "tubers", own));
    // 17.1 g of starch: 4.3 % by the gruppo, 10 % by his
    expect(Number(gruppo["fibre"])).toBeCloseTo(1.6 + 0.7353);
    expect(Number(his["fibre"])).toBeCloseTo(1.6 + 1.71);
    expect(OWN_FACTOR_FIELDS).toContain("stato.inFrigo.rs");
    expect(OWN_FACTOR_FIELDS).not.toContain("stato.lessato.rs");
  });
});
