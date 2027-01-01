import { describe, expect, it } from "vitest";
import { readTyped, type CubeData, type DockStepTile } from "@lifeos/kit";
import {
  advance,
  keyClock,
  keyTone,
  restTile,
  secondsLeft,
  setEnd,
  setupEnd,
  setupTile,
  withLast,
  withShown,
  liveCube,
  liveAdvice,
  lowestAdvice,
  rampChoices,
  rampStep,
  stepTiles,
} from "./gym-control";
import { chipVerbs, gymVerbs, headVerbs } from "./gym-keys";
import { askedSteps, countStep, footCounts, rirStep, withSets } from "./gym-tiles";
import type { DoneSet, GymExercise } from "./gym-types";

const nb = (s: string) => s.replace(/ /g, " ");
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
  stepKg: 2.5,
  proposed: [
    { reps: 10, loadKg: "30", durationS: null },
    { reps: 9, loadKg: "30", durationS: null },
    { reps: 8, loadKg: "30", durationS: null },
  ] as GymExercise["proposed"],
  skipped: false,
  warmups: [],
  ramps: [],
  lastSets: [],
  records: {},
  dropReps: 0,
  restS: 100,
  restWords: "tua media",
  sideS: null,
  betweenS: null,
  setupS: 5,
  done: [],
  ...over,
});

describe("Palestra's control (PAT-63, TR-07: over the cube what informs, under it the keys)", () => {
  it("the session's advancement: working sets done of all, a segment per esercizio as wide as its sets", () => {
    const a = advance(
      [
        ex({
          entryId: "a",
          done: [set(0, 8, "15", true), set(1, 10, "30"), set(2, 9, "30")],
        }),
        ex({ entryId: "b", proposed: [], done: [] }),
        ex({ entryId: "c", skipped: true }),
      ],
      0,
      ["chest", undefined, "arms"],
    );
    // warm-ups and a skipped exercise do not count
    expect([a.made, a.total]).toEqual([2, 3]);
    expect(a.parts[0]).toEqual({
      key: "a",
      hue: "chest",
      size: 3,
      done: 2 / 3,
      now: true,
    });
    // nothing proposed: still a segment
    expect(a.parts[1]).toEqual({ key: "b", size: 1, done: 0 });
    expect(a.parts[2]).toMatchObject({ off: true, hue: "arms" });
  });

  it("TR-07: the key is the clock — a serie's seconds, the rest left as it fills, «+m:ss» past it", () => {
    expect(keyClock({ kind: "idle" }, 0)).toEqual({ share: 1 });
    expect(keyClock({ kind: "set", from: 0 }, 34.6)).toEqual({ clock: "0:34", share: 1 });
    const rest = { kind: "rest" as const, from: 0, seconds: 100, words: "" };
    expect(keyClock(rest, 25)).toEqual({ clock: "1:15", share: 0.25 });
    expect(keyClock(rest, 112)).toEqual({ clock: "+0:12", share: 1 });
  });

  it("the lit serie's numbers as − n +: one rep, one load step; nothing under the least", () => {
    const put: [string, number][] = [];
    const tiles = stepTiles({
      timed: false,
      reps: 1,
      dur: null,
      kg: 30,
      perDb: false,
      stepKg: 2.5,
      put: (k, v) => put.push([k, v]),
    });
    expect(tiles.map((t) => nb(t.label + " " + t.shown))).toEqual([
      "ripetizioni 1",
      "carico 30 kg",
    ]);
    // one rep is the least: no «−»
    expect(tiles[0]!.less).toBeUndefined();
    tiles[0]!.more!.onClick();
    tiles[1]!.less!.onClick();
    tiles[1]!.more!.onClick();
    expect(put).toEqual([
      ["reps", 2],
      ["kg", 27.5],
      ["kg", 32.5],
    ]);
    // a timed set: its seconds, five at a tap; a load not set starts from one step
    const timed = stepTiles({
      timed: true,
      reps: null,
      dur: 30,
      kg: null,
      perDb: true,
      stepKg: 1,
      put: (k, v) => put.push([k, v]),
    });
    expect(nb(timed[0]!.shown)).toBe("30 s");
    expect(timed[1]).toMatchObject({ label: "per manubrio", shown: "—" });
    expect(timed[1]!.less).toBeUndefined();
    timed[0]!.less!.onClick();
    timed[1]!.more!.onClick();
    expect(put.slice(-2)).toEqual([
      ["dur", 25],
      ["kg", 1],
    ]);
  });
});

