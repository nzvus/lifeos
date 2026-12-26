// What he typed for a set not done yet, and a pair's first side, outlive a reload: a phone drops
// the tab between sets (the twins of gym-5, audit of 24 Dec; TR-07, TR-13). The real screen drawn
// by a small React: state by its place, effects after each draw; a reload is a new screen on the
// same phone (its localStorage).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CubeData } from "@lifeos/kit";

const fake = vi.hoisted(() => {
  type Slot = { v?: unknown; deps?: unknown[] | undefined; off?: unknown };
  let slots: Slot[] = [];
  let at = 0;
  let after: (() => void)[] = [];
  let moved = false;
  const slot = (init: () => Slot) => (slots[at++] ??= init());
  const useState = (init: unknown) => {
    const s = slot(() => ({ v: typeof init === "function" ? init() : init }));
    const set = (n: unknown) => {
      const v = typeof n === "function" ? (n as (v: unknown) => unknown)(s.v) : n;
      if (!Object.is(v, s.v)) moved = true;
      s.v = v;
    };
    return [s.v, set];
  };
  const useEffect = (run: () => unknown, deps?: unknown[]) => {
    const s = slot(() => ({}));
    const same = s.deps && deps?.every((d, i) => Object.is(d, s.deps![i]));
    if (same) return;
    s.deps = deps;
    after.push(() => {
      if (typeof s.off === "function") s.off();
      s.off = run();
    });
  };
  return {
    react: {
      useState,
      useReducer: (r: (s: unknown, e: unknown) => unknown, init: unknown) => {
        const [v, set] = useState(init) as [
          unknown,
          (f: (s: unknown) => unknown) => void,
        ];
        return [v, (e: unknown) => set((s) => r(s, e))];
      },
      useRef: (v: unknown) => slot(() => ({ v: { current: v } })).v,
      useCallback: (f: unknown) => f,
      useMemo: (f: () => unknown) => f(),
      useContext: (c: { _currentValue: unknown }) => c._currentValue,
      useEffect,
      useLayoutEffect: () => {},
    },
    /** Drawn until nothing moves, its effects run. */
    draw<T>(f: () => T): T {
      for (let n = 0; ; n++) {
        at = 0;
        moved = false;
        const tree = f();
        const run = after;
        after = [];
        run.forEach((r) => r());
        if (!moved || n > 9) return tree;
      }
    },
    leave() {
      for (const s of slots) if (typeof s.off === "function") s.off();
      slots = [];
    },
  };
});
vi.mock("react", async (orig) => ({ ...(await orig<object>()), ...fake.react }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("./pausa-push", () => ({ usePausaPush: () => {} }));

import { Gym } from "./Gym";
import type { DoneSet, GymActions, GymExercise } from "./gym-types";

const T0 = 1_800_000_000_000;
const done = (position: number): DoneSet => ({
  position,
  reps: 8,
  loadKg: "40",
  rir: 3,
  durationS: null,
  warmup: false,
  loadEntry: "total",
  restBeforeS: null,
  endedAt: T0 - 30_000,
});
const planned = { reps: 8, loadKg: "40", durationS: null };
const exercise = (over: Partial<GymExercise> = {}): GymExercise => ({
  entryId: "e",
  exerciseId: "x",
  name: "Rematore",
  pattern: null,
  of: {},
  unilateral: false,
  dumbbells: false,
  stepKg: 2.5,
  proposed: [planned, planned, planned] as GymExercise["proposed"],
  skipped: false,
  warmups: [],
  ramps: [],
  lastSets: [],
  records: {},
  dropReps: 0,
  restS: 90,
  restWords: "",
  sideS: null,
  betweenS: null,
  setupS: 5,
  done: [done(0)],
  ...over,
});
const part = (e: GymExercise) => ({
  key: e.exerciseId + ":0",
  name: e.name,
  groups: ["dorsali"],
  hue: "back",
  sets: [{ work: 320, label: "8 × 40 kg", load: "40", reps: 8 }],
  plan: [{ work: 320, label: "8 × 40 kg", load: "40", reps: 8 }],
  last: [],
  over: [],
});

type Props = Record<string, unknown>;
/** The first props of a drawn tree that `is` picks. */
function props(tree: unknown, is: (p: Props) => boolean): Props | undefined {
  const seen: unknown[] = [tree];
  while (seen.length) {
    const n = seen.shift();
    if (Array.isArray(n)) seen.push(...n);
    else if (n && typeof n === "object" && "props" in n) {
      const p = n.props as Props;
      if (is(p)) return p;
      seen.push(p["children"]);
    }
  }
  return undefined;
}
type Tile = {
  key: string;
  shown: string;
  more?: { onClick: () => void };
  less?: { onClick: () => void };
};

/** The gym opened on this phone, what was open before dropped (a reload). */
function open(
  list: GymExercise[],
  acts: Partial<Record<keyof GymActions, (...a: never[]) => unknown>> = {},
  session: { id?: string; done?: boolean } = {},
) {
  fake.leave();
  const actions = { tick: async () => ({ position: 9 }), ...acts } as never;
  const tree = () =>
    fake.draw(() =>
      Gym({
        session: {
          id: "s",
          entry: { title: "Schiena" } as never,
          startedAt: null,
          done: false,
          readiness: null,
          warmupRestS: 60,
          transitionS: 90,
          secPerRep: 3,
          before: [],
          cube: {
            parts: list.map(part),
            groups: [],
            sessions: [{ work: 0, today: true, parts: {} }],
            words: { done: "", plan: "", last: "" },
          } as unknown as CubeData,
          toAdd: [],
          routine: null,
          ...session,
        },
        exercises: list,
        catalog: [],
        actions,
      }),
    );
  const at = (is: (p: Props) => boolean) => props(tree(), is)!;
  const tile = (k: string) =>
    (at((p) => Array.isArray(p["steps"]))["steps"] as Tile[]).find((t) => t.key === k)!;
  tree();
  return {
    /** The page reads other sets back. */
    read: (now: GymExercise[]) => ((list = now), void tree()),
    cancel: () =>
      (
        at((p) => Array.isArray(p["actions"]))["actions"] as {
          key: string;
          onClick: () => void;
        }[]
      )
        .find((a) => a.key === "cancel")!
        .onClick(),
    shown: (k: string) => tile(k).shown,
    more: (k: string) => tile(k).more!.onClick(),
    less: (k: string) => tile(k).less!.onClick(),
    clock: () => at((p) => "share" in p)["clock"],
    tap: () => (at((p) => "share" in p)["onClick"] as () => void)(),
    /** An exercise's chip, by its place. */
    go: (i: number) => (at((p) => "chips" in p)["pick"] as (k: string) => void)("x:" + i),
    finish: () => {
      (at((p) => "onFinish" in p && "verbs" in p)["onFinish"] as () => void)();
      return (
        at((p) => "onFinish" in p && "onBack" in p)["onFinish"] as () => Promise<void>
      )();
    },
    remove: () => (at((p) => "onConfirm" in p)["onConfirm"] as () => Promise<void>)(),
  };
}
const wait = (s: number) => vi.advanceTimersByTimeAsync(s * 1000);

let phone: Map<string, string>;
beforeEach(() => {
  vi.useFakeTimers({ now: T0 });
  phone = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => phone.get(k) ?? null,
    setItem: (k: string, v: string) => void phone.set(k, v),
    removeItem: (k: string) => void phone.delete(k),
  });
  vi.stubGlobal("document", {
    visibilityState: "visible",
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  vi.stubGlobal("window", {});
});
afterEach(() => {
  fake.leave();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("numbers typed for the next set, then a reload", () => {
  const typed = (list = [exercise()]) => {
    const see = open(list);
    see.more("kg");
    see.less("reps");
    expect([see.shown("kg"), see.shown("reps")]).toEqual(["42,5", "7"]);
    return see;
  };

  it("the load and the reps are the ones typed", () => {
    typed();
    const see = open([exercise()]);
    expect([see.shown("kg"), see.shown("reps")]).toEqual(["42,5", "7"]);
  });

  it("while the set runs too: its clock and its numbers", async () => {
    const before = typed();
    before.tap();
    await wait(20);
    const see = open([exercise()]);
    await wait(1);
    expect([see.shown("kg"), see.clock()]).toEqual(["42,5", expect.any(String)]);
  });

  it("seconds, of a set held for time", () => {
    const plank = exercise({
      pattern: "plank",
      proposed: [1, 2].map(() => ({ reps: null, loadKg: null, durationS: 30 })) as never,
      done: [],
    });
    const before = open([plank]);
    const was = before.shown("dur");
    before.more("dur");
    const now = before.shown("dur");
    expect(now).not.toBe(was);
    expect(open([plank]).shown("dur")).toBe(now);
  });

  it("on an exercise that is not the first open one: there when he is back on it", () => {
    const list = [exercise({ entryId: "d" }), exercise()];
    const before = open(list);
    before.go(1);
    before.more("kg");
    const see = open(list);
    expect(see.shown("kg")).toBe("40");
    see.go(1);
    expect(see.shown("kg")).toBe("42,5");
  });

  it("a warm-up's load, with the ramp's length he chose", () => {
    const w = (kg: string) => ({ reps: 10, loadKg: kg });
    const cold = exercise({
      done: [],
      warmups: [w("20")],
      ramps: [[], [w("20")], [w("15"), w("25")]],
    });
    const before = open([cold]);
    before.more("warmups");
    before.more("kg");
    const was = [before.shown("warmups"), before.shown("kg")];
    expect(was).toEqual(["2", "17,5"]);
    const see = open([cold]);
    expect([see.shown("warmups"), see.shown("kg")]).toEqual(was);
  });

  it("the set done on another device meanwhile: the next one starts on its own numbers", () => {
    typed();
    const see = open([exercise({ done: [done(0), done(1)] })]);
    expect([see.shown("kg"), see.shown("reps")]).toEqual(["40", "8"]);
    expect(phone.size).toBe(0);
  });

  it("the exercise changed on another device: another exercise's load is not his", () => {
    const cold = exercise({ done: [] });
    typed([cold]);
    expect(open([{ ...cold, exerciseId: "y" }]).shown("kg")).toBe("40");
  });

  it("another session, another user's on this browser: nothing of this one", () => {
    typed();
    const see = open([exercise({ entryId: "e2" })], {}, { id: "s2" });
    expect([see.shown("kg"), see.shown("reps")]).toEqual(["40", "8"]);
    // even with the same exercise in it
    expect(open([exercise()], {}, { id: "s2" }).shown("kg")).toBe("40");
    // and this one keeps its own
    expect(open([exercise()]).shown("kg")).toBe("42,5");
  });

  it("the set saved: nothing is kept; not saved: a reload has its numbers", async () => {
    const tick = async (see: ReturnType<typeof open>) => {
      for (const _ of ["start", "go", "done"]) see.tap();
      await wait(0);
    };
    typed();
    const lost = () => Promise.reject(new TypeError("Failed to fetch"));
    await tick(open([exercise()], { tick: lost }));
    const again = open([exercise()]);
    expect([again.shown("kg"), again.shown("reps")]).toEqual(["42,5", "7"]);
    // it is on the key as it was done: one tap saves it
    again.tap();
    await wait(0);
    expect(phone.size).toBe(0);
  });

  it("a number for the set after, typed while one is being saved, stays", async () => {
    const see = open([exercise()], {
      tick: () => new Promise((r) => setTimeout(() => r({ position: 1 }), 3000)),
    });
    see.more("kg");
    for (const _ of ["start", "go", "done"]) see.tap();
    see.more("kg");
    see.more("kg");
    const next = see.shown("kg");
    await wait(4);
    expect(open([exercise({ done: [done(0), done(1)] })]).shown("kg")).toBe(next);
  });
});

describe("the first side done, then a reload (TR-13)", () => {
  const uni = (over: Partial<GymExercise> = {}) =>
    exercise({ unilateral: true, betweenS: 10, ...over });
  /** Sx done at 9 reps, 25 s after «Parti»; the change is 10 s. */
  const firstSide = async (list = [uni()]) => {
    const see = open(list);
    see.more("reps");
    see.tap();
    await wait(25);
    see.shown("reps");
    see.tap();
    return see;
  };
  const sx = { leftEnd: T0 + 20_000, left: 9 };

  it("in the change: dx goes on, and the set is saved with its two sides", async () => {
    await firstSide();
    await wait(4);
    const tick = vi.fn(async (..._: unknown[]) => ({ position: 1 }));
    const see = open([uni()], { tick });
    await wait(8);
    see.less("reps");
    await wait(20);
    see.tap();
    await wait(0);
    expect(tick.mock.calls).toHaveLength(1);
    expect(tick.mock.calls[0]).toMatchObject([
      "e",
      1,
      { reps: "8" },
      { startedAt: T0 + 5_000, sides: { ...sx, rightStart: T0 + 35_000 } },
    ]);
  });

  it("while dx runs too", async () => {
    await firstSide();
    await wait(15);
    const tick = vi.fn(async (..._: unknown[]) => ({ position: 1 }));
    const see = open([uni()], { tick });
    await wait(10);
    see.tap();
    await wait(0);
    expect(tick.mock.calls[0]?.[3]).toMatchObject({
      startedAt: T0 + 5_000,
      sides: { ...sx, rightStart: T0 + 35_000 },
    });
  });

  it("the setup stepped in the change moves dx's start, never sx's", async () => {
    const before = await firstSide();
    before.more("setup");
    await wait(0);
    const tick = vi.fn(async (..._: unknown[]) => ({ position: 1 }));
    const see = open([uni()], { tick });
    await wait(60);
    see.shown("reps");
    see.tap();
    await wait(0);
    expect(tick.mock.calls[0]?.[3]).toMatchObject({ startedAt: T0 + 5_000, sides: sx });
  });

  it("the set done on another device meanwhile: no clock, no side left of it", async () => {
    await firstSide();
    const see = open([uni({ done: [done(0), done(1)] })]);
    await wait(1);
    expect(see.shown("reps")).toBe("8");
    expect(phone.size).toBe(0);
  });

  it("another session: nothing of it", async () => {
    await firstSide();
    const see = open([uni({ entryId: "e2", done: [] })], {}, { id: "s2" });
    expect([see.shown("reps"), see.clock()]).toEqual(["8", undefined]);
  });
});

describe("the session over: nothing is kept on the phone", () => {
  const to = (where: string) => () =>
    Promise.reject(
      Object.assign(new Error("NEXT_REDIRECT"), {
        digest: "NEXT_REDIRECT;push;" + where + ";307;",
      }),
    );
  const typed = (acts: Parameters<typeof open>[1]) => {
    const see = open([exercise()], acts);
    see.more("kg");
    expect(phone.size).toBe(1);
    return see;
  };

  it("finished, or deleted: gone", async () => {
    await typed({ finish: to("/oggi") })
      .finish()
      .catch(() => {});
    expect(phone.size).toBe(0);
    await typed({ remove: to("/oggi/2026-12-26") })
      .remove()
      .catch(() => {});
    expect(phone.size).toBe(0);
  });

  it("not finished (no network, signed out): kept", async () => {
    const lost = () => Promise.reject(new TypeError("Failed to fetch"));
    for (const finish of [lost, to("/sign-in")]) {
      phone.clear();
      await typed({ finish })
        .finish()
        .catch(() => {});
      expect(open([exercise()]).shown("kg")).toBe("42,5");
    }
  });

  it("finished on another device: gone when it is opened here", () => {
    typed({});
    fake.leave();
    open([exercise()], {}, { done: true });
    expect(phone.size).toBe(0);
  });
});

describe("a set done whose save does not land keeps its own times (ADR-0070, TR-07, TR-13)", () => {
  type Tick = (...a: unknown[]) => Promise<unknown>;
  const lost = () => Promise.reject(new TypeError("Failed to fetch"));
  const never = () => new Promise(() => {});
  const kinds = {
    "a plain set": exercise(),
    "a pair": exercise({ unilateral: true, betweenS: 10 }),
  };
  for (const [what, e] of Object.entries(kinds)) {
    /** The second set done, its load typed: its save goes to `tick`. */
    const doneOnce = async (tick: Tick) => {
      const see = open([e], { tick });
      see.more("kg");
      see.tap();
      await wait(25);
      see.shown("kg");
      see.tap();
      if (e.unilateral) {
        await wait(30);
        see.less("reps");
        see.tap();
      }
      await wait(0);
      return see;
    };
    /** What was sent: its numbers, its id, its times and its sides. */
    const sentBy = (tick: { mock: { calls: unknown[][] } }, n: number) => {
      const [, , input, timing] = tick.mock.calls[n]!;
      return { input, timing };
    };
    const check = (first: unknown) =>
      expect(first).toMatchObject({
        input: { loadKg: "42.5", reps: e.unilateral ? "7" : "8" },
        timing: {
          startedAt: T0 + 5_000,
          sides: e.unilateral
            ? { leftEnd: T0 + 20_000, rightStart: T0 + 35_000, left: 8 }
            : null,
        },
      });

    for (const [how, fail] of [
      ["refused", async () => ({ refused: "No." })],
      ["thrown", lost],
    ] as const)
      it(what + ", " + how + ": the next tap saves it as it was done", async () => {
        const tick = vi.fn<Tick>().mockImplementationOnce(fail);
        tick.mockResolvedValue({ position: 1 });
        const see = await doneOnce(tick);
        await wait(40);
        see.tap();
        await wait(0);
        expect(tick).toHaveBeenCalledTimes(2);
        check(sentBy(tick, 0));
        expect(sentBy(tick, 1)).toEqual(sentBy(tick, 0));
        expect(phone.size).toBe(0);
      });

    it(what + ", on its way at a reload, then failed: the same", async () => {
      const before = vi.fn<Tick>(never);
      await doneOnce(before);
      const tick = vi.fn<Tick>(async () => ({ position: 1 }));
      const see = open([e], { tick });
      await wait(40);
      see.tap();
      await wait(0);
      check(sentBy(before, 0));
      // the same id too: had it landed after the page was read, it is one set (`addSet`)
      expect(sentBy(tick, 0)).toEqual(sentBy(before, 0));
      expect(phone.size).toBe(0);
    });

    it(
      what + ", on its way at a reload, then landed: done, not asked again",
      async () => {
        const before = vi.fn<Tick>(never);
        await doneOnce(before);
        const { timing } = sentBy(before, 0) as {
          timing: { startedAt: number; endedAt: number };
        };
        const there = {
          ...done(1),
          startedAt: timing.startedAt,
          endedAt: timing.endedAt,
        };
        const see = open([{ ...e, done: [done(0), there] }]);
        expect(phone.size).toBe(0);
        // the pausa runs: the key starts the third set
        const tick = vi.fn<Tick>();
        see.tap();
        expect(tick).not.toHaveBeenCalled();
        expect(JSON.parse([...phone.values()][0]!)).toMatchObject({ entryId: "e" });
      },
    );

    it(what + ", its answer lost and then read back: off the key", async () => {
      const tick = vi.fn<Tick>(lost);
      const see = await doneOnce(tick);
      const { timing } = sentBy(tick, 0) as { timing: { endedAt: number } };
      see.read([{ ...e, done: [done(0), { ...done(1), endedAt: timing.endedAt }] }]);
      expect(phone.size).toBe(0);
      see.tap();
      await wait(0);
      expect(tick).toHaveBeenCalledTimes(1);
    });
  }

  /** The second set done on `list`, its save failing after 20 s. */
  const slow = (list: GymExercise[]) => {
    const tick = vi
      .fn<Tick>()
      .mockImplementationOnce(
        () => new Promise((_, no) => setTimeout(() => no(new TypeError("x")), 20_000)),
      );
    tick.mockResolvedValue({ position: 1 });
    const see = open(list, { tick });
    see.tap();
    return { see, tick };
  };

  it("a number put right after a refusal goes with its own times", async () => {
    const tick = vi.fn<Tick>().mockResolvedValueOnce({ refused: "No." });
    tick.mockResolvedValue({ position: 1 });
    const before = open([exercise()], { tick });
    before.tap();
    await wait(25);
    before.shown("kg");
    before.tap();
    await wait(0);
    before.more("reps");
    const see = open([exercise()], { tick });
    expect(see.shown("reps")).toBe("9");
    see.tap();
    await wait(0);
    expect(tick.mock.calls[1]![2]).toMatchObject({ reps: "9" });
    expect(tick.mock.calls[1]![3]).toEqual(tick.mock.calls[0]![3]);
  });

  it("the next set, begun meanwhile, goes on after it with its own clock and load", async () => {
    const { see, tick } = slow([exercise()]);
    await wait(10);
    see.shown("kg");
    see.tap(); // done at 10 s
    see.more("kg");
    await wait(5);
    see.shown("kg");
    see.tap(); // the third set, its setup over at 20 s
    await wait(10);
    see.shown("kg");
    await wait(10); // the save fails at 30 s
    expect(see.shown("kg")).toBe("40");
    see.tap();
    await wait(0);
    expect(tick.mock.calls[1]![3]).toEqual(tick.mock.calls[0]![3]);
    see.read([exercise({ done: [done(0), done(1)] })]);
    expect(see.shown("kg")).toBe("42,5");
    await wait(20);
    see.shown("kg");
    see.tap();
    await wait(0);
    expect(tick.mock.calls[2]![3]).toMatchObject({ startedAt: T0 + 20_000 });
    expect(tick.mock.calls[2]![2]).toMatchObject({ loadKg: "42.5" });
  });

  it("another exercise picked: never saved there, it waits on its own", async () => {
    const list = [exercise(), exercise({ entryId: "f", done: [] })];
    const { see, tick } = slow(list);
    await wait(10);
    see.shown("kg");
    see.tap();
    await wait(20);
    see.go(1);
    see.tap(); // «Parti» on the second
    await wait(6);
    see.shown("kg");
    expect(tick).toHaveBeenCalledTimes(1);
    see.cancel();
    see.go(0);
    see.tap();
    await wait(0);
    expect(tick.mock.calls[1]![0]).toBe("e");
    expect(tick.mock.calls[1]![3]).toEqual(tick.mock.calls[0]![3]);
  });

  it("«Annulla» throws it away; its exercise taken off elsewhere: off the key", async () => {
    const one = slow([exercise()]);
    await wait(10);
    one.see.shown("kg");
    one.see.tap();
    await wait(20);
    one.see.cancel();
    expect(phone.size).toBe(0);
    const list = [exercise(), exercise({ entryId: "f", done: [] })];
    const two = slow(list);
    await wait(10);
    two.see.shown("kg");
    two.see.tap();
    await wait(20);
    two.see.read([list[1]!]);
    two.see.tap();
    await wait(0);
    expect(two.tick).toHaveBeenCalledTimes(1);
  });

  it("a set of another device meanwhile does not take it away", async () => {
    const before = vi.fn<Tick>(never);
    const see = open([exercise()], { tick: before });
    see.tap();
    await wait(25);
    see.shown("kg");
    see.tap();
    const tick = vi.fn<Tick>(async () => ({ position: 2 }));
    open([exercise({ done: [done(0), done(1)] })], { tick }).tap();
    await wait(0);
    expect(tick.mock.calls[0]![3]).toEqual(before.mock.calls[0]![3]);
  });
});
