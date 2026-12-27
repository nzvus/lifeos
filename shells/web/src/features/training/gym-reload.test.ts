// What he typed for a set not done yet, and a pair's first side, outlive a reload: a phone drops
// the tab between sets (the twins of gym-5, audit of 24 Dec; TR-07, TR-13). The real screen drawn
// by a small React: state by its place, effects after each draw; a reload is a new screen on the
// same phone (its localStorage).
import { describe, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("./test-tabs")).fake.react,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("./pausa-push", () => ({ usePausaPush: () => {} }));

import type { SetInput } from "@lifeos/core/training/set-input";
import { training } from "@/i18n/training";
import { done, exercise, online, open, phone, T0, wait } from "./test-gym";
import type { GymExercise } from "./gym-types";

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

  it("the set saved: nothing is kept", async () => {
    const see = typed();
    for (const _ of ["start", "go", "done"]) see.tap();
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

  it("its exercise taken off while it runs: the clock stops, nothing is stored on another", async () => {
    const stored: unknown[] = [];
    const tick = async (e: string) => (stored.push(e), { position: 0 });
    const [mine, other] = [exercise({ entryId: "d", done: [] }), exercise({ done: [] })];
    const see = open([mine, other], { tick });
    see.tap();
    await wait(20);
    see.read([other]);
    await wait(1);
    expect(see.word()).toBe("Questa serie non c’è più.");
    expect(JSON.parse(phone.get("lifeos:gym:s") ?? "{}")).not.toHaveProperty("from");
    expect(stored).toEqual([]);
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
    open([exercise()], {}, { done: true });
    expect(phone.size).toBe(0);
  });
});

type Act = (...a: unknown[]) => Promise<unknown>;
const lost = () => Promise.reject(new TypeError("Failed to fetch"));
const KEY = "lifeos:gym:s";
/** What the phone keeps, the oldest first. */
const waiting = () =>
  (
    (
      JSON.parse(phone.get(KEY) ?? "{}") as {
        sent?: { input: SetInput; endedAt: number }[];
      }
    ).sent ?? []
  ).sort((a, b) => a.endedAt - b.endedAt);
const doSet = async (see: ReturnType<typeof open>) => {
  see.tap();
  await wait(25);
  see.shown("reps");
  see.tap();
  await wait(0);
};

describe("a load typed on a ramp", () => {
  it("each warm-up and the first working set keep their own load", async () => {
    const two = [
      { reps: 10, loadKg: "20" },
      { reps: 6, loadKg: "30" },
    ];
    const tick = vi.fn<Act>(lost);
    const see = open(
      [exercise({ done: [], warmups: two, ramps: [[], [two[0]!], two] })],
      { tick },
    );
    see.tap();
    await wait(10);
    see.more("kg");
    await wait(10);
    see.shown("kg");
    see.tap();
    await wait(0);
    see.more("kg");
    see.more("kg");
    await doSet(see);
    see.more("kg");
    see.more("kg");
    see.more("kg");
    await doSet(see);
    const at = waiting();
    expect(at.map((s) => [s.input.loadKg, s.input.warmup])).toEqual([
      ["22.5", true],
      ["35", true],
      ["47.5", false],
    ]);
  });
});

describe("what the phone kept, not as it should be", () => {
  for (const [what, sent] of Object.entries({
    "a null": [null],
    "an old shape": [{ id: "a", entryId: "e", exerciseId: "x", position: 1 }],
    "not a list": { a: 1 },
  }))
    it("sent holds " + what + ": the gym opens", () => {
      phone.set(KEY, JSON.stringify({ sent }));
      expect(open([exercise()]).shown("reps")).toBe("8");
    });
  it("full: the set waits in memory, is sent when it can, and he is told it is not saved", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new DOMException("full", "QuotaExceededError");
      },
      removeItem: () => {},
    });
    const tick = vi
      .fn<Act>()
      .mockImplementationOnce(lost)
      .mockResolvedValue({ position: 1 });
    const see = open([exercise()], { tick });
    await doSet(see);
    expect(see.word()).toBe(training.gym.notSaved);
    online();
    await wait(0);
    expect(tick).toHaveBeenCalledTimes(2);
  });
});