describe("the load's − / + on his rack (W-222, TR-02, Q-361 (a))", () => {
  // His 4 Dec: 2–10, 12,5, 14, 15, 17,5, 20, then every 2,5 — kg each.
  const his = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12.5, 14, 15, 17.5, 20, 22.5, 25, 27.5];
  const keys = (kg: number | null, rack: readonly number[] | null, perDb = true) => {
    const put: number[] = [];
    // the step the page sends today: his rack's gap above the last load (2,5 at 10 kg)
    const t = stepTiles({
      timed: false,
      reps: 10,
      dur: null,
      kg,
      perDb,
      stepKg: 2.5,
      rack,
      put: (_, v) => put.push(v),
    })[1]!;
    t.less?.onClick();
    t.more?.onClick();
    return t.less ? put : [null, ...put];
  };
  it("lands on the next pair his rack has, from the load shown now", () => {
    expect(keys(10, his)).toEqual([9, 12.5]); // never 7,5 a manubrio
    expect(keys(8, his)).toEqual([7, 9]);
    expect(keys(17.5, his)).toEqual([15, 20]);
    // a rack with 8 and 10 and nothing between: «−» from 10 is 8, «+» from 8 is 10
    const gap = [2, 4, 6, 8, 10, 12.5];
    expect(keys(10, gap)).toEqual([8, 12.5]);
    expect(keys(8, gap)).toEqual([6, 10]);
    // a load typed off the rack goes to the pair on each side of it
    expect(keys(7.5, his)).toEqual([7, 8]);
  });
  it("on a set typed as the pair's total, the rack's pairs; past its ends, the step", () => {
    expect(keys(20, his, false)).toEqual([18, 25]);
    expect(keys(27.5, his)).toEqual([25, 30]);
    expect(keys(null, his)).toEqual([null, 2]);
    // no rack: today's step
    expect(keys(10, null)).toEqual([7.5, 12.5]);
  });
});

describe("the ramp, one warm-up at a time (TR-03, Q-112 (a))", () => {
  const one = [{ reps: 3, loadKg: "24" }];
  const two = [
    { reps: 8, loadKg: "15" },
    { reps: 3, loadKg: "22.5" },
  ];
  const three = [...two, { reps: 2, loadKg: "27.5" }];
  it("the choices: none, each length once, the proposed in place of its own length", () => {
    const his = [{ reps: 6, loadKg: "20" }];
    const r = rampChoices(his, [[], one, two, three]);
    expect(r.map((x) => x.length)).toEqual([0, 1, 2, 3]);
    expect(r[1]).toBe(his);
    // lengths that collide on a light load are offered once
    expect(rampChoices([], [[], one, one, one]).map((x) => x.length)).toEqual([0, 1]);
  });
  it("one more, one fewer; never past an end, never under the warm-ups done", () => {
    const r = rampChoices(two, [[], one, two, three]);
    expect(rampStep(r, 2, 1, 0)).toBe(3);
    expect(rampStep(r, 3, 1, 0)).toBeNull();
    expect(rampStep(r, 2, -1, 0)).toBe(1);
    expect(rampStep(r, 1, -1, 0)).toBe(0);
    expect(rampStep(r, 0, -1, 0)).toBeNull();
    expect(rampStep(r, 2, -1, 2)).toBeNull();
  });
});

