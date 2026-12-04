// The stati row's words (change 2026-12-04-stato round 3, W-84, Q-325 (a)): one parte edibile named
// by its refuse, and what each stato changes said in a sentence.
import { describe, expect, it } from "vitest";
import { preparazioniFor, STATI, touches } from "@/core/food/states";
import { changesOf, factorsOf, statiTiles, type StatiOf } from "./stati-row";

const lessato = STATI.find((s) => s.key === "lessato")!;
const opt = (s: typeof lessato, group: string) => ({
  key: s.key,
  group: s.group,
  from: s.from,
  ...(s.refuse ? { refuse: s.refuse } : {}),
  touches: touches(s, group),
  source: s.source,
});

describe("stati row", () => {
  it("says what a cottura changes per 100 g as bought: each micro lost, and the water", () => {
    const t = changesOf(opt(lessato, "meat"));
    expect(t).toContain("A −25 %");
    expect(t).toContain("acqua −24 g"); // CREA Tabella C, meat lessato 76 g
  });

  it("says the parte edibile as the share counted, named by the refuse", () => {
    const peel = preparazioniFor("tubers", 83)[0]!;
    expect(changesOf(opt(peel, "tubers"))).toBe(
      "Conta solo la parte edibile: 83 % di quel che pesi, in ogni valore.",
    );
    const st: StatiOf = {
      start: "crudo",
      guessed: false,
      options: [opt(preparazioniFor("meat", 84)[0]!, "meat")],
    };
    const p = statiTiles("Costata", st, [], () => {});
    expect(p.options[0]).toMatchObject({
      key: "parteEdibile",
      label: "Senza osso",
      drawing: "senzaOsso",
    });
  });
});

describe("the factors in place (Q-330 (a), stato §22)", () => {
  const o = {
    key: "lessato" as const,
    group: "cottura" as const,
    from: ["crudo" as const],
    touches: [
      { field: "vitC" as const, kept: 75, band: { lo: 25, hi: 75, n: 7 } },
      { field: "ca" as const, kept: 95, band: { lo: 95, hi: 95, n: 7 } },
      { field: "weight" as const, kept: 93 },
    ],
    moves: [{ field: "kcal" as const, by: -1.5 }],
  };
  const save = async () => null;
  it("each value: the factor, the band under it (one value: how many foods), the derived read-only", () => {
    const f = factorsOf(o, {}, save);
    expect(f.map((x) => [x.label, x.shown, x.note, !!x.edit])).toEqual([
      ["C", "×0,75", "0,25–0,75", true],
      ["Ca", "×0,95", "7 cibi", true],
      ["Peso", "×0,93", "CREA, mediana", true],
      ["kcal", "−1,5", "2 a grammo", false],
    ]);
    expect(f[0]!.edit!.value).toBe(0.75);
  });
  it("his own factor shows with the source's beside it", () => {
    const [c] = factorsOf(o, { "lessato:vitC": 60 }, save);
    expect([c!.shown, c!.note]).toEqual(["×0,60", "tuo · fonte ×0,75"]);
  });
});
