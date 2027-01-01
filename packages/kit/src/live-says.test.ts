// What a live activity's card says of a sign touched on it, with that place's own numbers (PAT-115, W-211).
import { describe, expect, it } from "vitest";
import type { CubeSet } from "./Cube";
import { F } from "./format";
import type { LiveBar } from "./LiveRun";
import { barSaid, colsSaid, offSaid, pairSaid, stripSaid, weekSaid } from "./live-says";

const ws = (kg: number, reps: number, more: Partial<CubeSet> = {}): CubeSet => ({
  work: kg * reps,
  label: reps + " × " + F.num(kg, "kg"),
  load: F.n(kg, 1),
  reps,
  ...more,
});
const bar = (of: NonNullable<LiveBar["of"]>, more: Partial<LiveBar> = {}) => {
  const x = barSaid({ size: 1, done: true, aria: "", of, ...more })!;
  return (x.title + ": " + x.text).replaceAll("\u00a0", " ");
};
const all = (x: { title: string; text: string } | null) =>
  (x!.title + ": " + x!.text).replaceAll("\u00a0", " ");

describe("a set's bar (PAT-115, W-211)", () => {
  it("done: the plan, the last time and its day, the wait before it", () => {
    expect(
      bar(
        { s: ws(40, 11), plan: ws(40, 12), last: ws(40, 10), day: "2026-12-14" },
        { gap: { size: 1, shown: "1,4′", done: true, plan: "1,5′", was: "1,3′" } },
      ),
    ).toBe(
      "Fatto 11 × 40 kg: previsto 12 × 40 kg. L’ultima volta 10 × 40 kg, il 14 dic. Pausa prima 1,4 min (prevista 1,5 min, l’ultima volta 1,3 min).",
    );
    expect(bar({ s: ws(40, 11), plan: ws(40, 11), last: ws(40, 11) })).toBe(
      "Fatto 11 × 40 kg: come previsto. Come l’ultima volta.",
    );
  });
  it("to do: only what is drawn: no last time, none said; the plan where the keys left it", () => {
    const gap = { size: 1, shown: "1,5′", done: false };
    expect(bar({ s: ws(40, 11) }, { done: false, gap })).toBe(
      "Da fare 11 × 40 kg: pausa prima, prevista 1,5 min.",
    );
    const keyed = { s: ws(40, 10), plan: ws(40, 11) };
    expect(bar(keyed, { done: false })).toBe("Da fare 10 × 40 kg: previsto 11 × 40 kg.");
    // on the plan: nothing to say of it
    expect(bar({ s: ws(40, 11), plan: ws(40, 11) }, { done: false })).toBe(
      "Da fare 11 × 40 kg: ",
    );
  });
  it("the star: reached, beaten, in reach and by how much; no star, no record said", () => {
    const of = { s: ws(62.5, 9), best: 8 };
    expect(bar(of, { reached: true })).toContain(
      "record a 62,5 kg, 1 in più di prima (8).",
    );
    expect(bar({ ...of, best: 9 }, { reached: true })).toContain(
      "pari al tuo record a 62,5 kg.",
    );
    expect(bar(of, { done: false, reach: true })).toContain(
      "con queste batti di 1 il tuo record a 62,5 kg (8).",
    );
    expect(bar({ ...of, best: 9 }, { done: false, reach: true })).toContain(
      "con queste pareggi il tuo record a 62,5 kg.",
    );
    expect(bar(of)).not.toContain("record");
    // no load: no «a … kg»
    const body = { s: { work: 12, label: "12", reps: 12 }, best: 10 };
    expect(bar(body, { reached: true })).toBe(
      "Fatto 12 ripetizioni: record, 2 in più di prima (10).",
    );
  });
  it("a warm-up, and one side at a time", () => {
    expect(bar({ s: ws(20, 8, { warmup: true }) })).toBe(
      "Riscaldamento 8 × 20 kg: non conta nel totale né per il record.",
    );
    expect(bar({ s: ws(20, 10, { sides: [12, 10] }) })).toContain(
      "lato 1 12, lato 2 10.",
    );
    expect(bar({ s: ws(20, 12, { sides: [12, null] }) }, { done: false })).toContain(
      "il lato 2 è da fare.",
    );
  });
  it("a bar with nothing behind it says nothing", () => {
    expect(barSaid({ size: 1, done: true, aria: "" })).toBeNull();
  });
});

