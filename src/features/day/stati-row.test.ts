// The stati row's words (change 2026-12-04-stato round 3, W-84, Q-325 (a)): one parte edibile named
// by its refuse, and what each stato changes said in a sentence.
import { describe, expect, it } from "vitest";
import { preparazioniFor, STATI, touches } from "@/core/food/states";
import { changesOf, statiTiles, type StatiOf } from "./stati-row";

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
