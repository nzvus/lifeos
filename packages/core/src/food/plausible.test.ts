import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { doubts } from "./plausible";

const why = (v: Record<string, number>) => doubts(v).map((d) => d.why);

describe("combinations that cannot be (FD-08, his §227 (2)): saved, marked «da controllare»", () => {
  const oats = {
    kcal: 372,
    protein: 13,
    carbs: 60,
    sugars: 1,
    fat: 7,
    saturatedFat: 1.2,
    fibre: 10,
    salt: 0,
  };

  it("a real label has no doubt, label rounding included", () => {
    expect(doubts(oats)).toEqual([]);
    expect(why({ carbs: 10, sugars: 10.4, fat: 3, saturatedFat: 3.5 })).toEqual([]);
  });

  it("sugars over carbs, saturated over fat", () => {
    expect(why({ ...oats, sugars: 70 })).toContain("sugars");
    expect(why({ ...oats, saturatedFat: 9 })).toContain("saturated");
  });

  it("EPA+DHA over the omega-3 typed, else over the fat: mg against g (FD-65)", () => {
    const fish = (v: Record<string, number>, typed: string[] = []) =>
      doubts(v, typed).filter((d) => d.why === "fish");
    expect(fish({ fat: 1, epa_dha: 1500 })).toEqual([]);
    expect(fish({ fat: 1, epa_dha: 1501 })).toEqual([
      { why: "fish", fields: ["epa_dha", "fat"] },
    ]);
    const salmon = { fat: 13, fat_n3: 2, epa_dha: 2600 };
    expect(fish(salmon)).toEqual([]);
    expect(fish(salmon, ["fat_n3"])).toEqual([
      { why: "fish", fields: ["epa_dha", "fat_n3"] },
    ]);
    expect(fish({ epa_dha: 9000 })).toEqual([]);
  });

  it("more than 100 g in 100 g, with the values it adds up", () => {
    const d = doubts({ protein: 40, carbs: 50, fat: 15, fibre: 0, salt: 1 });
    const o = d.find((x) => x.why === "over100");
    expect(o && "total" in o ? o.total : null).toBe(106);
    expect(o?.fields).toEqual(["protein", "carbs", "fat", "fibre", "salt"]);
  });

  it("kcal more than 15 % off 4·P + 4·C + 9·G + 2·F, never on a near-empty food", () => {
    // 4·13 + 4·60 + 9·7 + 2·10 = 375: 372 is fine, 200 is not
    expect(why({ ...oats, kcal: 200 })).toContain("kcal");
    const k = doubts({ ...oats, kcal: 200 }).find((x) => x.why === "kcal");
    expect(k && "expected" in k ? k.expected : null).toBe(375);
    expect(why({ kcal: 0, protein: 0, carbs: 3, fat: 0 })).toEqual([]);
    // a small food's label: 22 kcal against 32 is rounding and acids, not a doubt
    expect(why({ kcal: 22, protein: 0.4, carbs: 6.9, fat: 0.2, fibre: 0.3 })).toEqual([]);
  });

  it("alcohol counts 7 kcal/g (Reg. 1169/2011 Annex XIV): no sweet drink is marked for it", () => {
    // USDA SR Legacy, per 100 g (R-61): name, kcal, P, C, F, alcohol
    const drinks = readFileSync(new URL("./drinks.test.tsv", import.meta.url), "utf8")
      .trim()
      .split("\n")
      .map((l) => l.split("\t"));
    const marked = (alcohol: boolean) =>
      drinks.filter(([, kcal, p, c, f, a]) =>
        why({
          kcal: +kcal!,
          protein: +p!,
          carbs: +c!,
          fat: +f!,
          fibre: 0,
          ...(alcohol ? { alcohol: +a! } : {}),
        }).includes("kcal"),
      ).length;
    expect([drinks.length, marked(false), marked(true)]).toEqual([63, 16, 0]);
  });

  it("kinds typed by hand over their macro, alone or summed; a source's never (W-56, W-179)", () => {
    const over = { ...oats, fibre_pectin: 7, fibre_inulin: 4, fibre_insoluble: 30 };
    const kinds = (typed: string[], v: Record<string, number> = over) =>
      doubts(v, typed).filter((d) => d.why === "kinds");
    expect(kinds(["fibre_pectin", "fibre_inulin"])).toEqual([
      {
        why: "kinds",
        fields: ["fibre", "fibre_pectin", "fibre_inulin"],
        macro: "fibre",
        total: 11,
        grams: 10,
      },
    ]);
    expect(kinds(["fibre_pectin"])).toEqual([]);
    expect(kinds([])).toEqual([]);
    // label rounding, as on every sum
    expect(kinds(["fibre_pectin"], { fibre: 6.5, fibre_pectin: 7 })).toEqual([]);
    expect(kinds(["fibre_pectin"], { fibre: 6.4, fibre_pectin: 7 })).toHaveLength(1);
    // a macro not known is no doubt; one said to be 0 is
    expect(kinds(["fibre_pectin"], { fibre_pectin: 7 })).toEqual([]);
    expect(kinds(["fibre_pectin"], { fibre: 0, fibre_pectin: 7 })).toHaveLength(1);
  });

  it("a vitamin or mineral above 10× its upper level per 100 g (the adult upper level)", () => {
    // vitamin D's adult UL is 100 µg: 1 500 µg per 100 g is 15×
    const d = doubts({ vitD: 1500 });
    expect(d).toContainEqual({
      why: "micro",
      fields: ["vitD"],
      micro: "vitD",
      times: 15,
    });
    expect(why({ vitD: 50 })).toEqual([]);
  });
});
