import { describe, expect, it } from "vitest";
import { DEFAULT_TIMING } from "@lifeos/core/engines/training";
import type { DayItem } from "@lifeos/core/day";
import { item } from "@lifeos/core/day/test-day";
import { adviseExercise } from "@lifeos/core/training";
import type { HistorySession, HistorySet } from "@lifeos/core/training/history";
import { seeded } from "@lifeos/core/verbs/property";
import { stepOf } from "./present";
import {
  adviser,
  exerciseScores,
  pastProgressions,
  placesToday,
  scoredExercise,
  sessionTrend,
} from "./session-score";

const set = (reps: number, kg: string): HistorySet => ({
  reps,
  loadKg: kg,
  rir: null,
  warmup: false,
  side: null,
  durationS: null,
  startedAt: null,
  endedAt: null,
});
const session = (day: string, reps: number[]): HistorySession => ({
  day,
  sessionId: "s" + day,
  place: 0,
  sets: reps.map((r) => set(r, "60")),
});

// R-298 (3): his usual progressione, each past session against what was proposed from the ones
// before it (MOD-43 history reference, TR-30).
describe("pastProgressions (MOD-43, TR-30)", () => {
  const advise = (_: string, h: readonly HistorySession[]) =>
    adviseExercise({
      pattern: "horizontal_press",
      unilateral: false,
      history: h,
      timing: { ...DEFAULT_TIMING, learnt: {} } as never,
    });
  it("one share per past session, oldest first, the last six", () => {
    const days = ["01", "03", "05", "07", "09", "11", "13", "15"];
    const h = days.map((d, i) => session("2026-11-" + d, [8 + (i % 2), 7, 6]));
    const out = pastProgressions(new Map([["press", h]]), advise);
    expect(out).toHaveLength(6);
    for (const x of out) expect(x === null || (x >= 0 && x <= 1)).toBe(true);
  });
  it("nothing to compare, no share", () => {
    expect(pastProgressions(new Map(), advise)).toEqual([]);
  });
});

// A5, his §141 and 27 Nov: an exercise's own score in each session, the session's criteria on it
describe("exerciseVoti (A5; Q-57 (a))", () => {
  const advise = (_: string, h: readonly HistorySession[]) =>
    adviseExercise({
      pattern: "horizontal_press",
      unilateral: false,
      history: h,
      timing: { ...DEFAULT_TIMING, learnt: {} } as never,
    });
  it("one voto per session with work sets, newest first, each 0–100", () => {
    const h = ["01", "04", "08"].map((d) => session("2026-11-" + d, [10, 9, 8]));
    const out = exerciseScores(
      new Map([["press", h]]),
      advise,
      () => null,
      {} as never,
    ).get("press")!;
    expect(out.map((x) => x.day)).toEqual(["2026-11-08", "2026-11-04", "2026-11-01"]);
    for (const x of out) {
      expect(x.score.value).toBeGreaterThanOrEqual(0);
      expect(x.score.value).toBeLessThanOrEqual(100);
    }
  });
  it("a session of warm-ups only has none", () => {
    const warm = {
      ...session("2026-11-02", [10]),
      sets: [{ ...set(10, "20"), warmup: true }],
    };
    expect(
      exerciseScores(new Map([["press", [warm]]]), advise, () => null, {} as never).get(
        "press",
      ),
    ).toEqual([]);
  });
});

