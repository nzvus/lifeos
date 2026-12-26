// The source of a number reaches the micros' own rows in an open box, not only the picked measure's
// panel (MOD-12, PAT-13; 26 Dec: written and tested, seen on no screen).
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MealBox } from "./MealBox";
import { PlanBox } from "./PlanBox";
import type { NutrientsData } from "./nutrient-rows";
import { withSource, type SourceFor } from "./number-source";

const seen = vi.hoisted(() => [] as (SourceFor | undefined)[]);
vi.mock("./MicroSky", () => ({
  MicroSky: (p: { source?: SourceFor }) => {
    seen.push(p.source);
    return null;
  },
}));

const data = {
  kcal: { v: 320 },
  macros: [{ key: "protein", v: 12, t: null }],
  micros: {
    summary: "",
    groups: [
      {
        name: "Minerali",
        items: [{ key: "zn", name: "Zinco", v: 3, t: 11, unit: "mg" }],
      },
    ],
  },
} as unknown as NutrientsData;
const choose = {
  label: "Da dove viene",
  value: "label",
  options: [{ value: "label", label: "etichetta", what: "scritto sulla confezione." }],
  save: async () => null,
};
const from: SourceFor = (key) =>
  key === "micro:zn" ? { word: "etichetta", choose } : undefined;
const entry = { type: "food", title: "Mandorle" } as never;

describe("where a micro comes from, in a box just opened (MOD-12, PAT-13)", () => {
  const given = (box: React.ReactElement) => {
    seen.length = 0;
    renderToStaticMarkup(box);
    return seen.map((s) => s?.("micro:zn")?.choose?.value);
  };
  it("a cibo's or a marca's box hands its choices to the micros' rows", () => {
    const measured = { nutrients: withSource(data, from) };
    expect(given(<PlanBox entry={entry} startOpen misure={measured} />)).toEqual([
      "label",
    ]);
  });
  it("a typed pasto's too, and a rough food's of the day", () => {
    expect(
      given(
        <MealBox
          entry={entry}
          startOpen
          data={withSource(data, from)}
          slots={[]}
          actions={[]}
        />,
      ),
    ).toEqual(["label"]);
  });
  it("a sum hands none", () => {
    expect(
      given(<PlanBox entry={entry} startOpen misure={{ nutrients: data }} />),
    ).toEqual([undefined]);
  });
});