describe("the session's blocks (PAT-115, W-211)", () => {
  const col = (tons: number, now?: true) => ({
    size: 1,
    tons,
    parts: [],
    ...(now ? { now } : {}),
  });
  it("today's column against the one before it", () => {
    expect(all(colsSaid([col(4), col(5.14), col(3.21, true)]))).toBe(
      "Questa sessione 3,2 t: 1,9 sotto la volta prima, 5,1.",
    );
    expect(all(colsSaid([col(5.14), col(0, true)]))).toBe(
      "Questa sessione, ancora niente: la volta prima 5,1 t.",
    );
    expect(all(colsSaid([col(3.2, true)]))).toBe(
      "Questa sessione 3,2 t: nessuna sessione prima con cui confrontarla.",
    );
    expect(colsSaid([{ size: 1, now: true, parts: [] }])).toBeNull();
  });
  it("a muscle's week: its range, and where today's sets bring it", () => {
    const row = (value: number, plan: number) =>
      all(weekSaid({ key: "d", name: "dorsali", value, plan, band: [10, 20] }));
    expect(row(6, 4)).toBe(
      "Dorsali in 7 giorni 6 serie: 4 sotto la fascia consigliata, 10–20. Con le 4 serie ancora da fare oggi arrivi a 10, dentro.",
    );
    expect(row(6, 1.5)).toContain("arrivi a 7,5, 2,5 sotto.");
    expect(row(19, 3)).toContain("arrivi a 22, 2 sopra.");
    expect(row(8, 1)).toContain("Con la serie ancora da fare oggi arrivi a 9, 1 sotto.");
    expect(row(12, 0)).toBe(
      "Dorsali in 7 giorni 12 serie: dentro la fascia consigliata, 10–20.",
    );
  });
  it("an exercise's tonnes: still to do, the last time, left out", () => {
    const tile = { key: "a", name: "Pulley row", icon: {}, shown: "", aria: "" };
    const t = (done: number, plan: number, was: number, off = false) =>
      all(pairSaid({ ...tile, done, plan, was, off }));
    expect(t(0.9, 1.2, 1.4)).toBe(
      "Pulley row 0,9 t: a serie finite 1,2 t. 0,5 t sotto l’ultima volta, 1,4 t.",
    );
    expect(t(0, 1.2, 1.4)).toBe(
      "Pulley row: a serie finite 1,2 t. L’ultima volta 1,4 t.",
    );
    expect(t(1.4, 1.4, 1.4)).toBe("Pulley row 1,4 t: come l’ultima volta.");
    expect(t(0, 1.2, 0, true)).toBe(
      "Pulley row: saltato, oggi non conta. A serie finite 1,2 t.",
    );
    expect(t(0, 0.02, 0)).toBe("Pulley row: nessun carico da contare.");
  });
  it("an exercise left out: how many of its sets do not count, its warm-ups aside", () => {
    expect(all(offSaid([{ warmup: true }, {}, {}, {}]))).toBe(
      "Saltato: le sue 3 serie oggi non contano.",
    );
    expect(all(offSaid([{}]))).toBe("Saltato: la sua serie oggi non conta.");
  });
});

describe("the head's strip", () => {
  const parts = [
    { key: "a", size: 3, done: 1 },
    { key: "b", size: 3, done: 1 / 3, now: true },
    { key: "c", size: 2, done: 0, off: true },
  ];
  const note = { name: "quadricipiti", left: "≈ 13 min" };
  it("the time left in its parts, which sum up; how far, the part of now, what does not count", () => {
    // 1,45 + 10,45 + 0,9 = 12,8 min: rounded each alone they are 1 + 10 + 1
    const of = { sets: 2, workS: 87, restS: 627, changeS: 54, pace: 3.5 };
    expect(all(stripSaid({ label: "x", parts, note: { ...note, of } }))).toBe(
      "Mancano circa 13 min: restano 2 serie: 1 min di lavoro (3,5 s a ripetizione), 11 di pause, 1 per cambiare esercizio. Fatte 4 serie su 6. Adesso quadricipiti, 1 su 3. Un esercizio saltato non conta. Il riscaldamento non è nel conto.",
    );
  });
  it("nothing to do: no time, only how far; held for seconds: no pace", () => {
    const over = { sets: 0, workS: 0, restS: 0, changeS: 0 };
    expect(
      all(stripSaid({ label: "x", parts: [parts[0]!], note: { ...note, of: over } })),
    ).toBe("Niente da fare: fatte 3 serie su 3.");
    const held = { sets: 1, workS: 60, restS: 0, changeS: 0 };
    expect(
      all(stripSaid({ label: "x", parts: [parts[1]!], note: { ...note, of: held } })),
    ).toContain("resta 1 serie: 1 min di lavoro. Fatte 1 serie su 3.");
  });
});
