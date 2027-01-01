// A held whole with choices of its own: a pasto's ricette under its line (Q-695 (a), PAT-103).
import "./testing/inside";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("./test-react")).react,
}));

import { ChoiceList } from "./ChoiceList";
import { IngredientTable, type IngredientRow } from "./IngredientTable";
import { PartLightContext } from "./part-light";
import { leave, onPage, type El } from "./test-react";

afterEach(leave);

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
  const page = onPage(() => (
    <PartLightContext.Provider value={{ lit: null, set: light }}>
      <IngredientTable
        words={{ add: "Aggiungi", edit: (n) => n, remove: "Togli" }}
        rows={[r]}
        onSet={() => {}}
        onRemove={() => {}}
      />
    </PartLightContext.Provider>
  ));
  const all = () => page.draw();
  const pick = () =>
    all().find((e) => e.props["className"] === "k-pick")!.props as {
      onClick: () => void;
      children: unknown;
      "aria-expanded"?: boolean;
    };
  const list = () => all().find((e: El) => e.type === ChoiceList);
  return { pick, list };
}

describe("a held line with its ricette", () => {
  it("just put in they are open, its row says the pasto alone; one tap shuts them, one opens them", () => {
    const t = table(row(true));
    expect(t.list()!.props).toMatchObject({
      row: true,
      door: { href: "/a", label: "Apri Porridge" },
    });
    expect(t.pick()).toMatchObject({ children: "Porridge", "aria-expanded": true });
    t.pick().onClick();
    expect(t.list()).toBeUndefined();
    expect(t.pick()).toMatchObject({
      children: "Porridge · Mela",
      "aria-expanded": false,
    });
    t.pick().onClick();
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