describe("the cube with what is to do on it (PAT-106, PAT-63)", () => {
  const cube = {
    parts: [
      {
        key: "x:0",
        name: "Shoulder press",
        groups: [],
        sets: [
          { work: 300, label: "10 × 30 kg", pct: 0.8, reps: 10, record: true, rir: 1 },
        ],
        last: [
          { work: 0, label: "", warmup: true, pct: 0.3, reps: 8 },
          { work: 270, label: "9 × 30 kg", pct: 0.78, reps: 9 },
        ],
        plan: [
          { work: 300, label: "10 × 30 kg", pct: 0.8, reps: 10 },
          { work: 270, label: "9 × 30 kg", pct: 0.78, reps: 9 },
        ],
        over: [],
      },
    ],
    groups: [],
    sessions: [],
    words: {},
  } as unknown as CubeData;

  it("nothing to add: the same cube", () => {
    expect(liveCube(cube, 0, ex(), [])).toBe(cube);
  });

  it("W-54 (1): a serie tapped done is drawn done at once, before the page reads it back", () => {
    const d = withShown(cube, 0, ex(), [{ reps: 9, kg: 30, warmup: false }], null)
      .parts[0]!;
    expect(d.sets).toHaveLength(2);
    expect(nb(d.sets[1]!.label)).toBe("9 × 30 kg");
    expect(d.sets[1]!.planned).toBeUndefined();
    // 30 × (1 + 9/30) against the record read back from 10 × 30 kg at 0,8
    expect(d.sets[1]!.pct).toBeCloseTo((30 * 1.3) / 50, 5);
    expect(d.sets[1]!.work).toBe(270);
  });

  it("W-54 (1): the next column follows the keys as he steps them; nothing set, the same cube", () => {
    const d = withShown(cube, 0, ex(), [], { reps: 12, kg: 32.5, warmup: false })
      .parts[0]!;
    expect(nb(d.plan[1]!.label)).toBe("12 × 32,5 kg");
    expect(d.plan[1]!.pct).toBeCloseTo((32.5 * 1.4) / 50, 5);
    expect(d.plan[0]).toBe(cube.parts[0]!.plan[0]);
    expect(withShown(cube, 0, ex(), [], null)).toBe(cube);
  });

  it("W-54 (1): with no load a serie stands by its reps, as the saved cube draws it (TR-21)", () => {
    const bare = {
      ...cube,
      parts: [
        {
          ...cube.parts[0]!,
          sets: [],
          plan: [{ work: 6, label: "6", reps: 6, pct: 0.5 }],
        },
      ],
    } as unknown as CubeData;
    const d = withShown(bare, 0, ex(), [{ reps: 8, kg: null, warmup: false }], null)
      .parts[0]!;
    expect(d.sets[0]!.pct).toBeCloseTo(8 / 12, 5);
  });

  it("TR-13: between his two taps the next column has its first side done; a pair tapped done has both", () => {
    const next = { reps: 9, kg: 30, warmup: false, sidesDone: 1 as const };
    expect(withShown(cube, 0, ex(), [], next).parts[0]!.plan[1]!.sides).toEqual([
      9,
      null,
    ]);
    const d = withShown(cube, 0, ex(), [{ ...next, sidesDone: 2 }], null).parts[0]!;
    expect(d.sets[1]!.sides).toEqual([9, 9]);
    // sx reached 11, then the keys went to 9 for dx: the pair reads as the lower
    const two = withShown(cube, 0, ex(), [{ ...next, sidesDone: 2, sx: 11 }], null)
      .parts[0]!;
    expect(two.sets[1]).toMatchObject({ reps: 9, sides: [11, 9] });
  });

  it("W-54 (1): a warm-up to do follows the keys in its own column", () => {
    const warm = liveCube(cube, 0, ex(), [{ reps: 8, loadKg: "15" }]);
    const d = withShown(warm, 0, ex(), [], { reps: 6, kg: 20, warmup: true }).parts[0]!;
    expect(d.sets[1]).toMatchObject({ warmup: true, planned: true, reps: 6, load: "20" });
  });

  it("a warm-up to do is a dashed column before the working sets, its height from its load; the plan keeps step", () => {
    const d = liveCube(cube, 0, ex(), [{ reps: 8, loadKg: "15" }]).parts[0]!;
    expect(d.sets).toHaveLength(2);
    expect(d.sets[1]).toMatchObject({ warmup: true, planned: true, reps: 8, load: "15" });
    // 15 × (1 + 8/30) against 30 × (1 + 10/30) drawn at 0,8
    expect(d.sets[1]!.pct).toBeCloseTo((19 / 40) * 0.8, 5);
    // the working set still to do is still the plan's second
    expect(d.plan.map((p) => p.label)).toEqual(["10 × 30 kg", "", "9 × 30 kg"]);
    // the last time behind its own kind: the warm-up against the warm-up
    expect(d.last.map((l) => l.warmup ?? false)).toEqual([false, true]);
  });
});

