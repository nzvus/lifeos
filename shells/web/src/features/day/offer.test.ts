import { describe, expect, it, vi } from "vitest";
import type { DayItem } from "@lifeos/core/day";
import { kindRegistry } from "@lifeos/core/kinds";
import { details, type Details } from "./details";
import { mealEstimateBox } from "./meal-estimate-box";
import { offerActs, offerWays } from "./offer";

// W-56, Q-685: numbers set aside, and a kept meal's name offered as one more ricetta. Invented data.
const plain = (s: string | undefined) => s?.replaceAll("\u00a0", " ");

describe("a kept meal's name, offered (W-56, W-159)", () => {
  const offer = {
    id: "d",
    name: "Panino",
    label: "25 dic",
    ways: [
      { id: "d", label: "Tonno" },
      { id: "w", label: "Uova" },
    ],
    kcal: { d: "500 kcal" },
  };
  it("the dish's chips, this one «previsto» and on, the others still", () => {
    const x = offerWays(offer, 899.6, []);
    expect([x.still, x.picked, x.variantsLabel]).toEqual([
      true,
      "coming",
      "Ricette di Panino",
    ]);
    expect(
      x.variants.map((v) => [v.label, plain(v.values?.[0]), "planned" in v]),
    ).toEqual([
      ["Tonno", "500 kcal", false],
      ["Uova", undefined, false],
      ["25 dic", "900 kcal", true],
    ]);
  });
  it("only a tick and a cross", () => {
    const [yes, no] = [vi.fn(), vi.fn()];
    const acts = offerActs({ yes, no });
    for (const a of acts) if ("onClick" in a) a.onClick();
    expect([acts.length, yes.mock.calls.length, no.mock.calls.length]).toEqual([2, 1, 1]);
  });
});

describe("the typed numbers set aside, in the box (W-56)", () => {
  const item = (aside: object | string, servings?: string) =>
    ({
      kind: kindRegistry().get("meal"),
      values: {
        aside: typeof aside === "string" ? aside : JSON.stringify(aside),
        label: "Panino",
        ...(servings ? { servings } : {}),
      },
      item: null,
      lines: [],
      children: [],
      tags: [],
      source: "typed",
      confidence: "1",
      note: "",
    }) as unknown as DayItem;
  const line = {
    name: "Panino",
    quantity: "100",
    unit: "g",
    itemId: null,
    confidence: "0.6",
  };
  it("its name and its kcal for the porzioni; nothing typed, or a broken text: no tile", () => {
    const off = (d: Details) => d.aside && [d.aside.name, plain(d.aside.shown)];
    expect(off(details(item({ ...line, per100: { kcal: "900" } })))).toEqual([
      "Panino",
      "900 kcal",
    ]);
    expect(off(details(item({ ...line, per100: { kcal: "900" } }, "2")))).toEqual([
      "Panino",
      "1.800 kcal",
    ]);
    expect(off(details(item({ ...line, per100: { protein: "20" } })))).toEqual([
      "Panino",
      "",
    ]);
    expect(off(details(item({ ...line, per100: {} })))).toBeUndefined();
    expect(off(details(item("{")))).toBeUndefined();
    // never one more tile among its values
    expect(details(item({ ...line, per100: {} })).stats).toEqual([]);
  });
  it("its name is typed with foods in its place", async () => {
    const d = details(item({ ...line, per100: { kcal: "900" } }));
    const save = vi.fn(() => Promise.resolve(null));
    const b = mealEstimateBox({ details: d }, save, save);
    await b!.onRename!("Cena");
    expect(save).toHaveBeenCalledWith("stima:name", "Nome del pasto", "Cena");
    expect(b!.save).toBeUndefined();
  });
});
