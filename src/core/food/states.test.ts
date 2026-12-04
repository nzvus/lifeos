// Q-303 (a): a cibo's stati — the weight typed as bought, the micros × the retention kept.
import { describe, expect, it } from "vitest";
import { applyStati, RETAINED, startFromName, STATI, statiFor, touches } from "./states";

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

  it("guesses the start from a few stems, accents folded", () => {
    expect(startFromName("Ceci lessati")).toBe("giàCotto");
    expect(startFromName("Lamponi surgelati")).toBe("surgelato");
    expect(startFromName("Cipolla disidratata in fiocchi")).toBe("secco");
    expect(startFromName("Zucchine fresche")).toBe("crudo");
    expect(startFromName("Biscotti ai cereali")).toBeNull();
    expect(startFromName("Ricotta")).toBeNull();
  });
});
