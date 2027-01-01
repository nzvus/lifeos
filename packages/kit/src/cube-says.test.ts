// What the cube says of a sign touched on it, with that place's own numbers (PAT-115, W-211).
import { describe, expect, it } from "vitest";
import type { CubeData, CubePart, CubeSet } from "./Cube";
import { nearestRun, runsOf, topSet } from "./cube-lines";
import { cubeSaid } from "./cube-says";
import { F } from "./format";

const ws = (kg: number, reps: number, pct: number, more: Partial<CubeSet> = {}) => ({
  work: kg * reps,
  label: reps + " × " + F.num(kg, "kg"),
  load: F.n(kg),
  pct,
  reps,
  ...more,
});
/** As `sessionCube` hands it: a warm-up keeps its place, with an empty plan. */
const bench: CubePart = {
  key: "b:0",
  name: "Panca",
  groups: ["petto"],
  sets: [
    ws(20, 10, 0.35, { warmup: true }),
    ws(62.5, 8, 1.04, { record: true }),
    ws(60, 7, 0.96),
  ],
  plan: [
    { work: 0, label: "", warmup: true },
    ws(62.5, 8, 1.04),
    ws(60, 8, 0.99),
    ws(60, 8, 0.99),
  ],
  last: [ws(20, 10, 0.35, { warmup: true }), ws(60, 8, 0.99), ws(60, 7, 0.96)],
  before: "76,7 kg di e1RM",
  over: [72, 74, 76.7, 79.2],
  best: { value: "79 kg", record: true, delta: 2.5 },
};
/** No load: its work is its reps. */
const raise = (reps: number, pct: number) => ({
  work: reps,
  label: String(reps),
  pct,
  reps,
});
const legs: CubePart = {
  key: "l:1",
  name: "Alzate gambe",
  groups: ["core"],
  sets: [raise(20, 0.67)],
  plan: [],
  last: [raise(30, 1)],
  before: "30 ripetizioni",
  over: [],
};
const d: CubeData = {
  parts: [bench, legs],
  groups: [
    { name: "petto", sets: 8, band: [10, 20] },
    { name: "schiena", sets: 14, band: [10, 20] },
    { name: "bicipiti", sets: 22.5, band: [10, 20] },
  ],
  sessions: [
    { work: 3900, parts: { "b:0": 3900 } },
    { work: 4200, parts: { "b:0": 4200 } },
    { work: 4500, parts: { "b:0": 4500 }, today: true },
  ],
  words: {
    sets: "",
    parts: "",
    time: "",
    done: "",
    plan: "",
    last: "",
    record: "",
    ton: "t",
    e1rm: "e1RM",
    count: "",
    weekCap: "",
    timeCap: "",
  },
};
const say = (sign: string, lit?: CubePart, data = d, grp: string | null = null) => {
  const x = cubeSaid(sign, data, lit, grp);
  return x && (x.title + ": " + x.text).replace(/\u00a0/g, " ");
};

describe("a set's column", () => {
  it("a record, against its plan, the last time and the record before", () => {
    expect(say("set:1", bench)).toBe(
      "Fatto 8 × 62,5 kg: Come previsto. L’ultima volta 8 × 60 kg. È un record, prima era 76,7 kg di e1RM.",
    );
  });
  it("under the line: how much of the record it is", () => {
    expect(say("set:2", bench)).toBe(
      "Fatto 7 × 60 kg: Previsto 8 × 60 kg. Come l’ultima volta. 96 % del record di prima, 76,7 kg di e1RM.",
    );
  });
  it("a set still to do says so, and no plan beside itself", () => {
    expect(say("set:3", bench)).toBe(
      "Da fare 8 × 60 kg: 99 % del record di prima, 76,7 kg di e1RM.",
    );
    const back = {
      ...bench,
      sets: [{ ...bench.sets[1]!, planned: true, record: false }],
    };
    expect(say("set:0", back)).toMatch(/^Da fare 8 × 62,5 kg: /);
  });
  it("a warm-up is held against no record", () => {
    expect(say("set:0", bench)).toBe(
      "Riscaldamento 10 × 20 kg: Come l’ultima volta. Non conta nel totale né per il record.",
    );
  });
  it("with no load it counts reps", () => {
    expect(say("set:0", legs)).toBe(
      "Fatto 20 ripetizioni: L’ultima volta 30 ripetizioni. 67 % del record di prima, 30 ripetizioni.",
    );
  });
  it("no record before, or none handed over: said so", () => {
    const of = (more: Partial<CubePart>, s: Partial<CubeSet> = {}) => {
      const rest = { ...bench };
      delete rest.before;
      return say("set:0", {
        ...rest,
        sets: [ws(60, 8, 1, s)],
        plan: [],
        last: [],
        ...more,
      });
    };
    expect(of({ before: null })).toBe("Fatto 8 × 60 kg: Prima di oggi nessun record.");
    expect(of({})).toBe("Fatto 8 × 60 kg: Il record di prima non si sa.");
    // over the line and no record (more than 12 reps): only the line is said
    expect(of({ before: "70 kg" }, { pct: 1.1 })).toBe(
      "Fatto 8 × 60 kg: Il record di prima è 70 kg.",
    );
  });
  it("a column that is not there says nothing", () => {
    expect(say("set:9", bench)).toBeNull();
    expect(say("set:1")).toBeNull();
  });
});