// VIS-115, Q-182 (a): a session's time chart, its routine's sessions, this one last
describe("sessionTrend (VIS-115; Q-182 (a))", () => {
  const advise = (_: string, h: readonly HistorySession[]) =>
    adviseExercise({
      pattern: "horizontal_press",
      unilateral: false,
      history: h,
      timing: { ...DEFAULT_TIMING, learnt: {} } as never,
    });
  const h = ["01", "04", "08"].map((d) => session("2026-11-" + d, [10, 9, 8]));
  const past = new Map(
    h.map((x, i) => [
      x.sessionId,
      // the second is another routine's: left out
      { day: x.day, routine: i === 1 ? "push" : "pull", work: 3 },
    ]),
  );
  const now = { day: "2026-11-12", work: 4, voto: 80 };
  it("its scheda's sessions only, oldest first, each with its volume and voto; this one last", () => {
    const t = sessionTrend(
      { byExercise: new Map([["row", h]]), past },
      "pull",
      advise,
      () => null,
      {} as never,
      now,
    )!;
    expect(t.days).toEqual(["2026-11-01", "2026-11-08", "2026-11-12"]);
    expect(t.volume).toEqual([3, 3, 4]);
    expect(t.voto.at(-1)).toBe(80);
    for (const v of t.voto.slice(0, -1)) expect(v).toBeGreaterThanOrEqual(0);
  });
  it("a scheda of the day, no working serie yet: no point for today (Q-407 (a), PAT-106)", () => {
    const by = { byExercise: new Map([["row", h]]), past };
    const t = sessionTrend(by, "pull", advise, () => null, {} as never, {
      ...now,
      work: 0,
      voto: null,
    })!;
    expect(t.days).toEqual(["2026-11-01", "2026-11-08"]);
    expect(t.volume).toEqual([3, 3]);
    expect(t.voto).toHaveLength(2);
    // one past session alone is one point: no chart
    const one = new Map([...past].slice(0, 1));
    expect(
      sessionTrend({ ...by, past: one }, "pull", advise, () => null, {} as never, {
        ...now,
        work: 0,
        voto: null,
      }),
    ).toBeNull();
  });
  it("no scheda, or none before it: no chart", () => {
    expect(
      sessionTrend(
        { byExercise: new Map(), past },
        null,
        advise,
        () => null,
        {} as never,
        now,
      ),
    ).toBeNull();
    expect(
      sessionTrend(
        { byExercise: new Map(), past },
        "legs",
        advise,
        () => null,
        {} as never,
        now,
      ),
    ).toBeNull();
  });
});

describe("the serie he set for today (Q-379 (a), PAT-63)", () => {
  const three = [9, 10, 11].map((reps) => ({ reps, loadKg: "30", durationS: null }));
  const a = {
    proposed: three,
    role: "compound",
    restS: 90,
    afterPairS: null,
  } as unknown as Parameters<typeof scoredExercise>[1];
  const item = (values: Record<string, string>, done: number) =>
    ({
      values,
      sets: Array.from({ length: done }, () => ({
        reps: 10,
        loadKg: "30",
        warmup: false,
        rir: null,
        side: null,
        startedAt: null,
        endedAt: null,
      })),
    }) as unknown as Parameters<typeof scoredExercise>[0];
  it("the voto counts against his count, not the proposed one", () => {
    expect(scoredExercise(item({ sets: "2" }, 2), a, false).proposed).toHaveLength(2);
    expect(scoredExercise(item({ sets: "4" }, 0), a, false).proposed).toHaveLength(4);
    expect(scoredExercise(item({}, 0), a, false).proposed).toHaveLength(3);
  });
  it("his count wins over a tired day's one fewer; never under what is done", () => {
    expect(scoredExercise(item({ sets: "3" }, 0), a, true).proposed).toHaveLength(3);
    expect(scoredExercise(item({}, 0), a, true).proposed).toHaveLength(2);
    expect(scoredExercise(item({ sets: "1" }, 2), a, false).proposed).toHaveLength(2);
  });
});