describe("the voto's lowest criterion and what to do about it (Q-121 (a), PAT-51)", () => {
  const p = (key: string, short: string, score: number, weight: number) => ({
    key,
    name: short,
    short,
    score,
    weight,
  });
  it("the one that lost most points, with its advice; a short volume names what to add", () => {
    const parts = [p("progression", "progressi", 1, 0.4), p("rests", "recuperi", 0, 0.1)];
    expect(lowestAdvice(parts, [])).toEqual({
      title: "recuperi −10",
      text: "tieni le pause tra 1 e 3 minuti",
    });
    expect(
      lowestAdvice([p("volume", "volume", 0.5, 0.3), ...parts], ["petto: 6 serie"]),
    ).toEqual({
      title: "volume −15",
      text: "fai tutte le serie previste · petto: 6 serie",
    });
  });
  it("nothing lost: what to add this week, else that nothing is lost; no voto, no tile", () => {
    const full = [p("progression", "progressi", 1, 0.4)];
    expect(lowestAdvice(full, ["petto: 6 serie"])?.text).toBe("petto: 6 serie");
    expect(lowestAdvice(full, [])?.text).toBe("niente perso finora");
    expect(lowestAdvice([], ["x"])).toBeNull();
  });
  it("live, one advice of now (W-129 (30), MOD-52): what came before, then the voto's lowest; none in a serie (TR-34)", () => {
    const parts = [p("progression", "progressi", 1, 0.4), p("rests", "recuperi", 0, 0.1)];
    const before = [
      { label: "caffè prima", shown: "1" },
      { label: "sonno", shown: "6 h 30", doubt: true },
    ];
    const s = { running: false, fresh: true, before, parts, toAdd: [] };
    // before the first set: «prima», beside, no number changed (TR-26)
    expect(liveAdvice(s)).toEqual({
      title: "prima",
      text: "sonno 6 h 30 · caffè prima 1",
    });
    expect(liveAdvice({ ...s, fresh: false })?.title).toBe("recuperi −10");
    expect(liveAdvice({ ...s, before: [] })?.title).toBe("recuperi −10");
    expect(liveAdvice({ ...s, fresh: false, running: true })).toBeNull();
    expect(
      liveAdvice({ ...s, fresh: false, parts: null, toAdd: ["petto: 6 serie"] }),
    ).toEqual({
      title: "da aggiungere",
      text: "petto: 6 serie",
    });
    expect(liveAdvice({ ...s, fresh: false, parts: null })).toBeNull();
    // nothing lost, nothing to add: no tile (Q-433 (b), PAT-63)
    const full = [p("progression", "progressi", 1, 0.4)];
    expect(liveAdvice({ ...s, fresh: false, parts: full })).toBeNull();
    expect(
      liveAdvice({ ...s, fresh: false, parts: full, toAdd: ["petto: 6 serie"] })?.title,
    ).toBe("da aggiungere");
  });
});

describe("the rare verbs by state (PAT-63, TR-07, ACT-15)", () => {
  const on = {
    take: () => {},
    cancel: () => {},
    remove: () => {},
  };
  const base = {
    live: true,
    running: false,
    fixed: false,
    on,
  };
  const keys = (c: Partial<typeof base>) => gymVerbs({ ...base, ...c }).map((a) => a.key);
  it("between two serie: nothing beside the key — the ramp is the foot's tile (Q-376 (a)), the esercizio's verbs are on its held chip (Q-364 (a)), the trash on the head's name (Q-581 (a))", () => {
    expect(keys({})).toEqual([]);
  });
  it("a chip held: change before its first serie, no «Dopo» (W-129 (32)), then only «Togli» the esercizio (Q-417 (a)), nothing of the sessione (Q-581 (a)); no «Chiudi», no «Salta» (his 6 Dec); each a tile with its icon (Q-364 (a))", () => {
    const f = () => {};
    const o = { skip: f, swap: f, drop: f };
    const v = (x: GymExercise, running = false) => chipVerbs({ x, running, on: o });
    const k = (...a: Parameters<typeof v>) => v(...a).map((t) => t.key);
    // no «Dopo» (W-129 (32)): another exercise's chip does it
    expect(k(ex())).toEqual(["swap", "drop"]);
    // begun: it can still be taken off, with its set
    expect(k(ex({ done: [set(0, 10, "30")] }))).toEqual(["drop"]);
    // nothing that takes away while a set runs
    expect(k(ex({ done: [set(0, 10, "30")] }), true)).toEqual([]);
    // one already skipped can be put back
    expect(v(ex({ skipped: true }))[1]!.label).toBe("Rimetti");
    expect(v(ex()).every((t) => t.icon.length > 0)).toBe(true);
    expect(
      v(ex())
        .filter((t) => t.danger)
        .map((t) => t.key),
    ).toEqual(["drop"]);
  });
  it("two words, two places (PAT-24, Q-581 (a), W-217): an esercizio's row takes out only itself, «Togli»; the sessione's own name deletes it, named whole, as a danger; neither while a serie runs", () => {
    let hit = "";
    const f = () => {};
    const row = (running: boolean) =>
      chipVerbs({
        x: ex(),
        running,
        on: { skip: f, swap: f, drop: () => (hit = "drop") },
      }).filter((t) => t.danger);
    const head = (running: boolean) =>
      headVerbs({ running, remove: () => (hit = "remove") });
    expect(row(false).map((t) => t.label)).toEqual(["Togli"]);
    expect(head(false).map((t) => [t.label, t.danger])).toEqual([
      ["Elimina la sessione", true],
    ]);
    row(false)[0]!.onClick();
    expect(hit).toBe("drop");
    head(false)[0]!.onClick();
    expect(hit).toBe("remove");
    expect([...row(true), ...head(true)]).toEqual([]);
  });
  it("a past serie lit: only «Togli» — its numbers change in place, no «Rifai» (his W-129 (5), TR-07)", () => {
    expect(keys({ fixed: true })).toEqual(["take"]);
    expect(keys({ fixed: true, running: true })).toEqual(["take"]);
  });
  it("a serie running: only «Annulla»; a session over: only the trash", () => {
    expect(keys({ running: true })).toEqual(["cancel"]);
    expect(keys({ live: false })).toEqual(["remove"]);
  });
});