describe("a run of work", () => {
  it("against the other two, in kilos", () => {
    expect(say("run:done", bench)).toBe(
      "Fatto 920 kg: 540 sotto il previsto, 1.460 kg. 20 sopra l’ultima volta, 900 kg.",
    );
    expect(say("run:plan", bench)).toMatch(/^Previsto 1\.460 kg: 540 sopra quanto fatto/);
  });
  it("none drawn for a part never done before, nor said", () => {
    const first = { ...bench, last: [] };
    expect(say("run:last", first)).toBeNull();
    expect(say("run:done", first)).not.toContain("ultima volta");
  });
  it("reps and seconds are never kilos", () => {
    expect(say("run:done", legs)).toBe(
      "Fatto 20 ripetizioni: 10 sotto l’ultima volta, 30 ripetizioni.",
    );
    const held = { work: 80, label: "1:20", pct: 1 };
    expect(say("run:done", { ...legs, sets: [held], last: [] })).toBe("Fatto 1:20: ");
  });
  it("the one nearest the finger", () => {
    const runs = runsOf([bench]);
    // at the right end the plan stands highest, what is done and the last time under it
    expect(nearestRun(runs, 100, 5)).toBe("plan");
    expect(nearestRun(runs, 100, 41)).toBe("done");
    expect(nearestRun(runs, 100, 60)).toBe("last");
    expect(nearestRun(runsOf([]), 50, 50)).toBeNull();
  });
});

describe("over time", () => {
  it("an exercise: its trend, today's record, and its plan where the tile draws it", () => {
    expect(say("over", bench)).toBe(
      "Tendenza in 4 sessioni: Da 72 kg a 79 kg di e1RM. Oggi è il record, 2,5 kg sopra il migliore di prima.",
    );
    expect(say("part:b:0")).toMatch(/ Previsto 8 × 62,5 kg, 8 × 60 kg\.$/);
  });
  it("too few sessions for a line", () => {
    expect(say("part:l:1")).toBe("e1RM: Meno di due sessioni, nessuna tendenza.");
  });
  it("the sessions, and a pick's own share of them", () => {
    expect(say("time")).toBe("Tendenza in 3 sessioni: Da 3,9 t a 4,5 t.");
    expect(say("time", legs)).toBeNull();
    const none = { ...d, sessions: [{ work: 0 }, { work: 0, today: true }] };
    expect(say("time", undefined, none)).toContain("Nessun carico da contare");
  });
  it("a muscle's week under, in and over its range", () => {
    expect(say("group:petto")).toBe(
      "Petto in 7 giorni 8 serie: 2 sotto la fascia consigliata, 10–20 serie.",
    );
    expect(say("group:schiena")).toBe(
      "Schiena in 7 giorni 14 serie: Dentro la fascia consigliata, 10–20 serie.",
    );
    expect(say("group:bicipiti")).toBe(
      "Bicipiti in 7 giorni 22,5 serie: 2,5 sopra la fascia consigliata, 10–20 serie.",
    );
  });
});

describe("the column a tap between two stands for", () => {
  it("the highest working set, never a warm-up; none with no set", () => {
    expect(topSet(bench)).toBe(1);
    expect(topSet({ ...bench, sets: [] })).toBe(0);
    expect(topSet({ ...bench, sets: [], plan: [] })).toBeNull();
  });
});
