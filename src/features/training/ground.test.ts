import { describe, expect, it } from "vitest";
import type { CubeData } from "@lifeos/kit";
import type { SeriePart } from "./done-set";
import { readGround } from "./ground";

const part = (key: string, name: string): CubeData["parts"][number] => ({
  key,
  name,
  groups: ["dorsali"],
  hue: "back",
  sets: [{ work: 440, label: "11 × 40 kg", load: "40", reps: 11, restS: 60 }],
  plan: [{ work: 480, label: "12 × 40 kg", load: "40", reps: 12 }],
  last: [{ work: 400, label: "10 × 40 kg", load: "40", reps: 10 }],
  over: [],
});
const cube = (...parts: CubeData["parts"]) =>
  ({
    parts,
    groups: [{ name: "dorsali", sets: 4, band: [10, 20] }],
    sessions: [{ work: 3000 }, { work: 440, today: true, parts: {} }],
    words: { done: "fatto", plan: "previsto", last: "l'ultima volta" },
  }) as unknown as CubeData;
const serie = (entryId: string): SeriePart => ({
  entryId,
  of: {},
  unilateral: false,
  skipped: false,
  trend: null,
  stepKg: 2.5,
  restS: 90,
  sets: [],
});
const pauses = { warmupRestS: 45, transitionS: 90 };

/** One look for a sessione and an esercizio, in the Elenco too (W-129 (24), Q-422 (a)). */
describe("a read sessione as the gym draws it (W-129 (24), PAT-63)", () => {
  it("an esercizio's own sessione is the gym's card alone: one part, no chips", () => {
    const g = readGround(
      { cube: cube(part("a:0", "Lat pulldown")), serie: { "a:0": serie("e1") }, pauses },
      "Lat pulldown",
      0,
      () => {},
    )!;
    expect(g.chips).toBeUndefined();
    expect(g.card.serie!.bars.length).toBeGreaterThan(0);
    // read only: no serie lit, no tiles to change one
    expect(g.card.serie!.lit).toBe(-1);
    expect(g.steps).toBeUndefined();
  });

  it("an esercizio alone has no change of esercizio before its first serie; among others it has (Q-435 (a))", () => {
    const waited = {
      ...serie("e1"),
      sets: [{ restBeforeS: 140 }],
    } as unknown as SeriePart;
    const one = readGround(
      { cube: cube(part("a:0", "Lat pulldown")), serie: { "a:0": waited }, pauses },
      "Lat pulldown",
      0,
      () => {},
    )!;
    expect(one.card.serie!.bars[0]!.gap).toBeUndefined();
    const two = readGround(
      {
        cube: cube(part("a:0", "Lat pulldown"), part("b:1", "Pulley row")),
        serie: { "a:0": waited, "b:1": serie("e2") },
        pauses,
      },
      "Pull",
      0,
      () => {},
    )!;
    expect(two.card.serie!.bars[0]!.gap).toBeDefined();
  });

  it("a scheda's sessione has a chip an esercizio, the one shown lit, a tap shows another", () => {
    const v = {
      cube: cube(part("a:0", "Lat pulldown"), part("b:1", "Pulley row")),
      serie: { "a:0": serie("e1"), "b:1": serie("e2") },
      pauses,
    };
    const picked: number[] = [];
    const g = readGround(v, "Pull", 1, (i) => picked.push(i))!;
    expect(g.chips!.chips.map((c) => c.name)).toEqual(["Lat pulldown", "Pulley row"]);
    expect(g.chips!.lit).toBe("b:1");
    g.chips!.pick("a:0");
    expect(picked).toEqual([0]);
    // past the end (a sessione picked with fewer esercizi): its last one
    expect(readGround(v, "Pull", 7, () => {})!.chips!.lit).toBe("b:1");
  });

  it("with an esercizio's serie not read there is no ground: the box keeps its words", () => {
    const v = { cube: cube(part("a:0", "Lat pulldown")), serie: {}, pauses };
    expect(readGround(v, "Pull", 0, () => {})).toBeNull();
  });
});
