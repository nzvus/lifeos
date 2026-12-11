// The stati row's words (change 2026-12-04-stato round 3, W-84, Q-325 (a)): one parte edibile named
// by its refuse, and what each stato changes said in a sentence.
import { describe, expect, it } from "vitest";
import { known, preparazioniFor, STATI, statiFor, touches } from "@/core/food/states";
import { factorsBy } from "@lifeos/kit";
import { changesOf, tileTouches, statiTiles, type StatiOf } from "./stati-row";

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
  it("the row is the chain's next step: the start locked, the other cotture folded, «nessun dato» (PAT-113; W-141 M1, M2; Q-416 (a))", () => {
    const st: StatiOf = {
      start: "surgelato",
      guessed: false,
      options: [
        ...statiFor("fruit", "surgelato").map((s) => ({
          ...opt(s, "fruit"),
          ...(known(s, "fruit") ? {} : { nodata: true as const }),
        })),
      ],
    };
    const keys = (on: readonly string[], lens = false) =>
      statiTiles("Lamponi surgelati", st, on, () => {}, lens).options.map((o) => o.key);
    const cotture = st.options.filter((o) => o.group === "cottura").map((o) => o.key);
    // nothing picked: the start first, then every cottura; no keeping before a cottura
    expect(keys([])).toEqual(["start", ...cotture]);
    expect(keys([], true)).toEqual(["start", ...cotture]);
    // a cottura on: the others fold away, keeping joins; warming after a keeping
    expect(keys(["inUmido"])).toEqual(["start", "inUmido", "inFrigo", "inFreezer"]);
    expect(keys(["inUmido", "inFrigo"])).toEqual([
      "start",
      "inUmido",
      "inFrigo",
      "inFreezer",
      "scaldato",
    ]);
    // the lens: one lit, the same fold
    expect(keys(["inFrigo"], true)).toEqual([
      "start",
      "inFrigo",
      "inFreezer",
      "scaldato",
    ]);
    const t = statiTiles("Lamponi surgelati", st, ["inUmido"], () => {});
    // the start: on by its lock, filled whole, never among the riga's saved stati
    expect(t.options[0]).toMatchObject({
      key: "start",
      label: "Surgelato",
      locked: true,
    });
    expect(t.value).toEqual(["inUmido"]);
    const frigo = t.options.find((o) => o.key === "inFrigo")!;
    expect(frigo.nodata).toBe(true);
    expect(frigo.about?.what).toMatch(/^Nessun dato/);
    // a raw cibo has no start tile (his W-84: never «Crudo»)
    const raw = statiTiles("Lamponi", { ...st, start: "crudo" }, [], () => {});
    expect(raw.options.map((o) => o.key)).not.toContain("start");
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

describe("keeping and warming are a riga's, never the pasto's (PAT-113, FD-96; his W-102, 6 Dec)", () => {
  const patate: StatiOf = {
    start: "crudo",
    guessed: false,
    options: STATI.filter((s) => "tubers" in s.kept).map((s) => opt(s, "tubers")),
  };
  const keys = (on: readonly string[]) =>
    statiTiles("Patate", patate, on, () => {}).options.map((o) => o.key);

  it("a riga's own row offers In frigo once it is cooked, Scaldato once it is kept", () => {
    expect(keys([])).not.toContain("inFrigo");
    expect(keys(["lessato"])).toContain("inFrigo");
    expect(keys(["lessato"])).not.toContain("scaldato");
    expect(keys(["lessato", "inFrigo"])).toContain("scaldato");
  });

  it("one tap changes one riga: its own pick, nothing else", () => {
    let next: readonly string[] = [];
    statiTiles("Patate", patate, ["lessato"], (on) => (next = on)).onToggle("inFrigo");
    expect(next).toEqual(["lessato", "inFrigo"]);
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
