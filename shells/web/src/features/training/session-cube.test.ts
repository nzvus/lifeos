import { describe, expect, it } from "vitest";
import type { DayItem } from "@lifeos/core/day";
import { item as entry } from "@lifeos/core/day/test-day";
import { missingVolume, weekVolume } from "@lifeos/core/engines/training/session";
import type { TrainingHistory } from "@lifeos/core/training/history";
import { gymCard } from "./GymK";
import { MUSCLE_WORDS } from "./present";
import { cubeOfExercise, sessionCube, WEEK_BAND, weekGroups } from "./session-cube";
import { drawnAsCube, drawnAsRoutine } from "./session-score";

const item = (more: Partial<DayItem>) => entry("session", more);
const set = (reps: number, kg: string, more: Record<string, unknown> = {}) =>
  ({
    reps,
    loadKg: kg,
    warmup: false,
    durationS: null,
    rir: null,
    side: null,
    startedAt: null,
    endedAt: null,
    done: true,
    ...more,
  }) as unknown as DayItem["sets"][number];
const hist = (
  sets: { reps: number; loadKg: string }[],
  day: string,
  sessionId = "s",
) => ({
  day,
  sessionId,
  before: 0,
  place: 0,
  sets: sets.map((x) => ({
    ...x,
    rir: null,
    warmup: false,
    side: null,
    durationS: null,
    startedAt: null,
    endedAt: null,
  })),
});

