// Q-303 (a): a cibo's stati — the weight typed as bought, the micros × the retention kept.
import { describe, expect, it } from "vitest";
import {
  applyStati,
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

  it("a cottura starts from crudo, secco or surgelato; già cotto is only «scaldato»", () => {
    expect(statiFor("legumes", "giàCotto").map((s) => s.key)).toEqual(["scaldato"]);
    expect(statiFor("legumes", "secco").map((s) => s.key)).toEqual(["lessato"]);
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

describe("raffreddato (Q-326 (a), W-85)", () => {
  const riso = {
    kcal: "130",
    carbs: "28",
    fibre: "0.4",
    fibre_resistant: "0.64",
    vitC: "0",
  };

  it("multiplies the cibo's own resistant starch; the gain leaves the carbs for the fibre, 2 kcal a gram less", () => {
    const out = applyStati(riso, "grains_refined", [stato("raffreddato")]);
    // Sonia 2015: 0.64 → 1.65 g/100 g (×2.58)
    expect(Number(out.fibre_resistant)).toBeCloseTo(1.6512, 4);
    expect(Number(out.carbs)).toBeCloseTo(28 - 1.0112, 4);
    expect(Number(out.fibre)).toBeCloseTo(0.4 + 1.0112, 4);
    expect(Number(out.kcal)).toBeCloseTo(130 - 2 * 1.0112, 4);
  });

  it("changes nothing on a cibo with no resistant starch value", () => {
    const { fibre_resistant: _, ...plain } = riso;
    expect(applyStati(plain, "grains_refined", [stato("raffreddato")])).toEqual(plain);
  });

  it("is offered only where a study measured one cooling: potatoes and white rice, not legumes", () => {
    const has = (g: string) =>
      statiFor(g, "giàCotto").some((s) => s.key === "raffreddato");
    expect([has("tubers"), has("grains_refined"), has("legumes"), has("veg")]).toEqual([
      true,
      true,
      false,
      false,
    ]);
    // a raw value is raw starch: the ratio is of a cooked one
    expect(statiFor("tubers", "crudo").some((s) => s.key === "raffreddato")).toBe(false);
    expect(touches(stato("raffreddato"), "tubers")).toEqual([
      { field: "resistant", kept: 115 },
    ]);
  });
});
