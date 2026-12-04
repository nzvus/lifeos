// The stati row's words (change 2026-12-04-stato round 3, W-84, Q-325 (a)): one parte edibile named
// by its refuse, and what each stato changes said in a sentence.
import { describe, expect, it } from "vitest";
import { preparazioniFor, STATI, statiFor, touches } from "@/core/food/states";
import { factorsBy } from "@lifeos/kit";
import {
  changesOf,
  keepingTap,
  tileTouches,
  keepingTiles,
  statiTiles,
  type StatiOf,
} from "./stati-row";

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
  it("a cibo's own box (Q-336 (a)): each stato alone, one at a time, no parte edibile", () => {
    const st: StatiOf = {
      start: "crudo",
      guessed: false,
      options: [
        ...preparazioniFor("tubers", 83).map((s) => opt(s, "tubers")),
        ...STATI.filter((s) => s.key === "lessato" || s.key === "inFrigo").map((s) =>
          opt(s, "tubers"),
        ),
      ],
    };
    let now: readonly string[] = [];
    const t = statiTiles("Patate", st, ["lessato"], (on) => (now = on), true);
    // In frigo shown alone too: on the cibo it is a lens, not a pick
    expect(t.options.map((o) => o.key)).toEqual(["lessato", "inFrigo"]);
    t.onToggle("inFrigo");
    expect(now).toEqual(["inFrigo"]);
    t.onToggle("lessato");
    expect(now).toEqual([]);
  });
});

describe("the factors in the micro columns (Q-334 A)", () => {
  const opt = (key: string, touches: { key: string; kept: number; band?: string }[]) => ({
    key,
    label: key,
    group: key,
    drawing: key,
    touches: touches.map((t) => ({ ...t, family: "vit" as const })),
  });
  const options = [
    opt("lessato", [
      { key: "vitC", kept: 75, band: "0,25–0,75" },
      { key: "weight", kept: 93 },
    ]),
    opt("scaldato", [{ key: "vitC", kept: 95 }]),
  ];
  it("one stato: its factor and band; the weight is not a micro", () => {
    expect(factorsBy(options, ["lessato"])).toEqual({
      vitC: { kept: 75, band: "0,25–0,75" },
    });
  });
  it("two stati on one micro: the product of their shares, no single band", () => {
    expect(factorsBy(options, ["lessato", "scaldato"])).toEqual({ vitC: { kept: 71.3 } });
  });
  it("his own over it, marked", () => {
    expect(factorsBy(options, ["lessato"], { vitC: 60 })).toEqual({
      vitC: { kept: 60, own: true, band: "0,25–0,75" },
    });
  });
});

describe("a pasto's keeping row (stato §29, W-88 (3), PAT-113)", () => {
  const of = (group: string): StatiOf => ({
    start: "crudo",
    guessed: false,
    options: statiFor(group, "crudo").map((s) => opt(s, group)),
  });
  const line = (label: string, group: string, on: readonly string[]) => ({
    lineId: label,
    label,
    st: of(group),
    saved: on,
    save: async () => null,
    on,
  });

  it("names the righe a takeable stato goes on; the rest dimmed, saying what comes first (Q-343 (a))", () => {
    const lines = [line("Patate", "tubers", ["lessato"]), line("Pomodori", "veg", [])];
    const t = keepingTiles("Pranzo", lines)!;
    // Scaldato needs a conservazione first (the chain); raw Pomodori take neither
    expect(t.options.map((o) => [o.key, !!o.off])).toEqual([
      ["inFrigo", false],
      ["scaldato", true],
    ]);
    expect(t.options[0]!.about!.what).toMatch(/^Vale per Patate\. Cotto, poi/);
    expect(t.options[1]!.about!.what).toBe("Prima scegli In frigo o In freezer.");
    expect(t.value).toEqual([]);
  });

  it("is shown on a pasto with nothing cooked, every tile dimmed (Q-343 (a), PAT-113)", () => {
    const t = keepingTiles("Pranzo", [line("Patate", "tubers", [])])!;
    expect(t.options.length).toBeGreaterThan(0);
    expect(t.options.every((o) => o.off)).toBe(true);
    expect(t.options[0]!.about!.what).toBe("Prima scegli una cottura su una riga.");
    expect(t.options.every((o) => o.voto === undefined)).toBe(true);
  });

  it("a tap sets it on each riga that can take it, a second clears it there (totals = parts)", () => {
    const lines = [line("Patate", "tubers", ["lessato"]), line("Pomodori", "veg", [])];
    const set = keepingTap(lines, "inFrigo");
    expect(set.map((n) => [n.line.label, n.on])).toEqual([
      ["Patate", ["lessato", "inFrigo"]],
    ]);
    const after = [line("Patate", "tubers", ["lessato", "inFrigo"]), lines[1]!];
    const t = keepingTiles("Pranzo", after)!;
    expect(t.value).toEqual(["inFrigo"]);
    expect(t.options.filter((o) => !o.off).map((o) => o.key)).toEqual([
      "inFrigo",
      "scaldato",
    ]);
    // off: Scaldato goes with it (no conservazione, no warming of a fresh cottura)
    expect(keepingTap(after, "inFrigo").map((n) => n.on)).toEqual([["lessato"]]);
  });

  it("is on only when every riga that can take it has it", () => {
    const lines = [
      line("Patate", "tubers", ["lessato", "inFrigo"]),
      line("Riso", "grains_refined", ["lessato"]),
    ];
    const t = keepingTiles("Pranzo", lines)!;
    expect(t.value).toEqual([]);
    expect(keepingTap(lines, "inFrigo").map((n) => n.line.label)).toEqual(["Riso"]);
  });
});

describe("one look for every stato (his 4 Dec «uniformali»)", () => {
  it("In frigo fills as the cotture do: the starch that stays starch, in the fibre's colour", () => {
    const frigo = STATI.find((s) => s.key === "inFrigo")!;
    expect(tileTouches(opt(frigo, "tubers"))).toEqual([
      { key: "resistant", family: "fibre", kept: 95.7 },
    ]);
  });
});
