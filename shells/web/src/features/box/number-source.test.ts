// Where a number comes from, in its open tile (MOD-12, VIS-23, PAT-13; the user's 26 Dec).
import { describe, expect, it } from "vitest";
import { numberSources } from "./number-source";

const of = numberSources(
  { kcal: null, fe: "ciqual", fibre_pectin: "typed:label", protein: "typed", na: "usda" },
  async (field, to) => field + "=" + to,
)!;

describe("a number's source (MOD-12)", () => {
  it("one word everywhere, the table by its name; none where it is not said", () => {
    const words = ["kcal", "micro:fe", "kind:fiber:pectin", "protein"].map(
      (k) => of(k)?.word,
    );
    expect(words).toEqual([undefined, "CIQUAL", "etichetta", "tuo"]);
  });

  it("three choices with their words, the one it is marked", () => {
    expect(of("micro:fe")!.choose!.options.map((o) => o.label)).toEqual([
      "etichetta",
      "tabella",
      "stima",
    ]);
    expect(of("micro:fe")!.choose!.options.every((o) => o.what)).toBe(true);
    const on = ["kcal", "micro:fe", "kind:fiber:pectin"].map((k) => of(k)!.choose!.value);
    expect(on).toEqual(["", "table", "label"]);
  });

  it("saves the catalog's field", async () => {
    expect(await of("kind:fiber:pectin")!.choose!.save("table")).toBe(
      "fibre_pectin=table",
    );
  });

  it("nothing for a number not its own, for sodium (the salt's), for a sum", () => {
    expect(of("micro:vitC")).toBeUndefined();
    expect(of("micro:na")).toBeUndefined();
    expect(numberSources(undefined)).toBeUndefined();
  });

  it("only the word where nothing saves it", () => {
    expect(numberSources({ fe: "label" })!("micro:fe")).toEqual({ word: "etichetta" });
  });
});