describe("the look of the control (PAT-63, TR-07; his §20, Q-123 (a), Q-125 (1))", () => {
  const rest = { kind: "rest" as const, from: 0, seconds: 100, words: "" };

  it("the key's colour is the state: dim while the pausa runs, green from the instant it is over, the sessione's while a serie runs", () => {
    expect(keyTone({ kind: "idle" }, 0)).toBeUndefined();
    expect(keyTone({ kind: "set", from: 0 }, 12)).toBe("work");
    expect(keyTone(rest, 99)).toBe("wait");
    expect(keyTone(rest, 100.5)).toBeUndefined();
  });

  it("TR-02: a load typed by hand is kept as lifted, never moved onto the tap's step (W-222: 8 kg became 7,5)", () => {
    const put: [string, number][] = [];
    // his 16 Dec: «Alzate laterali con manubri», the last time 10 kg a dumbbell, his rack's
    // step there 2,5 kg — he typed 8
    const [reps, kg] = stepTiles({
      timed: false,
      reps: 10,
      dur: null,
      kg: 10,
      perDb: true,
      stepKg: 2.5,
      put: (k, v) => put.push([k, v]),
    });
    kg!.typed!.onSet(8);
    kg!.typed!.onSet(8.256);
    kg!.typed!.onSet(-3);
    reps!.typed!.onSet(7.6);
    expect(put).toEqual([
      ["kg", 8],
      ["kg", 8.26],
      ["kg", 0],
      ["reps", 8],
    ]);
  });

  it("the last time beside each number of the lit serie, one dumbbell's load when so; nothing without one", () => {
    const steps = stepTiles({
      timed: false,
      reps: 11,
      dur: null,
      kg: 15,
      perDb: true,
      stepKg: 1,
      put: () => {},
    });
    expect(withLast(steps, { reps: 10, loadKg: "28" }, true).map((s) => s.was)).toEqual([
      "10",
      "14",
    ]);
    expect(withLast(steps, { reps: 10, loadKg: null }, false).map((s) => s.was)).toEqual([
      "10",
      undefined,
    ]);
    expect(withLast(steps, undefined, false).every((s) => s.was === undefined)).toBe(
      true,
    );
  });

  it("the pausa's length: 15 s a tap onto the next quarter of a minute, from 15 s to 10 min", () => {
    const put: number[] = [];
    const t = restTile(79, (s) => put.push(s));
    expect(t.shown).toBe("1:19");
    t.less!.onClick();
    t.more!.onClick();
    expect(put).toEqual([75, 90]);
    expect(restTile(15, () => {}).less).toBeUndefined();
    expect(restTile(600, () => {}).more).toBeUndefined();
    const even: number[] = [];
    restTile(90, (s) => even.push(s)).less!.onClick();
    expect(even).toEqual([75]);
  });

  it("«1.000» typed in a count or in seconds is a thousand, never in a load (PAT-61)", () => {
    const [reps, kg] = stepTiles({
      timed: false,
      reps: 8,
      dur: null,
      kg: 40,
      perDb: false,
      stepKg: 2.5,
      put: () => {},
    });
    const [rest, setup] = [restTile(90, () => {}), setupTile(5, () => {})];
    expect([rest, setup, reps, kg].map((t) => t!.typed!.grouped)).toEqual([
      true,
      true,
      true,
      undefined,
    ]);
  });

  it("the time left: each working serie to do at his seconds a rep, the pausa between them, the change between esercizi; done and skipped count for nothing", () => {
    const t = { secPerRep: 3, transitionS: 60 };
    // 10 + 9 + 8 reps × 3 s, two pause of 100 s
    expect(secondsLeft([ex()], t)).toBe(81 + 200);
    // one set done: 9 + 8 reps, one pausa; a second exercise adds its own and one change
    const begun = ex({ done: [set(0, 10, "30")] });
    expect(secondsLeft([begun], t)).toBe(51 + 100);
    expect(secondsLeft([begun, ex({ entryId: "f" })], t)).toBe(151 + 281 + 60);
    expect(secondsLeft([begun, ex({ entryId: "f", skipped: true })], t)).toBe(151);
    // the pausa he stepped on an exercise
    expect(secondsLeft([begun], t, () => 130)).toBe(51 + 130);
    expect(secondsLeft([], t)).toBe(0);
  });
});

