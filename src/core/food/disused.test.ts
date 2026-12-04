import { describe, expect, it } from "vitest";
import type { Life } from "../catalog/disused";
import { disusedFood } from "./disused";

const TODAY = "2026-12-04";
const OLD = "2026-09-29";
const never: Life = { uses: 0, last: null, made: OLD };
const food = (id: string, life = never, product?: string) => ({
  key: product ? id + ":" + product : id,
  foodId: id,
  life,
});
const pasto = (
  id: string,
  parts: string[],
  life = never,
  parents?: { id: string; k: number }[],
) => ({
  key: "recipe:" + id,
  recipeId: id,
  parts: parts.map((key) => ({ key, quantity: "100" })),
  life,
  ...(parents ? { parents } : {}),
});

describe("his disusati cibi and pasti (MOD-20, Q-300 (a))", () => {
  it("a cibo never used, made long ago, is disusato; one used often is not", () => {
    const often = { uses: 31, last: "2026-12-03", made: OLD };
    expect(disusedFood([food("cumino"), food("caffe", often)], [], TODAY)).toEqual(
      new Set(["cumino"]),
    );
  });

  it("a cibo used only through a marca is used: its life is its marche's too", () => {
    const viaBrand = { uses: 5, last: "2026-12-01", made: OLD };
    expect(
      disusedFood([food("tahina"), food("tahina", viaBrand, "lidl")], [], TODAY).size,
    ).toBe(0);
  });

  it("an ingredient of a live pasto is kept, by its id or its marca's key (W-65)", () => {
    const eaten = { uses: 9, last: "2026-12-01", made: OLD };
    const got = disusedFood(
      [food("melone"), food("panna"), food("cumino")],
      [pasto("gp", ["melone", "panna:latteria"], eaten)],
      TODAY,
    );
    expect(got).toEqual(new Set(["cumino"]));
  });

  it("a pasto never logged is disusato, unless it is a line of another (MOD-23)", () => {
    const eaten = { uses: 6, last: "2026-12-01", made: OLD };
    const got = disusedFood(
      [],
      [
        pasto("gp-melone", []),
        pasto("ragu", []),
        pasto("pure-e-ragu", [], eaten, [{ id: "ragu", k: 1 }]),
      ],
      TODAY,
    );
    expect(got).toEqual(new Set(["recipe:gp-melone"]));
  });

  it("what the caller keeps (a preferito) is never disusato", () => {
    expect(
      disusedFood([food("cumino")], [pasto("gp", [])], TODAY, ["cumino", "gp"]),
    ).toEqual(new Set());
  });

  it("a choice read without its life is left alone", () => {
    expect(disusedFood([{ key: "x", foodId: "x" }], [], TODAY).size).toBe(0);
  });
});
