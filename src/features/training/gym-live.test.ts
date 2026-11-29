import { describe, expect, it } from "vitest";
import { fixFacts, readyFact, setFacts } from "./gym-tiles";
import type { DoneSet, GymExercise } from "./Gym";
import {
  asInput,
  clockFact,
  doneFacts,
  nextSet,
  partIndex,
  versusLast,
} from "./gym-live";

const nb = (s: string) => s.replace(/\u00a0/g, " ");
const set = (position: number, reps: number, kg: string, warmup = false): DoneSet => ({
  position,
  reps,
  loadKg: kg,
  rir: null,
  durationS: null,
  warmup,
  loadEntry: "total",
  restBeforeS: null,
  endedAt: null,
});
const ex = (over: Partial<GymExercise> = {}): GymExercise => ({
  entryId: "e",
  exerciseId: "x",
  name: "Shoulder press",
  pattern: null,
  of: {},
  unilateral: false,
  dumbbells: false,
  proposed: [
    { reps: 10, loadKg: "30", durationS: null },
    { reps: 9, loadKg: "30", durationS: null },
  ] as GymExercise["proposed"],
  skipped: false,
  warmups: [{ reps: 8, loadKg: "15" }],
  lastSets: [
    { reps: 9, loadKg: "30" },
    { reps: 8, loadKg: "27.5" },
  ],
  records: { "30": 10 },
  restS: 100,
  restWords: "tua media",
  sideS: null,
  betweenS: null,
  done: [],
  ...over,
});

describe("Palestra's row of tiles (PAT-63, TR-07)", () => {
  it("the set of now: the proposed warm-up first, then each proposed work set, then his last again", () => {
    expect(nextSet(ex())).toMatchObject({ warmup: true, n: 1, of: 1, reps: 8 });
    expect(nextSet(ex(), true)).toMatchObject({ warmup: false, n: 1, of: 2, reps: 10 });
    const one = ex({ done: [set(0, 8, "15", true), set(1, 10, "30")] });
    expect(nextSet(one)).toMatchObject({ warmup: false, n: 2, of: 2, reps: 9 });
    const over = ex({ done: [set(0, 10, "30"), set(1, 9, "30")] });
    expect(nextSet(over)).toMatchObject({ n: 3, of: 3, reps: 9, loadKg: "30" });
  });

  it("TR-22: a serie against the last time in words, never a %", () => {
    expect(versusLast({ reps: 10, loadKg: "30" }, { reps: 9, loadKg: "30" })).toBe(
      "+1 ripetizione",
    );
    expect(versusLast({ reps: 9, loadKg: "30" }, { reps: 9, loadKg: "30" })).toBe(
      "stesse ripetizioni",
    );
    expect(versusLast({ reps: 7, loadKg: "30" }, { reps: 9, loadKg: "30" })).toBe(
      "−2 ripetizioni",
    );
    expect(nb(versusLast({ reps: 8, loadKg: "30" }, { reps: 8, loadKg: "27.5" }))).toBe(
      "+2,5 kg, stesse ripetizioni",
    );
    expect(versusLast({ reps: 8, loadKg: "30" }, undefined)).toBe("");
  });

  it("ACT-14, TR-23: the serie just done, against the last time's same serie and the record at its load", () => {
    const x = ex({ done: [set(0, 8, "15", true), set(1, 11, "30")] });
    expect(doneFacts(x, x.done[1]!).map((f) => [nb(f.label), nb(f.shown)])).toEqual([
      ["appena fatta", "11 × 30 kg"],
      ["sull'ultima volta", "+2 ripetizioni"],
      ["record a 30 kg", "11 · nuovo"],
    ]);
    // a warm-up is never compared (its rule is the training domain's §1)
    expect(doneFacts(x, x.done[0]!)).toHaveLength(1);
    // set 2 against the last time's set 2; no record at 27,5 kg: no tile
    const y = ex({ done: [set(0, 10, "30"), set(1, 8, "27.5")] });
    expect(doneFacts(y, y.done[1]!).map((f) => nb(f.shown))).toEqual([
      "8 × 27,5 kg",
      "stesse ripetizioni",
    ]);
  });

  it("the clock's tile: a set runs, a rest against its planned length, then over", () => {
    expect(clockFact("serie 1 di 3", 21, null).shown).toBe("0:21");
    expect(clockFact("pausa", 72, 100)).toMatchObject({
      label: "pausa",
      shown: "1:12 di 1:40",
    });
    expect(clockFact("pausa", 120, 100)).toMatchObject({
      label: "pausa finita",
      shown: "+0:20",
    });
  });

  it("ACT-13: a saved set goes back as typed, with the one value changed", () => {
    const d = { ...set(2, 9, "40"), loadEntry: "per_dumbbell", rir: 1 };
    expect(asInput(d, { reps: "10" })).toEqual({
      reps: "10",
      loadKg: "20",
      rir: "1",
      durationS: "",
      warmup: false,
      perDumbbell: true,
    });
    expect(partIndex("abc-def:3")).toBe(3);
  });

  it("ACT-13, PAT-13: a saved serie's tiles are held to change and save it with the one value changed", async () => {
    const x = ex({
      done: [set(0, 10, "30"), { ...set(1, 9, "40"), loadEntry: "per_dumbbell" }],
    });
    const sent: unknown[] = [];
    const facts = fixFacts(x, x.done[1]!, async (_e, d, input) => {
      sent.push([d.position, input.reps, input.loadKg, input.perDumbbell]);
      return null;
    });
    expect(facts.map((f) => [nb(f.label), nb(f.shown)])).toEqual([
      ["Shoulder press", "serie 2 di 2"],
      ["ripetizioni", "9"],
      ["per manubrio", "20 kg"],
      ["RIR", "—"],
    ]);
    // reps are whole: refused in words, nothing sent
    expect(await facts[1]!.edit!.save(9.5)).toBe("Un numero intero.");
    expect(await facts[1]!.edit!.save(10)).toBeNull();
    expect(await facts[2]!.edit!.save(22)).toBeNull();
    expect(sent).toEqual([
      [1, "10", "20", true],
      [1, "9", "22", true],
    ]);
    // a timed exercise asks its seconds
    const timed = setFacts({
      timed: true,
      reps: null,
      durationS: 45,
      kg: null,
      perDumbbell: false,
      save: async () => null,
    });
    expect(timed.map((f) => nb(f.label + " " + f.shown))).toEqual([
      "secondi 45 s",
      "carico —",
    ]);
  });

  it("ATT-20: «come ti senti» is one tile, a choice he may leave unset", async () => {
    const saved: (number | null)[] = [];
    const f = readyFact(null, async (v) => (saved.push(v), null));
    expect([f.label, f.shown, f.choose!.options.length]).toEqual([
      "come ti senti",
      "—",
      5,
    ]);
    await f.choose!.save("2");
    await f.choose!.save("");
    expect(saved).toEqual([2, null]);
    expect(readyFact(4, async () => null).shown).toBe("4");
  });
});
