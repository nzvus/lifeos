// The preps row's words (change 2026-12-04-stato round 3, W-84, Q-325 (a)): one part edibile named
// by its refuse, and what each prep changes said in a sentence.
import { describe, expect, it } from "vitest";
import {
  known,
  preparationsFor,
  PREPS,
  prepsFor,
  touches,
} from "@lifeos/core/food/states";
import { factorsBy } from "@lifeos/kit";
import { changesOf, RICETTA, tileTouches, prepsTiles, type PrepsOf } from "./preps-row";

const boiled = PREPS.find((s) => s.key === "lessato")!;
const opt = (s: typeof boiled, group: string) => ({
  key: s.key,
  group: s.group,
  from: s.from,
  ...(s.refuse ? { refuse: s.refuse } : {}),
  touches: touches(s, group),
  source: s.source,
});

describe("stati row", () => {
  it("says what a cottura changes per 100 g as bought: each micro lost, and the water", () => {
    const t = changesOf(opt(boiled, "meat"));
    expect(t).toContain("A −25 %");
    expect(t).toContain("acqua −24 g"); // CREA Tabella C, meat boiled 76 g
  });

  it("says the parte edibile as the share counted, named by the refuse", () => {
    const peel = preparationsFor("tubers", 83)[0]!;
    expect(changesOf(opt(peel, "tubers"))).toBe(
      "Conta solo la parte edibile: 83 % di quel che pesi, in ogni valore.",
    );
    const st: PrepsOf = {
      start: "crudo",
      guessed: false,
      options: [opt(preparationsFor("meat", 84)[0]!, "meat")],
    };
    const p = prepsTiles("Costata", st, [], () => {});
    expect(p.options[0]).toMatchObject({
      key: "parteEdibile",
      label: "Senza osso",
      drawing: "senzaOsso",
    });
  });
  it("the row is the chain's next step: the start locked, the other cotture folded, «nessun dato» (PAT-113; W-141 M1, M2; Q-416 (a))", () => {
    const st: PrepsOf = {
      start: "surgelato",
      guessed: false,
      options: [
        ...prepsFor("fruit", "surgelato").map((s) => ({
          ...opt(s, "fruit"),
          ...(known(s, "fruit") ? {} : { nodata: true as const }),
        })),
      ],
    };
    const keys = (on: readonly string[], lens = false) =>
      prepsTiles("Lamponi surgelati", st, on, () => {}, lens).options.map((o) => o.key);
    const cookings = st.options.filter((o) => o.group === "cottura").map((o) => o.key);
    // nothing picked: the start first, then every cottura; no keeping before a cottura
    expect(keys([])).toEqual(["start", ...cookings]);
    expect(keys([], true)).toEqual(["start", ...cookings]);
    // a cottura on: the others fold away, keeping joins; warming after a keeping
    expect(keys(["inUmido"])).toEqual(["start", "inUmido", "inFrigo", "inFreezer"]);
    expect(keys(["inUmido", "inFrigo"])).toEqual([
      "start",
      "inUmido",
      "inFrigo",
      "inFreezer",
      "scaldato",
    ]);
    // a saved meal's line (Q-456 (a): each kind one home): the cookings only, all in view (no
    // fold: one tap changes it), no keeping after one; a keeping saved before stays, lit, and
    // is not offered again once off
    const ricetta = (on: readonly string[]) =>
      prepsTiles(
        "Lamponi surgelati",
        st,
        on,
        () => {},
        false,
        undefined,
        RICETTA,
      ).options.map((o) => o.key);
    expect(ricetta([])).toEqual(["start", ...cookings]);
    expect(ricetta(["inUmido"])).toEqual(["start", ...cookings]);
    // with a keeping saved before the squares pass seven: the fold, as on a day
    expect(ricetta(["inUmido", "inFrigo", "scaldato"])).toEqual([
      "start",
      "inUmido",
      "inFrigo",
      "scaldato",
    ]);
    // more squares than a line's row holds at 320 (a meat's seven cookings and its bone): the fold
    const meat: PrepsOf = {
      start: "crudo",
      guessed: false,
      options: [
        opt(preparationsFor("meat", 84)[0]!, "meat"),
        ...prepsFor("meat", "crudo").map((s) => opt(s, "meat")),
      ],
    };
    expect(
      prepsTiles(
        "Costata",
        meat,
        ["alVapore"],
        () => {},
        false,
        undefined,
        RICETTA,
      ).options.map((o) => o.key),
    ).toEqual(["parteEdibile", "alVapore"]);
    // the lens: one lit, the same fold
    expect(keys(["inFrigo"], true)).toEqual([
      "start",
      "inFrigo",
      "inFreezer",
      "scaldato",
    ]);
    const t = prepsTiles("Lamponi surgelati", st, ["inUmido"], () => {});
    // the start: on by its lock, filled whole, never among the line's saved preps
    expect(t.options[0]).toMatchObject({
      key: "start",
      label: "Surgelato",
      locked: true,
    });
    expect(t.value).toEqual(["inUmido"]);
    const fridge = t.options.find((o) => o.key === "inFrigo")!;
    expect(fridge.nodata).toBe(true);
    expect(fridge.about?.what).toMatch(/^Nessun dato/);
    // a raw food has no start tile (his W-84: never «Crudo»)
    const raw = prepsTiles("Lamponi", { ...st, start: "crudo" }, [], () => {});
    expect(raw.options.map((o) => o.key)).not.toContain("start");
  });

  it("a cibo's own box (Q-336 (a)): each stato alone, one at a time, no parte edibile", () => {
    const st: PrepsOf = {
      start: "crudo",
      guessed: false,
      options: [
        ...preparationsFor("tubers", 83).map((s) => opt(s, "tubers")),
        ...PREPS.filter((s) => s.key === "lessato" || s.key === "inFrigo").map((s) =>
          opt(s, "tubers"),
        ),
      ],
    };
    let now: readonly string[] = [];
    const t = prepsTiles("Patate", st, ["lessato"], (on) => (now = on), true);
    // In fridge shown alone too: on the food it is a lens, not a pick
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
  const potatoes: PrepsOf = {
    start: "crudo",
    guessed: false,
    options: PREPS.filter((s) => "tubers" in s.kept).map((s) => opt(s, "tubers")),
  };
  const keys = (on: readonly string[]) =>
    prepsTiles("Patate", potatoes, on, () => {}).options.map((o) => o.key);

  it("a riga's own row offers In frigo once it is cooked, Scaldato once it is kept", () => {
    expect(keys([])).not.toContain("inFrigo");
    expect(keys(["lessato"])).toContain("inFrigo");
    expect(keys(["lessato"])).not.toContain("scaldato");
    expect(keys(["lessato", "inFrigo"])).toContain("scaldato");
  });

  it("one tap changes one riga: its own pick, nothing else", () => {
    let next: readonly string[] = [];
    prepsTiles("Patate", potatoes, ["lessato"], (on) => (next = on)).onToggle("inFrigo");
    expect(next).toEqual(["lessato", "inFrigo"]);
  });
});

describe("one look for every stato (his 4 Dec «uniformali»)", () => {
  it("In frigo fills as the cotture do: the starch that stays starch, in the fibre's colour", () => {
    const fridge = PREPS.find((s) => s.key === "inFrigo")!;
    expect(tileTouches(opt(fridge, "tubers"))).toEqual([
      { key: "resistant", family: "fibre", kept: 95.7 },
    ]);
  });
});

describe("what a cibo's own box sets on its row (PAT-113, FD-96; his W-141 M2, M3; W-165, W-166)", () => {
  const veg = prepsFor("veg", "surgelato").map((s) => opt(s, "veg"));
  const st = (over: Partial<PrepsOf> = {}): PrepsOf => ({
    start: "surgelato",
    guessed: false,
    options: veg,
    ...over,
  });

  it("the lock, held, opens what it is when bought as three chips; a tap sets one on or off", () => {
    const said: string[][] = [];
    const p = prepsTiles("Spinaci surgelati", st(), [], () => {}, true, {
      buy: (m) => said.push([...m]),
    });
    const lock = p.options[0]!;
    expect(lock).toMatchObject({ key: "start", locked: true, label: "Surgelato" });
    expect(lock.chips?.options.map((o) => [o.label, o.on])).toEqual([
      ["Secco", false],
      ["Surgelato", true],
      ["Già cotto", false],
    ]);
    expect(lock.about?.what.startsWith("È come lo compri")).toBe(true);
    lock.chips!.set(["surgelato", "giàCotto"]);
    lock.chips!.set([]);
    expect(said).toEqual([["surgelato", "giàCotto"], []]);
  });

  it("bought cooked and frozen (his W-166): two locked tiles, on a riga too", () => {
    const two = st({ start: "giàCotto", bought: ["surgelato", "giàCotto"] });
    const line = prepsTiles("Minestrone surgelato", two, [], () => {});
    expect(line.options.slice(0, 2).map((o) => [o.label, o.locked])).toEqual([
      ["Surgelato", true],
      ["Già cotto", true],
    ]);
    expect(line.options[0]!.chips).toBeUndefined();
  });

  it("bought raw: no «Crudo» tile on a riga (his W-84); in its own box only the lock that is held", () => {
    const raw = st({ start: "crudo" });
    expect(prepsTiles("Spinaci", raw, [], () => {}).options[0]!.key).not.toBe("start");
    const lens = prepsTiles("Spinaci", raw, [], () => {}, true, { buy: () => {} });
    expect(lens.options[0]).toMatchObject({ key: "start", bare: true, locked: true });
    expect(lens.options[0]!.chips?.options.every((o) => !o.on)).toBe(true);
    // its head already says its name: the text under it never again (W-273 (8))
    const { label, about } = lens.options[0]!;
    expect(about!.what.toLowerCase()).not.toContain(label.toLowerCase());
    expect(about!.what).toContain("Crudo");
  });

  it("a stato off for this cibo: dimmed and held on again in its box, not offered on a riga", () => {
    const off = st({
      options: veg.map((o) => (o.key === "fritto" ? { ...o, hidden: true as const } : o)),
    });
    expect(veg.some((o) => o.key === "fritto")).toBe(true);
    const said: [string, boolean][] = [];
    const lens = prepsTiles("Spinaci surgelati", off, [], () => {}, true, {
      off: (k, o) => said.push([k, o]),
    });
    const fried = lens.options.find((o) => o.key === "fritto")!;
    expect(fried.off).toBe(true);
    expect(fried.about?.what.startsWith("Spento per questo cibo:")).toBe(true);
    fried.onHold!();
    lens.options.find((o) => o.key === "lessato")!.onHold!();
    expect(said).toEqual([
      ["fritto", false],
      ["lessato", true],
    ]);
    const line = prepsTiles("Spinaci surgelati", off, [], () => {});
    expect(line.options.map((o) => o.key)).not.toContain("fritto");
    // one already picked on a line stays there
    const picked = prepsTiles("Spinaci surgelati", off, ["fritto"], () => {});
    expect(picked.options.map((o) => o.key)).toContain("fritto");
  });

  it("no gruppo (a barcode's cibo): its start, and a tile that says what is missing", () => {
    const p = prepsTiles(
      "Pizza surgelata",
      st({ options: [], noGroup: true }),
      [],
      () => {},
      true,
    );
    expect(p.options.map((o) => o.key)).toEqual(["start", "noGroup"]);
    expect(p.options[1]!.about?.what).toContain("Scegli «Gruppo»");
  });
});