describe("the setup after «Parti» (TR-62; his W-105, 5 Dec)", () => {
  const setup = { kind: "setup" as const, from: 10_000, seconds: 5 };
  it("counts down on the key, in the work's colour, filling as it goes", () => {
    expect(keyClock(setup, 2)).toEqual({ clock: "0:03", share: 0.4 });
    expect(keyTone(setup, 2)).toBe("work");
  });
  it("hands over to the serie at its end, the serie's clock from that instant", () => {
    expect(setupEnd(setup, 14_999)).toBeNull();
    expect(setupEnd(setup, 15_400)).toBe(15_000);
    expect(setupEnd({ kind: "idle" }, 99_000)).toBeNull();
  });
  it("takes the same seconds off the serie's end, never before a second after its start", () => {
    expect(setEnd(60_000, 5, 20_000)).toBe(55_000);
    expect(setEnd(22_000, 5, 20_000)).toBe(21_000);
    expect(setEnd(60_000, 0, null)).toBe(60_000);
  });
  it("is stepped a second a tap, 0 to 60 s, with no − at 0", () => {
    const put: number[] = [];
    const t = setupTile(0, (v) => put.push(v));
    expect(t.less).toBeUndefined();
    t.more!.onClick();
    expect(put).toEqual([1]);
    expect(setupTile(60, () => {}).more).toBeUndefined();
    // held, typed by hand (PAT-13, W-251), never past its most
    expect(t.typed?.value).toBe("0");
    t.typed!.onSet(12.4);
    t.typed!.onSet(90);
    expect(put.slice(-2)).toEqual([12, 60]);
  });
});

describe("the foot's counts (PAT-63, Q-376 (a))", () => {
  const three = ex({
    proposed: [1, 2, 3].map((r) => ({ reps: 8 + r, loadKg: "30", durationS: null })),
  });
  it("+ repeats the last proposed serie, − cuts from the end, never under those done", () => {
    expect(withSets(three, 4, 0).proposed.map((p) => p.reps)).toEqual([9, 10, 11, 11]);
    expect(withSets(three, 2, 0).proposed.map((p) => p.reps)).toEqual([9, 10]);
    expect(withSets(three, 1, 2).proposed.length).toBe(2);
    expect(withSets(three, undefined, 0)).toBe(three);
  });
  it("a count tile: − and + only within its range, typed within it", () => {
    let got = -1;
    const t = countStep({
      key: "sets",
      label: "serie",
      icon: "stack-2",
      about: "serie:count",
      value: 1,
      least: 1,
      most: 2,
      save: (v) => (got = v),
    });
    expect(t.shown).toBe("1");
    expect(t.less).toBeUndefined();
    t.more!.onClick();
    expect(got).toBe(2);
    t.typed!.onSet(9);
    expect(got).toBe(2);
  });
});