// Q-638 (a): the gym, the voto and the Library ask at the exercise's place
describe("like with like (TR-20, Q-638 (a))", () => {
  const byId = new Map(
    ["pushdown", "overhead", "run"].map((id) => [
      id,
      { kind: id === "run" ? "cardio" : null, muscles: ["triceps"] },
    ]),
  );
  const child = (id: string, sets: unknown[] = []) =>
    item("session_exercise", {
      id,
      item: { id, name: id } as DayItem["item"],
      sets: sets as DayItem["sets"],
    });
  const done = (minute: number) => ({
    ...set(10, "20"),
    startedAt: new Date(Date.UTC(2026, 2, 2, 8, minute)),
    done: true,
  });

  it("a reorder in the gym changes the places; a set done says the order from then on", () => {
    const [a, b, run] = [child("pushdown"), child("overhead"), child("run")];
    expect([...placesToday([run, a, b], byId).values()]).toEqual([0, 0, 1]);
    expect(Object.fromEntries(placesToday([b, a], byId))).toEqual({
      overhead: 0,
      pushdown: 1,
    });
    expect(
      Object.fromEntries(placesToday([a, child("overhead", [done(0)])], byId)),
    ).toEqual({ overhead: 0, pushdown: 1 });
    // a set not done yet begins nothing
    expect(
      Object.fromEntries(
        placesToday([a, child("overhead", [{ ...done(0), done: false }])], byId),
      ),
    ).toEqual({ overhead: 1, pushdown: 0 });
  });

  it("the voto of a swapped session is judged on the last one at its place", () => {
    const at = (day: string, place: number, reps: number[]) => ({
      ...session(day, reps),
      place,
    });
    const h = [
      at("2026-11-01", 0, [10, 10, 9]),
      at("2026-11-04", 1, [6, 5, 5]),
      at("2026-11-08", 0, [10, 10, 10]),
      at("2026-11-11", 1, [6, 6, 5]),
    ];
    const seen: (readonly [string, number])[] = [];
    const advise = (
      _: string,
      before: readonly HistorySession[],
      now: Pick<HistorySession, "place" | "day">,
    ) => {
      const a = adviseExercise({
        pattern: "horizontal_press",
        unilateral: false,
        history: before,
        now,
        timing: { ...DEFAULT_TIMING, learnt: {} } as never,
      });
      seen.push([now.day, a.last[0]?.reps ?? 0]);
      return a;
    };
    const scores = exerciseScores(new Map([["press", h]]), advise, () => null, {
      session: undefined,
    } as never).get("press")!;
    expect(seen).toEqual([
      ["2026-11-01", 0],
      ["2026-11-04", 10],
      ["2026-11-08", 10],
      ["2026-11-11", 6],
    ]);
    // both swaps back carry on from their own place: full marks for the progressione
    const share = (day: string) =>
      scores
        .find((v) => v.day === day)!
        .score.parts.find((p) => p.key === "progression")!;
    expect(share("2026-11-11")).toMatchObject({ score: 1 });
  });
});

// W-237 A1: an advice is given from memory only where it is the one made now
describe("adviser, remembered", () => {
  it("gives what adviseExercise gives, on 3.000 asks of few histories", () => {
    const r = seeded(241);
    const at = (n: number) => Date.UTC(2026, 9, 1) + n * 1000;
    const histories = Array.from({ length: 6 }, (_, k) =>
      Array.from({ length: 7 }, (_, i): HistorySession => {
        // some with their sets' clock, so the exercise knows its own pace; some without
        const timed = k % 2 === 0;
        return {
          day: `2026-10-${String(1 + i * 4).padStart(2, "0")}`,
          sessionId: `s${k}-${i}`,
          place: r.int(0, 1),
          sets: Array.from({ length: r.int(1, 4) }, (_, j) => ({
            ...set(r.int(5, 12), r.pick(["50", "60", "62.5"])),
            rir: r.pick([null, 1, 3]),
            startedAt: timed ? at(i * 9_000 + j * 200) : null,
            endedAt: timed ? at(i * 9_000 + j * 200 + r.int(20, 60)) : null,
          })),
        };
      }),
    );
    const exercise = (id: string, unilateral: boolean, restS: number | null) =>
      ({
        id,
        name: id,
        pattern: r.pick(["horizontal_press", "curl", null]),
        unilateral,
        equipment: r.pick(["dumbbell", "barbell", null]),
        loadStepKg: null,
        restS,
        setupS: null,
      }) as never as Parameters<typeof adviser>[0] extends ReadonlyMap<string, infer E>
        ? E
        : never;
    const byId = new Map(
      ["a", "b", "c", "d"].map((id, i) => [
        id,
        exercise(id, i % 2 === 0, i === 3 ? 90 : null),
      ]),
    );
    const paces = new Set<number>();
    for (let i = 0; i < 3_000; i += 1) {
      const id = r.pick([...byId.keys(), "none"]);
      const e = byId.get(id);
      const upTo = r.int(0, 7);
      // as a new read gives them: other objects, equal
      const h = structuredClone(r.pick(histories).slice(0, upTo));
      const now = { place: r.int(0, 1), day: "2026-11-02" };
      const timing = { ...DEFAULT_TIMING, secPerRep: r.pick([2.5, 3, 4.2]) };
      const got = adviser(byId, timing, null)(id, h, now);
      // one side's seconds say the pace it was counted at
      if (got.sideS) paces.add(got.sideS / (got.proposed[0]?.reps ?? 1));
      expect(got).toEqual(
        adviseExercise({
          pattern: e?.pattern ?? null,
          unilateral: e?.unilateral ?? false,
          step: stepOf(e?.name ?? "", e, h, null),
          history: h,
          now,
          timing,
          settings: { restS: e?.restS ?? undefined, setupS: undefined },
        }),
      );
    }
    expect(paces.size).toBeGreaterThan(4);
  });
});
