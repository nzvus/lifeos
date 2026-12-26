// A marca only previewed from a barcode is not written yet: no key of it writes (Q-464 (P1)).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import type { withSource } from "@lifeos/kit";

type SourcedData = ReturnType<typeof withSource>;
type Own = { misure?: { nutrients?: SourcedData } };
type Variant = { slots: readonly unknown[]; children: { own: Record<string, Own> } };
const drawn = vi.hoisted(() => ({ variants: [] as unknown[] }));
vi.mock("@lifeos/kit", async (actual) => ({
  ...(await actual<typeof import("@lifeos/kit")>()),
  PlanBox: (p: { variants?: unknown[] }) => ((drawn.variants = p.variants ?? []), null),
}));

const data = { kcal: { v: 97 }, macros: [], sources: { zn: "ciqual" } };
const pack = { id: "k", name: "500 g", size: 500 };
const brand = {
  key: "f:b",
  id: "b",
  name: "Orto",
  values: {},
  perKg: null,
  packs: [pack],
};
const at = vi.hoisted(() => ({ newBrand: false, newPack: false, mine: false }));
vi.mock("./code-preview", () => ({
  useCodePreview: () => ({
    on: true,
    keep: [],
    leave: () => {},
    products: [brand],
    view: () => ({ food: { data }, products: at.mine ? { "f:b": { data } } : {} }),
    picked: "f:b",
    isNew: () => at.newBrand,
    isNewPack: () => at.newPack,
    marks: null,
    toggle: () => {},
  }),
}));

const onSource = vi.fn(async () => null);
/** Every «from» the marca's part of the box holds, asked for its zinc's choices. */
async function choices(of: "brand" | "pack" = "brand") {
  const { FoodPlanBox } = await import("./boxes");
  const r = {
    key: "f",
    foodId: "f",
    name: "Yogurt",
    values: {},
    products: [brand],
    food: {},
  };
  renderToStaticMarkup(
    createElement(FoodPlanBox, {
      r: r as never,
      entry: { fam: "food", title: "Yogurt" } as never,
      value: () => null,
      actions: [],
      onSource,
    }),
  );
  const found: unknown[] = [];
  const walk = (x: unknown) => {
    if (!x || typeof x !== "object") return;
    const from = (x as SourcedData).from;
    if (typeof from === "function") found.push(from("micro:zn")?.choose?.save);
    for (const [k, v] of Object.entries(x))
      // a half draws its panel when asked
      if (k === "panel") walk((v as (of: string) => { props: object })("protein").props);
      else if (k !== "_owner") walk(v);
  };
  const [v] = drawn.variants as Variant[];
  walk(of === "pack" ? v!.children.own : v);
  return found;
}
beforeEach(() => Object.assign(at, { newBrand: false, newPack: false, mine: false }));

it("a marca previewed says its sources, and none can be picked", async () => {
  at.newBrand = at.newPack = true;
  const saves = await choices();
  expect(saves.length).toBeGreaterThan(0);
  expect(saves.filter(Boolean)).toEqual([]);
});

it("a confezione previewed on a marca that is there writes nothing on it", async () => {
  at.mine = at.newPack = true;
  const saves = await choices("pack");
  // its measures and its half
  expect(saves).toHaveLength(2);
  expect(saves.filter(Boolean)).toEqual([]);
});

it("a marca that is there picks its own, never the cibo's", async () => {
  at.mine = true;
  const saves = (await choices()).filter(Boolean) as ((to: string) => Promise<unknown>)[];
  expect(saves.length).toBeGreaterThan(0);
  await Promise.all(saves.map((save) => save("label")));
  for (const [id] of onSource.mock.calls as unknown as [string][]) expect(id).toBe("b");
});