describe("a text typed in each of the gym's tiles (W-279)", () => {
  /** What the tile saves of a typed text; null: refused. */
  const typed = (tile: (put: (n: number) => void) => DockStepTile, text: string) => {
    let got: number | null = null;
    const t = tile((n) => (got = n)).typed!;
    const n = readTyped(text, t.unit, t.grouped, t);
    if (n !== null) t.onSet(n);
    return got;
  };
  const own = (timed: boolean, at: number) => (put: (n: number) => void) =>
    stepTiles({
      ...{ timed, reps: 8, dur: 40, kg: 30, perDb: false, stepKg: 2.5 },
      put: (_, v) => put(v),
    })[at]!;
  const tiles = {
    reps: own(false, 0),
    dur: own(true, 0),
    kg: own(false, 1),
    setup: (put: (n: number) => void) => setupTile(5, put),
    rest: (put: (n: number) => void) => restTile(90, put),
    rir: (put: (n: number) => void) =>
      rirStep(
        null,
        set(0, 8, "30"),
        async (_, __, c) => (put(Number(c.rir)), null),
        () => {},
      ),
  };
  it.each<[string, (number | null)[]]>([
    //          reps  dur  kg    setup rest RIR
    ["1:30", [null, 90, null, 60, 90, null]],
    ["0", [null, null, 0, 0, null, 0]],
    ["7,5", [8, 10, 7.5, 8, 15, 4]],
    ["40 kg", [null, null, 40, null, null, null]],
    ["30 s", [null, 30, null, 30, 30, null]],
    ["12abc", [null, null, null, null, null, null]],
    ["", [null, null, null, null, null, null]],
  ])("«%s»", (text, want) => {
    const names = Object.keys(tiles);
    expect(Object.values(tiles).map((t, i) => [names[i], typed(t, text)])).toEqual(
      want.map((n, i) => [names[i], n]),
    );
  });
  it("the warm-ups typed are as many as typed, none too, never one step towards it", () => {
    const warm = { reps: 5, loadKg: "20" };
    const ramps = [[], [warm], [warm, warm], [warm, warm, warm]];
    const count = (ramp: number) => (put: (n: number) => void) =>
      footCounts({
        ...{ x: ex(), ramps, ramp, warmDone: 0, warmable: true, sets: () => {} },
        warm: put,
      })[1]!;
    expect(typed(count(3), "0")).toBe(0);
    expect(typed(count(1), "3")).toBe(3);
    expect(typed(count(2), "2")).toBe(2);
  });
});

describe("what the foot asks (PAT-63, TR-32, TR-33)", () => {
  const base = {
    live: true,
    fixed: null,
    quiet: false,
    after: null,
    fresh: true,
    readiness: null,
    change: async () => null,
    failed: () => {},
    ready: () => {},
  };
  const keys = (c: Partial<Parameters<typeof askedSteps>[0]>) =>
    askedSteps({ ...base, ...c }).map((t) => t.key);
  it("«come ti senti» before the first serie; RIR after a work serie, never after a warm-up", () => {
    expect(keys({})).toEqual(["ready"]);
    const e = ex();
    expect(keys({ fresh: false, after: { e, d: set(0, 10, "30") } })).toEqual(["rir"]);
    expect(keys({ fresh: false, after: { e, d: set(0, 10, "30", true) } })).toEqual([]);
  });
  it("a RIR says which serie it is of (W-129 (3): «il rir si riferisce solo all'ultima serie?»)", () => {
    const e = ex();
    const [t] = askedSteps({
      ...base,
      fresh: false,
      after: { e, d: set(2, 8, "30") },
      whose: () => "Lat pulldown, serie 3 di 3",
    });
    expect(t!.label).toBe("RIR · Lat pulldown, serie 3 di 3");
  });
  it("nothing while a serie runs, nor in a sessione over", () => {
    expect(keys({ quiet: true })).toEqual([]);
    expect(keys({ live: false })).toEqual([]);
  });
});

describe("one side at a time: the side follows his taps (W-129, 16)", () => {
  it("first side while the serie runs, the change in the setup after it, then the second side", async () => {
    const { sideStage } = await import("./gym-control");
    // the setup before the first side: no side yet
    expect(sideStage(true, "setup", false)).toBeNull();
    expect(sideStage(true, "set", false)).toBe(1);
    expect(sideStage(true, "setup", true)).toBe(0);
    expect(sideStage(true, "set", true)).toBe(2);
    // a pausa, and an exercise of both sides together: none
    expect(sideStage(true, "rest", true)).toBeNull();
    expect(sideStage(false, "set", false)).toBeNull();
  });
});
