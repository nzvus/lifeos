// What a food is, as tiles changed where they are (PAT-13, FD-94; the user's 26 Dec).
import { describe, expect, it } from "vitest";
import { CATALOG_TYPES } from "@lifeos/core/kinds/catalog";
import { checkFood } from "@lifeos/core/food/edit";
import { ABOUT_FOR_KIT } from "@/i18n/about";
import { natureFacts, novaFact } from "./nature-facts";

const saved: string[] = [];
const save = async (field: string, value: string) => {
  saved.push(field + "=" + value);
  return null;
};

describe("a food's group and origin on their tiles (PAT-13, FD-94)", () => {
  it("«Origine» after «Gruppo», «—» when not known, each choice with its words", async () => {
    const [group, origin] = natureFacts({ group: "veg" }, save);
    expect([group!.label, group!.shown]).toEqual(["Gruppo", "Verdura"]);
    expect([origin!.label, origin!.shown]).toEqual(["Origine", "—"]);
    expect(origin!.choose!.options.map((o) => o.label)).toEqual([
      "vegetale",
      "animale",
      "misto",
    ]);
    for (const f of [group!, origin!])
      for (const o of f.choose!.options)
        expect(ABOUT_FOR_KIT[f.choose!.of + ":" + o.value]?.what, o.label).toBeTruthy();
    await origin!.choose!.save("animal");
    expect(saved).toEqual(["origin=animal"]);
  });

  it("its choices are the ones the food's field takes", () => {
    const field = CATALOG_TYPES.find((t) => t.key === "food")!.fields.find(
      (f) => f.key === "origin",
    );
    const [, origin] = natureFacts({}, save);
    expect(origin!.choose!.options.map((o) => o.value)).toEqual(field!.choices);
  });

  it("only shown, with no save: what is not known has no tile", () => {
    expect(natureFacts({ origin: "mixed" }).map((f) => f.shown)).toEqual(["misto"]);
  });
});

describe("a food's NOVA class on its tile (PAT-13, W-273)", () => {
  const picks: number[] = [];
  const pick = async (n: number) => (picks.push(n), null);

  it("its number at rest, its four classes as choices, each with its name and its words", async () => {
    const f = novaFact(3, pick);
    expect([f.label, f.shown, f.choose!.value]).toEqual(["NOVA", "3", "3"]);
    expect(f.edit).toBeUndefined();
    expect(f.choose!.options.map((o) => o.label)).toEqual(["1", "2", "3", "4"]);
    for (const o of f.choose!.options) {
      expect(o.sub, o.label).toBeTruthy();
      expect(ABOUT_FOR_KIT["nova:" + o.value]?.what, o.label).toBeTruthy();
      expect(checkFood("x", { nova: o.value }).ok, o.label).toBe(true);
    }
    await f.choose!.save("4");
    expect(picks).toEqual([4]);
  });

  it("not known, or a mean between two classes: none is on", () => {
    expect([
      novaFact(undefined, pick).shown,
      novaFact(undefined, pick).choose!.value,
    ]).toEqual(["—", ""]);
    const mean = novaFact(2.5, pick);
    expect(mean.shown).toBe("2,5");
    expect(mean.choose!.options.some((o) => o.value === mean.choose!.value)).toBe(false);
  });

  it("only shown, with no save", () => {
    expect(novaFact(1).choose).toBeUndefined();
  });
});
