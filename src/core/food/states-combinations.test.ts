// W-86 (his 4 Dec: «testare non solo i singoli ma anche tutte le varie combinazioni… o impedire
// alcune che sono concettualmente impossibili»): every combination the chain can make (§17:
// prima → cottura → conservazione → riscaldamento), for every gruppo, start and parte edibile,
// applied to a cibo — and the impossible ones refused by one rule, `allowed`.
import { describe, expect, it } from "vitest";
import {
  allowed,
  applyPreps,
  known,
  offered,
  preparationsFor,
  RESISTANT_FIELD,
  RETAINED,
  STARTS,
  PREPS,
  prepsFor,
  toggled,
  type Prep,
} from "./states";
import { PRICE_FIELD } from "./cost";

const GROUPS = [...new Set(PREPS.flatMap((s) => Object.keys(s.kept)))];
const food: Record<string, string> = {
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
const prep = (k: string) => PREPS.find((s) => s.key === k)!;

/** Every pick of at most one stato per group, none included; `allowed` sorts them. */
function picks(options: readonly Prep[]): Prep[][] {
  const byGroup = new Map<string, Prep[]>();
  for (const o of options) byGroup.set(o.group, [...(byGroup.get(o.group) ?? []), o]);
  let out: Prep[][] = [[]];
  for (const group of byGroup.values())
    out = out.flatMap((p) => [p, ...group.map((o) => [...p, o])]);
  return out;
}

const every = GROUPS.flatMap((group) =>
  STARTS.flatMap((start) =>
    [null, 83].flatMap((edible) =>
      picks([...preparationsFor(group, edible), ...prepsFor(group, start)]).map(
        (pick) => ({ group, start, edible, pick, ok: allowed(pick, start) }),
      ),
    ),
  ),
);
const all = every.filter((c) => c.ok);
const has = (pick: readonly Prep[], g: string) => pick.some((s) => s.group === g);

describe("every combination of stati (FD-96, W-86, §17)", () => {
  it("covers chains of three and four, and refuses some", () => {
    expect(all.filter((c) => c.pick.length >= 3).length).toBeGreaterThan(10);
    expect(all.some((c) => c.pick.length === 4)).toBe(true);
    expect(every.length - all.length).toBeGreaterThan(20);
  });

  it("refuses the impossible, by one rule", () => {
    for (const { start, pick, ok } of every) {
      const cooked = start === "giàCotto" || has(pick, "cottura");
      const bad =
        (start === "giàCotto" && has(pick, "cottura")) ||
        (has(pick, "conservazione") && !cooked) ||
        (has(pick, "riscaldamento") &&
          start !== "giàCotto" &&
          !has(pick, "conservazione"));
      expect(ok, `${start} ${pick.map((s) => s.key)}`).toBe(!bad);
    }
  });

  it("each gives finite, non-negative values; no nutrient more than bought but the fibre the starch gives", () => {
    for (const { group, pick } of all) {
      const out = applyPreps(food, group, pick);
      for (const [f, v] of Object.entries(out)) {
        const n = Number(v);
        expect(
          Number.isFinite(n) && n >= 0,
          `${group} ${pick.map((s) => s.key)} ${f}=${v}`,
        ).toBe(true);
        if (f !== "water" && f !== "fibre")
          expect(n).toBeLessThanOrEqual(Number(food[f]));
      }
      // what the fibre gains the carbs lose, at 2 kcal a gram less (EU 1169 Annex XIV); the share
      // eaten scales all three alike
      const scale = Number(out.protein) / Number(food.protein);
      const gain = Number(out.fibre) - Number(food.fibre) * scale;
      expect(gain).toBeGreaterThanOrEqual(-1e-9);
      expect(Number(out.carbs)).toBeCloseTo(Number(food.carbs) * scale - gain, 3);
      expect(Number(out.kcal)).toBeCloseTo(Number(food.kcal) * scale - 2 * gain, 3);
      if (!has(pick, "conservazione")) expect(gain).toBeCloseTo(0, 9);
      expect([out[PRICE_FIELD], out.nova]).toEqual([food[PRICE_FIELD], food.nova]);
    }
  });

  it("the tap order changes nothing: they apply in the order he does them", () => {
    for (const { group, pick } of all.filter((c) => c.pick.length >= 2))
      expect(applyPreps(food, group, [...pick].reverse())).toEqual(
        applyPreps(food, group, pick),
      );
  });

  it("peeled then cooked: the water a cottura moves is of the part eaten (83 g of 100)", () => {
    const out = applyPreps(food, "tubers", [
      ...preparationsFor("tubers", 83),
      prep("lessato"),
    ]);
    // 75 × 0.83 = 62.25 g; lessato tubers 93 g of 100 eaten: −7 × 0.83 = −5.81
    expect(Number(out.water)).toBeCloseTo(62.25 - 5.81, 4);
  });

  it("a tap that breaks the chain takes what depended on it, and only what may join is offered", () => {
    const opts = [...preparationsFor("tubers", 83), ...prepsFor("tubers", "crudo")];
    let on = toggled([], "lessato", opts, "crudo");
    on = toggled(on, "inFrigo", opts, "crudo");
    on = toggled(on, "scaldato", opts, "crudo");
    expect(on).toEqual(["lessato", "inFrigo", "scaldato"]);
    expect(toggled(on, "lessato", opts, "crudo")).toEqual([]);
    expect(toggled(on, "alForno", opts, "crudo")).toEqual([
      "alForno",
      "inFrigo",
      "scaldato",
    ]);
    // before a cottura, neither the fridge nor the warming may join
    const may = (pick: string[]) =>
      opts.filter((o) => offered(pick, o, opts, "crudo")).map((o) => o.key);
    expect(may([])).not.toContain("inFrigo");
    expect(may([])).not.toContain("scaldato");
    expect(may(["lessato"])).toContain("inFrigo");
    expect(may(["lessato"])).not.toContain("scaldato");
    expect(may(["lessato", "inFrigo"])).toContain("scaldato");
  });
});

describe("resistant starch on cooling (§16, Q-328 (a))", () => {
  const potatoes = {
    kcal: "77",
    carbs: "17.5",
    sugars: "0.8",
    fibre: "2.1",
    water: "79",
  };

  it("potatoes in the fridge: 4.3 % of the starch (carbs − sugars) moves to the fibre", () => {
    const out = applyPreps(potatoes, "tubers", [prep("lessato"), prep("inFrigo")]);
    const gain = (17.5 - 0.8) * 0.043; // 0.7181 g
    expect(Number(out.carbs)).toBeCloseTo(17.5 - gain, 4);
    expect(Number(out.fibre)).toBeCloseTo(2.1 + gain, 4);
    expect(Number(out.kcal)).toBeCloseTo(77 - 2 * gain, 4);
  });

  it("warmed after the fridge, potatoes keep 35 % of the gain (Raatz 2016)", () => {
    const out = applyPreps(potatoes, "tubers", [
      prep("lessato"),
      prep("inFrigo"),
      prep("scaldato"),
    ]);
    const gain = (17.5 - 0.8) * 0.043 * 0.35;
    expect(Number(out.fibre)).toBeCloseTo(2.1 + gain, 4);
    expect(Number(out.carbs)).toBeCloseTo(17.5 - gain, 4);
  });

  it("the freezer has a number only where measured: rice's gruppo, not potatoes (Q-416 (a): offered to all)", () => {
    const freezer = (g: string) =>
      prepsFor(g, "giàCotto").find((s) => s.key === "inFreezer")!;
    expect(known(freezer("grains_refined"), "grains_refined")).toBe(true);
    expect(known(freezer("tubers"), "tubers")).toBe(false);
    const fridge = prepsFor("veg", "giàCotto").find((s) => s.key === "inFrigo")!;
    expect(known(fridge, "veg")).toBe(false);
  });

  it("joins «fibre_resistant» only on a cibo whose fibre has its kinds in grams (W-87)", () => {
    const pick = [prep("inFrigo")];
    // estimates carry no carbs: the label's are the basis
    const plain = applyPreps({ vitC: "5" }, "grains_refined", pick, {
      carbs: "41",
      sugars: "4.7",
    });
    expect(plain).toEqual({ vitC: "5" });
    const kinds = applyPreps(
      { fibre_insoluble: "2", [RESISTANT_FIELD]: "0.9" },
      "grains_refined",
      pick,
      { carbs: "67.5", sugars: "6.2" },
    );
    expect(Number(kinds[RESISTANT_FIELD])).toBeCloseTo(0.9 + (67.5 - 6.2) * 0.05, 4);
    expect(kinds).not.toHaveProperty("carbs");
  });

  it("no sugars value, no gain: the starch is not known (PRD-22)", () => {
    const { sugars: _, ...noSugars } = potatoes;
    const out = applyPreps(noSugars, "tubers", [prep("lessato"), prep("inFrigo")]);
    expect(out.carbs).toBe("17.5");
  });
});