describe("a session as its cube (PAT-106; MOD-62, TR-21, TR-25)", () => {
  const bench = item({
    id: "b",
    item: { id: "bench", name: "Panca" } as DayItem["item"],
    sets: [
      set(10, "20", { warmup: true }),
      set(8, "62.5", { endedAt: new Date("2026-11-08T10:00:00Z") }),
      set(8, "60", { startedAt: new Date("2026-11-08T10:02:00Z") }),
    ],
  });
  const row = item({
    id: "r",
    item: { id: "row", name: "Rematore" } as DayItem["item"],
    sets: [set(10, "50")],
  });
  const history: TrainingHistory = {
    byExercise: new Map([
      ["bench", [hist([{ reps: 8, loadKg: "60" }], "2026-11-01")]],
      ["row", [hist([{ reps: 10, loadKg: "50" }], "2026-11-01")]],
    ]),
    sessions: [],
    past: new Map([["s", { day: "2026-11-01", routine: "push", work: 2 }]]),
  };
  const muscles = new Map([
    ["bench", ["chest", "triceps"]],
    ["row", ["upper_back"]],
  ]);
  const cube = sessionCube(
    item({
      item: { id: "push", name: "Push" } as DayItem["item"],
      children: [bench, row],
    }),
    history,
    muscles,
    [
      { exerciseId: "bench", sets: 6 },
      { exerciseId: "row", sets: 12 },
    ],
    "2026-11-08",
    [
      [
        { reps: 8, loadKg: "62.5", durationS: null },
        { reps: 8, loadKg: "62.5", durationS: null },
      ],
    ],
  );

  it("ACT-14, TR-22: each set's work is load × reps, the last time its ghost, the rest before it measured", () => {
    const p = cube.parts[0]!;
    expect(p.sets.map((s) => [s.work, !!s.warmup])).toEqual([
      [200, true],
      [500, false],
      [480, false],
    ]);
    expect(p.last.map((s) => s.work)).toEqual([480]);
    // with its load: the gym's bars stand by kilos (W-129 (26))
    expect(p.last.every((s) => Number(s.load?.replace(",", ".")) > 0)).toBe(true);
    expect(p.sets[2]!.restS).toBe(120);
  });

  it("the last time's day: its newest session's, or the one the proposal started from (TR-20, PAT-115)", () => {
    expect(cube.parts[0]!.lastDay).toBe(history.byExercise.get("bench")!.at(-1)!.day);
    const older = history.byExercise.get("bench")![0]!.sets;
    const from = (day: string | null) =>
      sessionCube(
        item({ children: [bench] }),
        history,
        muscles,
        [],
        "2026-11-08",
        [],
        [older],
        [day],
      ).parts[0]!;
    expect(from("2026-10-02").lastDay).toBe("2026-10-02");
    expect("lastDay" in from(null)).toBe(false);
  });

  it("his most reps at each load before the sessione, by the load as a bar writes it (Q-432 (a), TR-23)", () => {
    expect(cube.parts[0]!.records).toEqual({ "60": 8 });
    expect(cube.parts[1]!.records).toEqual({ "50": 10 });
  });

  it("the record's line in words: the best e1RM before the session, or the reps; none before, null (PAT-115)", () => {
    // 60 kg × 8: Epley's 76
    expect(cube.parts[0]!.before?.replace(/\u00a0/g, " ")).toBe("76 kg di e1RM");
    const one = (past: TrainingHistory["byExercise"], sets: DayItem["sets"]) =>
      sessionCube(
        item({ children: [item({ id: "b", item: bench.item, sets })] }),
        { ...history, byExercise: past },
        muscles,
        [],
        "2026-11-08",
      ).parts[0]!.before;
    expect(one(new Map(), bench.sets)).toBeNull();
    const bare = (reps: number | null, durationS: number | null) =>
      [{ ...set(1, "0"), loadKg: null, reps, durationS }] as unknown as DayItem["sets"];
    const past = (reps: number | null, durationS: number | null) =>
      new Map([
        ["bench", [{ ...hist([], "2026-11-01"), sets: bare(reps, durationS) }]],
      ]) as unknown as TrainingHistory["byExercise"];
    expect(one(past(36, null), bare(30, null))).toBe("36 ripetizioni");
    expect(one(past(null, 90), bare(null, 60))).toBe("1:30");
  });

  it("a new best e1RM is a record; its change against the best before is a number, drawn as chevrons (§289)", () => {
    expect(cube.parts[0]!.best).toMatchObject({ record: true });
    expect(cube.parts[0]!.best!.delta).toBeGreaterThan(0);
    expect(cube.parts[0]!.sets[1]!.record).toBe(true);
    expect(cube.parts[1]!.best).toMatchObject({ record: false, delta: 0 });
    expect(cube.parts[0]!.sets[1]!.load).toBe("62,5");
  });

  it("each muscle of the session: its week's sets by the main muscle, against 10–20", () => {
    expect(cube.groups.map((g) => [g.name, g.sets])).toEqual([
      ["petto", 6],
      ["parte alta della schiena", 12],
    ]);
    expect(cube.groups[0]!.band).toEqual(WEEK_BAND);
    // the end of the session asks every muscle of the week, the least first, by the same count:
    // one trained on another day too (TR-34), and the cube's are among them
    const week = weekGroups(
      [
        { exerciseId: "bench", sets: 6 },
        { exerciseId: "row", sets: 12 },
        { exerciseId: "squat", sets: 3 },
      ],
      new Map([...muscles, ["squat", ["quads", "glutes"]]]),
    );
    expect(week.map((g) => [g.name, g.sets])).toEqual([
      ["quadricipiti", 3],
      ["petto", 6],
      ["parte alta della schiena", 12],
    ]);
    expect(week).toEqual(expect.arrayContaining(cube.groups));
  });

  it("the card, the end of the session and «da aggiungere» say one number: indirect sets ½ (TR-25, TR-34)", () => {
    const used = [
      { id: "row", name: "Rematore", muscles: ["upper_back", "biceps"] },
      { id: "curl", name: "Curl", muscles: ["biceps", "forearms"] },
      { id: "bench", name: "Panca", muscles: ["chest", "triceps"] },
      { id: "push", name: "Pushdown", muscles: ["triceps"] },
    ];
    const names = new Map(used.map((e) => [e.id, e.muscles]));
    // the pushdown is one of the month's, not of this week: its muscle has half the bench's
    const days = [
      { exerciseId: "row", sets: 7 },
      { exerciseId: "curl", sets: 2 },
      { exerciseId: "bench", sets: 3 },
      { exerciseId: "push", sets: 0 },
    ];
    const all = weekGroups(days, names).map((g) => [g.name, g.sets]);
    // a muscle trained only indirectly (forearms) has no exercise of its own to add: no row
    expect(all).toEqual([
      ["tricipiti", 1.5],
      ["petto", 3],
      ["bicipiti", 5.5],
      ["parte alta della schiena", 7],
    ]);
    const add = missingVolume(weekVolume(days, names), used);
    expect(add.map((x) => [MUSCLE_WORDS[x.muscle], x.sets])).toEqual(all);
  });

  it("each set stands against the record before today, beside what was proposed; the muscle is its colour (§287)", () => {
    const p = cube.parts[0]!;
    // before: 8 × 60 → e1RM 76; 8 × 62,5 over it
    expect(p.sets[1]!.pct).toBeGreaterThan(1);
    expect(p.sets[2]!.pct).toBeCloseTo(1, 5);
    // the proposal is drawn as written, beside the set done in its place
    expect(p.plan.map((x) => [x.warmup ?? false, x.label])).toEqual([
      [true, ""],
      [false, p.sets[1]!.label],
      [false, p.sets[1]!.label],
    ]);
    expect(p.hue).toBe("chest");
    expect(cube.groups.map((g) => g.hue)).toEqual(["chest", "back"]);
  });

  it("the sessions over time: each earlier day's work of these exercises split by exercise, today last", () => {
    const [b, r] = cube.parts.map((p) => p.key);
    expect(cube.sessions).toEqual([
      { work: 980, parts: { [b!]: 480, [r!]: 500 } },
      { work: 1480, today: true, parts: { [b!]: 980, [r!]: 500 } },
    ]);
  });
});

