// A line's own tile grows down to hold its choices (PAT-13, Q-697 (a)); a held whole's too: a
// pasto's ricette (Q-695 (a), PAT-103).
import "./testing/inside";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("./test-react")).react,
}));

import { ChoiceList } from "./ChoiceList";
import { IngredientTable, type IngredientRow } from "./IngredientTable";
import { PartLightContext } from "./part-light";
import { GrownPart } from "./GrownPart";
import type { Grown } from "./grown";
import { leave, onPage, page as browser, type El } from "./test-react";

beforeEach(() => void vi.stubGlobal("document", browser));
afterEach(() => {
  leave();
  vi.unstubAllGlobals();
  light.mockClear();
});

const row = (open: boolean, ways = true): IngredientRow => ({
  ...{ key: "a", line: "dish#0", name: "Porridge", amount: "× 1", value: 1, unit: "" },
  editable: true,
  held: { node: "Porridge · Mela", open: "Porridge", href: "/a", onOpen: went },
  ...(ways
    ? {
        metaChoose: {
          ...{ label: "Ricette di Porridge", value: "a", open },
          options: [
            { value: "a", label: "Mela", tint: "red" },
            { value: "b", label: "Noci", tint: "blue" },
          ],
          save: async () => null,
        },
      }
    : {}),
});
const went = vi.fn();
const light = vi.fn();
function table(r: IngredientRow) {
  let lit: string | null = null;
  light.mockImplementation((k: string | null) => void (lit = k));
  const page = onPage(() => (
    <PartLightContext.Provider value={{ lit, set: light }}>
      <IngredientTable
        words={{ add: "Aggiungi", edit: (n) => n, remove: "Togli" }}
        rows={[r]}
        onSet={() => {}}
        onRemove={() => {}}
      />
    </PartLightContext.Provider>
  ));
  const all = () => page.draw();
  const part = () => all().find((e) => e.type === GrownPart)?.props as { grown: Grown };
  /** A tap on the line's tile, `by` its class; the part goes up at once, as the browser plays it. */
  const tap = (by: string) => {
    const tile = all().find((e) => String(e.props["className"]).split(" ")[0] === by)!;
    const open = part();
    if (open) open.grown.leave.current = () => open.grown.set(null);
    (tile.props["onClick"] as () => void)();
  };
  const pick = () =>
    all().find((e) => String(e.props["className"]).startsWith("k-pick"))!.props as {
      onClick: () => void;
      children: unknown;
      "aria-expanded"?: boolean;
    };
  const list = () => all().find((e: El) => e.type === ChoiceList);
  return { pick, list, tap, all, part, lit: () => lit };
}

describe("a held line with its ricette", () => {
  it("just put in they are open, its row says the pasto alone; one tap shuts them, one opens them", () => {
    const t = table(row(true));
    expect(t.list()!.props).toMatchObject({
      row: true,
      door: { href: "/a", label: "Apri Porridge" },
    });
    expect(t.pick()).toMatchObject({ children: "Porridge", "aria-expanded": true });
    t.tap("k-pick");
    expect(t.list()).toBeUndefined();
    expect(t.pick()).toMatchObject({
      children: "Porridge · Mela",
      "aria-expanded": false,
    });
    t.tap("k-pick");
    expect(t.list()).toBeDefined();
    // it is no one piece of the bars: none goes dim
    expect(light).not.toHaveBeenCalled();
    expect(went).not.toHaveBeenCalled();
  });

  it("with none, a tap goes to it", () => {
    const t = table(row(false, false));
    t.pick().onClick();
    expect(went).toHaveBeenCalledOnce();
    expect(t.list()).toBeUndefined();
  });
});

describe("a food's line with its marche", () => {
  const oats: IngredientRow = {
    ...{ key: "oats", line: "oats#0", name: "Avena", meta: "Quaker", amount: "50 g" },
    ...{ value: 50, unit: "g", editable: true },
    metaChoose: {
      ...{ label: "Marca di Avena", value: "q" },
      options: [{ value: "q", label: "Quaker", tint: "red" }],
      save: async () => null,
    },
  };
  const name = (t: ReturnType<typeof table>) => {
    const p = t.all().find((e) => String(e.props["className"]).startsWith("k-iname"))!;
    return { open: p.props["aria-expanded"], lit: p.props["aria-pressed"] };
  };
  const metas = (t: ReturnType<typeof table>) =>
    t.all().filter((e) => e.props["className"] === "k-meta k-clip").length;

  it("the same tile grows, its marca said once; the same tap shuts it and puts its light out", () => {
    const t = table(oats);
    expect(metas(t)).toBe(1);
    t.tap("k-iname");
    expect(name(t)).toEqual({ open: true, lit: true });
    expect(t.list()!.props).toMatchObject({ row: true, label: "Marca di Avena" });
    expect(metas(t)).toBe(0);
    t.tap("k-iname");
    expect(name(t)).toEqual({ open: false, lit: false });
    expect(metas(t)).toBe(1);
  });

  it("shut by a tap elsewhere it stays lit, its bars still read; one tap opens it again", () => {
    const t = table(oats);
    t.tap("k-iname");
    t.part().grown.set(null);
    expect(name(t)).toEqual({ open: false, lit: true });
    t.tap("k-iname");
    expect(name(t)).toEqual({ open: true, lit: true });
  });

  it("an amount typed leaves it open, or the box would move under the field", () => {
    const t = table(oats);
    t.tap("k-iname");
    const at = (within: string) =>
      ({ closest: (s: string) => (s === within ? {} : null) }) as unknown as Element;
    expect(t.part().grown.spare!(at(".k-iqty.k-editable"))).toBe(true);
    expect(t.part().grown.spare!(at(".k-igo"))).toBe(false);
  });
});
