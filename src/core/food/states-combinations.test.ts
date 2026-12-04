// W-86 (his 4 Dec: «testare non solo i singoli ma anche tutte le varie combinazioni… o impedire
// alcune che sono concettualmente impossibili»): every combination the row can make, for every
// gruppo, start and parte edibile, applied to a cibo — and the impossible ones refused.
import { describe, expect, it } from "vitest";
import {
  applyStati,
  preparazioniFor,
  RETAINED,
  STARTS,
  STATI,
  statiFor,
  type Stato,
} from "./states";
import { PRICE_FIELD } from "./cost";

const GROUPS = [...new Set(STATI.flatMap((s) => Object.keys(s.kept)))];
const cibo: Record<string, string> = {
  kcal: "120",
  protein: "4",
  carbs: "20",
  sugars: "2",
  fat: "2",
  fibre: "2",
  water: "75",
  [PRICE_FIELD]: "0.30",
  nova: "1",
  ...Object.fromEntries(RETAINED.map((m) => [m, "10"])),
};

/** Every pick the row allows: at most one per group (the toggle's rule), none included. */
function picks(options: readonly Stato[]): Stato[][] {
  const byGroup = new Map<string, Stato[]>();
  for (const o of options) byGroup.set(o.group, [...(byGroup.get(o.group) ?? []), o]);
  let out: Stato[][] = [[]];
  for (const group of byGroup.values())
    out = out.flatMap((p) => [p, ...group.map((o) => [...p, o])]);
  return out;
}

const all = GROUPS.flatMap((group) =>
  STARTS.flatMap((start) =>
    [null, 83].flatMap((edible) =>
      picks([...preparazioniFor(group, edible), ...statiFor(group, start)]).map(
        (pick) => ({
          group,
          start,
          edible,
          pick,
        }),
      ),
    ),
  ),
);

describe("every combination of stati (W-86)", () => {
  it("covers more than the single stati", () => {
    expect(all.filter((c) => c.pick.length === 2).length).toBeGreaterThan(20);
  });

  it("each gives finite, non-negative values; never more of a nutrient than bought, water aside", () => {
    for (const { group, pick } of all) {
      const out = applyStati(cibo, group, pick);
      for (const [f, v] of Object.entries(out)) {
        const n = Number(v);
        expect(
          Number.isFinite(n) && n >= 0,
          `${group} ${pick.map((s) => s.key)} ${f}=${v}`,
        ).toBe(true);
        if (f !== "water") expect(n).toBeLessThanOrEqual(Number(cibo[f]));
      }
      // the price and NOVA are of what was bought, whatever is done to it
      expect([out[PRICE_FIELD], out.nova]).toEqual([cibo[PRICE_FIELD], cibo.nova]);
    }
  });

  it("the tap order changes nothing: they apply in the order he does them", () => {
    for (const { group, pick } of all.filter((c) => c.pick.length === 2))
      expect(applyStati(cibo, group, [...pick].reverse())).toEqual(
        applyStati(cibo, group, pick),
      );
  });

  it("peeled then cooked: the water a cottura moves is of the part eaten (83 g of 100)", () => {
    const peel = preparazioniFor("tubers", 83);
    const lessato = STATI.find((s) => s.key === "lessato")!;
    const out = applyStati(cibo, "tubers", [...peel, lessato]);
    // 75 × 0.83 = 62.25 g; lessato tubers 93 g of 100 eaten: −7 × 0.83 = −5.81
    expect(Number(out.water)).toBeCloseTo(62.25 - 5.81, 4);
  });

  it("refuses the impossible: no cottura on a cibo bought cooked, «scaldato» only on one", () => {
    for (const group of GROUPS) {
      const cooked = statiFor(group, "giàCotto").map((s) => s.key);
      expect(cooked.every((k) => k === "scaldato")).toBe(true);
      for (const start of ["crudo", "secco", "surgelato"] as const)
        expect(statiFor(group, start).some((s) => s.key === "scaldato")).toBe(false);
    }
  });
});