describe("the sessions over time are its routine's (VIS-115, Q-182 (a); found 24 Dec)", () => {
  // made up: a Push and a Pull share the shoulder raise; the Pull came last
  const of = (id: string, sets: DayItem["sets"] = []) =>
    item({ id, item: { id, name: id } as DayItem["item"], sets });
  const at = (day: string, routine: string | null) => ({
    day: day as `${number}-${number}-${number}`,
    routine,
    work: 1,
  });
  const history: TrainingHistory = {
    byExercise: new Map([
      ["press", [hist([{ reps: 10, loadKg: "50" }], "2026-11-01", "push-1")]],
      [
        "raise",
        [
          hist([{ reps: 10, loadKg: "10" }], "2026-11-01", "push-1"),
          hist([{ reps: 10, loadKg: "12" }], "2026-11-03", "pull-1"),
          hist([{ reps: 10, loadKg: "14" }], "2026-11-04", "none-1"),
          // the same day as a Pull: two sessions, never one column
          hist([{ reps: 10, loadKg: "20" }], "2026-11-05", "push-2"),
          hist([{ reps: 10, loadKg: "30" }], "2026-11-05", "pull-2"),
        ],
      ],
    ]),
    sessions: [],
    past: new Map([
      ["push-1", at("2026-11-01", "push")],
      ["pull-1", at("2026-11-03", "pull")],
      ["none-1", at("2026-11-04", null)],
      ["push-2", at("2026-11-05", "push")],
      ["pull-2", at("2026-11-05", "pull")],
    ]),
  };
  const cubeOf = (routine: string | null) =>
    sessionCube(
      item({
        item: routine ? ({ id: routine, name: routine } as DayItem["item"]) : null,
        children: [of("press"), of("raise", [set(10, "15")])],
      }),
      history,
      new Map(),
      [],
      "2026-11-08",
    );

  it("a Push stands beside the Pushes, never a Pull that shares an exercise", () => {
    expect(cubeOf("push").sessions.map((s) => s.work)).toEqual([600, 200, 150]);
  });
  it("a session of no routine stands alone: no other is known to be the same", () => {
    expect(cubeOf(null).sessions).toEqual([
      { work: 150, today: true, parts: { "press:0": 0, "raise:1": 150 } },
    ]);
  });
  it("the gym says no «l'ultima» when there is none, and the right one when there is (TR-22)", () => {
    const unit = (cube: ReturnType<typeof cubeOf>) =>
      gymCard({
        cube,
        at: 0,
        x: undefined,
        exercises: [],
        title: "Push",
        lit: -1,
        rest: { work: 90, warm: 60 },
        onPick: () => {},
      }).session!.heads[0]!.unit;
    expect(unit(cubeOf("push"))).toBe("0,2 t l’ultima");
    expect(unit(cubeOf(null))).toBe("t");
  });
});

