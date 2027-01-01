// What a voto says of its two lines and of the other voto, and a macro's kind of its good stretch
// (PAT-115, W-154): each number the one the drawing was given, and no sign that is not there.
import { describe, expect, it } from "vitest";
import { kindSaid, scoreSaid } from "./line-says";
import { nutrientsL1, type NutrientsData } from "./nutrient-rows";

const plain = (s: string) => s.replace(/\u00a0/g, " ");
const said = (...of: Parameters<typeof scoreSaid>) => {
  const { title, text } = scoreSaid(...of);
  return title + ": " + text;
};
const lidl = {
  label: "Lidl",
  value: 60,
  scores: { density: 0.5, limits: 0.8, carbs: 1 },
};

describe("a criterion of an open voto (VIS-113)", () => {
  it("stands against both its lines, by its own voto", () => {
    expect(said({ score: 0.26 })).toBe(
      "Voto 26: 14 sotto «in parte», 40. 44 sotto «raggiunto», 70.",
    );
    expect(said({ score: 0.55 })).toBe(
      "Voto 55: 15 sopra «in parte», 40. 15 sotto «raggiunto», 70.",
    );
    expect(said({ score: 1 })).toBe(
      "Voto 100: 60 sopra «in parte», 40. 30 sopra «raggiunto», 70.",
    );
  });
  it("on a line it is that line's; just under it, it never reads as on it", () => {
    expect(said({ score: 0.7 })).toContain("Pari a: «raggiunto», 70.");
    expect(said({ score: 0.698 })).toBe(
      "Voto 69,8: 29,8 sopra «in parte», 40. 0,2 sotto «raggiunto», 70.",
    );
    expect(said({ score: 0.69999 })).toMatch(
      /^Voto 69,9:.* 0,1 sotto «raggiunto», 70\.$/,
    );
  });
  it("the other voto: higher where hatched, lower where edged, with its whole", () => {
    expect(said({ score: 0.26, k: "density" }, { other: lidl })).toBe(
      "Voto 26: 14 sotto «in parte», 40. 44 sotto «raggiunto», 70. 24 sotto «Lidl» (60 in tutto), qui 50.",
    );
    expect(said({ score: 1, k: "limits" }, { other: lidl })).toContain(
      "20 sopra «Lidl» (60 in tutto), qui 80.",
    );
  });
  it("says nothing of the other where nothing of it is drawn: the same, or not known", () => {
    expect(said({ score: 0.996, k: "carbs" }, { other: lidl })).not.toContain("Lidl");
    expect(said({ score: 0.5, k: "value" }, { other: lidl })).not.toContain("Lidl");
  });
  it("a drawing with the 70 alone says the 70 alone, by the column's name (VIS-43)", () => {
    expect(said({ score: 0.8 }, { name: "durata", lines: [70] })).toBe(
      "Durata 80: 10 sopra «raggiunto», 70.",
    );
  });
});

describe("a macro's kind with its good stretch marked (Q-258 (a))", () => {
  const fat = (parts: Record<string, number>, more = {}): NutrientsData => ({
    macros: [
      {
        key: "fat",
        v: 60,
        parts,
        partZones: {
          sfa: [
            { from: 0, level: "good" },
            { from: 22, level: "fair" },
          ],
          n3: [
            { from: 0, level: "bad" },
            { from: 1.5, level: "good" },
          ],
          pufa6: [
            { from: 0, level: "fair" },
            { from: 9, level: "good" },
            { from: 22, level: "fair" },
          ],
        },
        ...more,
      },
    ],
  });
  const kind = (d: NutrientsData, key: string) => {
    const k = nutrientsL1(d).macros[0]!.kinds.find((x) => x.key === key)!;
    const s = kindSaid(k);
    return s && plain(s.title + ": " + s.text);
  };
  it("a floor, a limit, a band", () => {
    const d = fat({ sfa: 25, n3: 0.8, pufa6: 12 });
    expect(kind(d, "n3")).toBe(
      "Omega-3 0,8 g: 0,7 sotto il fabbisogno del giorno, consigliato 1,5 g.",
    );
    expect(kind(d, "sfa")).toBe(
      "Saturi 25 g: 3 sopra il limite del giorno, consigliato 22 g.",
    );
    expect(kind(d, "pufa6")).toBe("Omega-6 12 g: Dentro la fascia consigliata, 9–22 g.");
    expect(kind(fat({ pufa6: 7 }), "pufa6")).toBe(
      "Omega-6 7 g: 2 sotto la fascia consigliata, 9–22 g.",
    );
  });
  it("some of the macro's kind not known: a floor, judged only where more changes nothing", () => {
    for (const d of [
      (p: Record<string, number>) => fat({ ...p, none: 6 }),
      (p: Record<string, number>) => fat(p, { atLeast: true }),
    ]) {
      expect(kind(d({ n3: 0.8 }), "n3")).toBe(
        "Omega-3 0,8 g: Il fabbisogno del giorno consigliato 1,5 g. È il minimo, di qualche cibo non si sa.",
      );
      expect(kind(d({ sfa: 10 }), "sfa")).not.toMatch(/sotto/);
      expect(kind(d({ sfa: 25 }), "sfa")).toContain("3 sopra il limite del giorno");
      expect(kind(d({ pufa6: 12 }), "pufa6")).not.toMatch(/Dentro/);
      expect(kind(d({ n3: 2 }), "n3")).toContain("0,5 sopra il fabbisogno del giorno");
    }
  });
  it("its ticks are where they were, and a kind with none says nothing", () => {
    const [sfa, n3, pufa6] = ["sfa", "n3", "pufa6"].map(
      (k) =>
        nutrientsL1(fat({ sfa: 25, n3: 0.8, pufa6: 12, mufa: 20 })).macros[0]!.kinds.find(
          (x) => x.key === k,
        )!.marks.length,
    );
    expect([sfa, n3, pufa6]).toEqual([1, 1, 2]);
    expect(kind(fat({ mufa: 20 }), "mufa")).toBe(null);
  });
});
