// «Unisci» as it is drawn and told (W-286): the preview is the join the core makes (PA-06, RP-01), a
// name taken is said (PA-07), a marca's bin says its repeat stops (MA-14), a pair joined has its
// «Annulla» (IN-05).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("../../../../../packages/kit/src/test-react")).react,
}));
vi.mock("next/navigation", async (orig) => ({
  ...(await orig<object>()),
  useRouter: () => ({ refresh: () => {} }),
}));
const page = vi.hoisted(() => ({ said: [] as unknown[][] }));
vi.mock("@lifeos/kit", async (orig) => ({
  ...(await orig<object>()),
  sayPage: (...a: unknown[]) => page.said.push(a),
}));

import { draw, leave } from "../../../../../packages/kit/src/test-react";
import { refusedOf, useObjectVerbs } from "../objects/use-object-verbs";
import { TwinKey } from "./twin-answers";
import type { LibraryRow, MealWay } from "./library";
import { joined, useJoin } from "./way-of";

type Fn = (...a: unknown[]) => unknown;
const settled = () => new Promise((r) => setTimeout(r));
beforeEach(() => void (page.said.length = 0));
afterEach(() => leave());

const way = (name: string, of: object, values: object = {}, uses = 1) =>
  ({
    name,
    values,
    uses,
    meal: { id: name, estimate: false, ...of },
  }) as unknown as MealWay;
const foods = (...own: [string, number][]) => ({
  ingredients: { held: [], own: own.map(([key, quantity]) => ({ key, quantity })) },
});
const dish = (...ways: MealWay[]) =>
  ({
    ...{ key: ways[0]!.name, name: ways[0]!.name, values: ways[0]!.values },
    uses: ways.reduce((n, w) => n + w.uses!, 0),
    meal: { ...ways[0]!.meal, ...(ways.length > 1 ? { ways } : {}) },
  }) as unknown as LibraryRow;
const drawn = (r: LibraryRow, other: LibraryRow) => {
  const { row, on } = joined(r, other);
  return [on, row.meal!.ways!.map((w) => [w.name, w.uses, !!w.planned])];
};

describe("the dish drawn as it will be", () => {
  const plain = way("Gelato", foods(["milk", 200]));
  it("PA-06: each ricetta made as one of its own is that one, the others beside", () => {
    const other = dish(
      way("Gelato 2", foods(["milk", 200]), {}, 3),
      way("Noci", foods(["nuts", 30])),
    );
    expect(drawn(dish(plain), other)).toEqual([
      "Gelato",
      [
        ["Gelato", 4, true],
        ["Noci", 1, true],
      ],
    ]);
  });
  it("RP-01: two rough ones are one on the same numbers and weight; with none known, two", () => {
    const rough = (name: string, values: object) => way(name, { estimate: true }, values);
    const a = { kcal: 620, grams: 330 };
    const ways = (b: object) =>
      joined(dish(rough("A", a)), dish(rough("B", b))).row.meal!.ways!.length;
    expect([ways({ grams: 330, kcal: 620 }), ways({ ...a, grams: 300 })]).toEqual([1, 2]);
    expect(
      joined(dish(rough("A", {})), dish(rough("B", {}))).row.meal!.ways,
    ).toHaveLength(2);
    expect(
      joined(dish(way("A", foods())), dish(way("B", foods()))).row.meal!.ways,
    ).toHaveLength(2);
  });
});

it("PA-07: a name taken is said with the name", async () => {
  const say = vi.fn();
  const join = async () => ({ ok: false, refused: "name_taken", detail: "Alle noci" });
  const open = { id: "a", title: "Gelato", ways: 1 };
  const others = [{ id: "b", name: "Gelato 2", node: null, ways: 2 }];
  const keys = () =>
    draw(() =>
      useJoin({ meal: { join } } as never, say).actions(open, others),
    ) as unknown as {
      onClick: Fn;
      opened?: { props: { onPick: Fn } };
    }[];
  keys()[0]!.onClick();
  keys()[0]!.opened!.props.onPick(others[0]);
  keys()[0]!.onClick();
  await settled();
  expect(say).toHaveBeenCalledWith("Alle noci · Esiste già con questo nome");
  // with no name its words alone; what holds a thing is said as before
  expect(refusedOf({ refused: "name_taken" })).toBe("Esiste già con questo nome");
  expect(refusedOf({ refused: "held", detail: "Coppa" })).toContain("«Coppa»");
});

it("MA-14: a marca binned, its repeat said to stop", async () => {
  const bin = {
    brand: async () => ({ how: "archived", ids: ["b"], stops: true, undo: "t" }),
    pack: async () => ({ how: "deleted", ids: ["p"], undo: "t" }),
    back: async () => true,
  };
  const now = () => draw(() => useObjectVerbs({ brand: { bin } } as never));
  const text = () => JSON.stringify(now().toast);
  await now().bin!("brand", "b", "Lidl");
  expect(text()).toContain("Lidl · Archiviato · «Lidl» non si ripete più");
  await now().bin!("pack", "p", "500 g");
  expect(text()).toContain("500 g · Eliminato");
});

it("IN-05: two ingredienti joined from «Possibili doppioni»: told, with its «Annulla»", async () => {
  const revert = vi.fn(async () => ({ ok: true as const, undo: null }));
  const does = async () => ({ ok: true as const, undo: "token" });
  const key = draw(() =>
    TwinKey({ rank: "main", does, said: "Uniti", revert, children: "Uniscili" }),
  ) as unknown as { props: { does: Fn } };
  await key.props.does();
  const [text, back] = page.said.at(-1)! as [string, () => Promise<boolean>];
  expect(text).toBe("Uniti");
  expect(await back()).toBe(true);
  expect(revert).toHaveBeenCalledWith("token");
});