describe("which sessions are drawn as their box with a cube (R-291 (a), his 25 Nov)", () => {
  const ex = item({
    id: "e",
    item: { id: "bench", name: "Panca" } as DayItem["item"],
    sets: [set(8, "60")],
  });
  const at = new Date("2026-11-25T07:00:00Z");
  it("a finished one, and one left halfway to resume — never the old box", () => {
    expect(drawnAsCube(item({ status: "done", children: [ex] }))).toBe(true);
    // «in corso · Riprendi»: begun, not ended, still planned (core/training/write.ts)
    expect(
      drawnAsCube(item({ status: "planned", start: at, end: null, children: [ex] })),
    ).toBe(true);
  });
  it("not one only planned, nor one without a working set", () => {
    expect(drawnAsCube(item({ status: "planned", children: [ex] }))).toBe(false);
    const warm = item({ ...ex, sets: [set(10, "20", { warmup: true })] });
    expect(drawnAsCube(item({ status: "done", children: [warm] }))).toBe(false);
  });
});

describe("which sessions open as their scheda of the day (Q-407 (a), PAT-106; his W-139)", () => {
  const bare = item({ id: "e", item: { id: "bench", name: "Panca" } as DayItem["item"] });
  const at = new Date("2026-12-05T07:00:00Z");
  it("one not fatto with its esercizi and no working serie: put ahead, or begun and left", () => {
    expect(drawnAsRoutine(item({ status: "planned", children: [bare] }))).toBe(true);
    expect(
      drawnAsRoutine(item({ status: "planned", start: at, end: null, children: [bare] })),
    ).toBe(true);
    // only warm-ups so far: still its routine
    const warm = item({ ...bare, sets: [set(10, "20", { warmup: true })] });
    expect(
      drawnAsRoutine(item({ status: "planned", start: at, end: null, children: [warm] })),
    ).toBe(true);
  });
  it("never one with a working serie (its cube), a fatto one, or one with no esercizio", () => {
    const done = item({ ...bare, sets: [set(8, "60")] });
    expect(
      drawnAsRoutine(item({ status: "planned", start: at, end: null, children: [done] })),
    ).toBe(false);
    expect(drawnAsRoutine(item({ status: "done", children: [bare] }))).toBe(false);
    expect(drawnAsRoutine(item({ status: "planned", children: [] }))).toBe(false);
  });
});

