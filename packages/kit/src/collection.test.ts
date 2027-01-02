import { describe, expect, it } from "vitest";
import { capOf, collect, firstWay, matchOf, type CollectionRow } from "./collection";

const rows: CollectionRow[] = [
  {
    id: "a",
    name: "Broccoli",
    type: "food",
    uses: 9,
    near: 1,
    days: 6,
    values: { kcal: 34 },
  },
  {
    id: "b",
    name: "Porridge",
    type: "recipe",
    uses: 30,
    near: 20,
    days: 25,
    values: { kcal: 380 },
  },
  {
    id: "c",
    name: "Avena",
    type: "food",
    uses: 30,
    near: 2,
    days: 25,
    values: { kcal: null },
  },
  {
    id: "d",
    name: "Caffè",
    type: "food",
    uses: 2,
    fav: 0,
    words: ["espresso"],
    values: {},
  },
  {
    id: "e",
    name: "Mela",
    type: "food",
    chips: ["in casa"],
    uses: 0,
    values: { kcal: 52 },
  },
];
const ids = (r: readonly CollectionRow[]) => r.map((x) => x.id).join("");

describe("collection: one engine for every list of his things (MOD-66)", () => {
  it("PAT-42: each key both ways, a row with no value last whatever the way", () => {
    expect(ids(collect(rows, { sort: "kcal" }))).toBe("beacd");
    expect(ids(collect(rows, { sort: "kcal", way: "up" }))).toBe("aebcd");
    expect(ids(collect(rows, { sort: "use" }))).toBe("cbade");
    expect(ids(collect(rows, { sort: "use", way: "up" }))).toBe("edacb");
    expect(ids(collect(rows, { sort: "name" }))).toBe("cadeb");
    expect(ids(collect(rows, { sort: "name", way: "down" }))).toBe("bedac");
    expect(firstWay("name")).toBe("up");
    expect(firstWay("kcal")).toBe("down");
  });

  it("MOD-67: «Adesso» puts the preferiti first, then the days near now, then the days at all", () => {
    expect(ids(collect(rows, { sort: "adesso" }))).toBe("dbcae");
    expect(ids(collect(rows, { sort: "fav" }))).toBe("dcbae"); // fav, then uses
  });

  it("PAT-41: one matcher — accents, a typo from four letters, the other declared fields", () => {
    expect(ids(collect(rows, { query: "caffe", sort: "use" }))).toBe("d");
    expect(ids(collect(rows, { query: "brocoli", sort: "use" }))).toBe("a");
    expect(ids(collect(rows, { query: "espresso", sort: "use" }))).toBe("d");
    expect(matchOf("Mela", rows[4]!)).toBe(4); // the name typed exactly comes first
    expect(matchOf("", rows[0]!)).toBe(1);
  });

  it("ACT-48: the chips on filter by type or by the row's own chips", () => {
    expect(ids(collect(rows, { chips: ["recipe"], sort: "use" }))).toBe("b");
    expect(ids(collect(rows, { chips: ["food", "in casa"], sort: "use" }))).toBe("e");
  });

  it("PAT-110: a chip's rows set apart are out until it is on or the search names them", () => {
    const old: CollectionRow[] = [
      ...rows,
      {
        id: "f",
        name: "Cumino",
        type: "food",
        chips: ["old"],
        words: ["spezia"],
        uses: 0,
      },
    ];
    const apart = ["old"];
    // off: out of the list, whatever the other chips
    expect(ids(collect(old, { sort: "name", apart }))).toBe("cadeb");
    expect(ids(collect(old, { chips: ["food"], sort: "name", apart }))).toBe("cade");
    // on: only they are shown
    expect(ids(collect(old, { chips: ["old"], sort: "name", apart }))).toBe("f");
    // the search finds it by its name (accents and a typo as everywhere), not by its other words
    expect(ids(collect(old, { query: "cum", sort: "name", apart }))).toBe("f");
    expect(ids(collect(old, { query: "cumimo", sort: "name", apart }))).toBe("f");
    expect(ids(collect(old, { query: "spezia", sort: "name", apart }))).toBe("");
    // a list that sets nothing apart shows it as any row
    expect(ids(collect(old, { sort: "name" }))).toBe("cadfeb");
  });

  it("PAT-40: 10 then «+10» down, 6 then «+n» along (W-58, Q-267 (a))", () => {
    expect(capOf(25, 0)).toEqual({ shown: 10, rest: 15, next: 10 });
    expect(capOf(9, 0, "side")).toEqual({ shown: 6, rest: 3, next: 3 });
    expect(capOf(7, 0, "side")).toEqual({ shown: 7, rest: 0, next: 0 });
  });
});