describe("cubeOfExercise (PAT-106 in an esercizio's box, his 27 Nov)", () => {
  const set = { work: 600, label: "10 × 60 kg" };
  const d = {
    parts: [
      {
        key: "a:0",
        name: "Panca",
        groups: ["petto"],
        sets: [set],
        last: [],
        plan: [],
        over: [],
      },
      {
        key: "b:1",
        name: "Curl",
        groups: ["bicipiti"],
        sets: [set],
        last: [],
        plan: [],
        over: [],
      },
    ],
    groups: [
      { name: "petto", sets: 9, band: [10, 20] as [number, number] },
      { name: "bicipiti", sets: 6, band: [10, 20] as [number, number] },
    ],
    sessions: [
      { work: 900, parts: { "a:0": 0, "b:1": 900 } },
      { work: 1500, parts: { "a:0": 600, "b:1": 900 } },
      { work: 1200, today: true, parts: { "a:0": 600, "b:1": 600 } },
    ],
    words: {} as never,
  };
  // newest first, as `readExerciseLog` gives it
  const log = [
    { day: "2026-11-09", sets: [{ reps: 10, loadKg: "99" }] },
    {
      day: "2026-11-05",
      sets: [
        { reps: 10, loadKg: "60" },
        { reps: 5, loadKg: "40" },
      ],
    },
    { day: "2026-11-03", sets: [{ reps: 12, loadKg: null }] },
    { day: "2026-11-01", sets: [{ reps: 10, loadKg: "50" }] },
    { day: "2026-07-01", sets: [{ reps: 10, loadKg: "40" }] },
  ];
  it("keeps its part, its main muscle, and its own sessions of any routine in the 12 weeks", () => {
    const c = cubeOfExercise(d, "a", log, "2026-11-08")!;
    expect(c.parts.map((p) => p.key)).toEqual(["a:0"]);
    expect(c.groups.map((g) => g.name)).toEqual(["petto"]);
    expect(c.sessions).toEqual([
      { work: 500, parts: { "a:0": 500 } },
      { work: 800, parts: { "a:0": 800 } },
      { work: 600, today: true, parts: { "a:0": 600 } },
    ]);
  });
  it("is null for an esercizio the session does not hold", () => {
    expect(cubeOfExercise(d, "z", log, "2026-11-08")).toBeNull();
  });
});

describe("a set's height on the cube (PAT-106)", () => {
  it("over 12 reps it is still drawn at its height (no estimate of a maximum there, so no record)", async () => {
    const { heightOf } = await import("./session-cube");
    expect(heightOf(10, 30)).toBeCloseTo(40, 5);
    expect(heightOf(13, 10)).toBeCloseTo(10 * (1 + 13 / 30), 5);
    expect(heightOf(8, 0)).toBeNull();
    expect(heightOf(null, 30)).toBeNull();
  });
});

describe("a set with no load stands by its reps (TR-21, PAT-106; W-34, his 30 Nov)", () => {
  // his leg raises: 12 · 11 · 10 on 28 Nov, 13 · 12 · 11 on 30 Nov, never a load
  const bare = (reps: number) => set(reps, null as unknown as string);
  const raises = item({
    id: "l",
    item: { id: "raises", name: "Hanging folded legs raises" } as DayItem["item"],
    sets: [bare(13), bare(12), bare(11)],
  });
  const past = hist(
    [12, 11, 10].map((reps) => ({ reps, loadKg: null as unknown as string })),
    "2026-11-28",
  );
  const cube = sessionCube(
    item({ children: [raises] }),
    { byExercise: new Map([["raises", [past]]]), sessions: [], past: new Map() },
    new Map([["raises", ["abs"]]]),
    [],
    "2026-11-30",
    [
      [
        { reps: 13, loadKg: null, durationS: null },
        { reps: 12, loadKg: null, durationS: null },
        { reps: 11, loadKg: null, durationS: null },
      ],
    ],
  );
  const p = cube.parts[0]!;

  it("each bar is its reps against his best before today; the last time beside it the same way", () => {
    expect(p.sets.map((s) => s.pct)).toEqual([13 / 12, 1, 11 / 12]);
    expect(p.last.map((s) => s.pct)).toEqual([1, 11 / 12, 10 / 12]);
    expect(p.plan.map((s) => s.pct)).toEqual([13 / 12, 1, 11 / 12]);
  });

  it("more reps than ever is a record (TR-23); no e1RM tile or trend, which are kilos", () => {
    expect(p.sets[0]!.record).toBe(true);
    expect(p.sets[1]!.record).toBeUndefined();
    expect(p.best).toBeUndefined();
    expect(p.over).toEqual([]);
  });
});
