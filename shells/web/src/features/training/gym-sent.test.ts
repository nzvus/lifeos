// A set done whose save does not land (ADR-0070, TR-07, TR-13): it waits on the phone, whole, and
// the next one goes on; then any run of taps, saves and reloads (the twins of gym-5).
import { describe, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("./test-tabs")).fake.react,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("./pausa-push", () => ({ usePausaPush: () => {} }));

import { checkSet, type SetInput } from "@lifeos/core/training/set-input";
import { training } from "@/i18n/training";
import { done, exercise, online, open, phone, T0, wait } from "./test-gym";

type Tick = (...a: unknown[]) => Promise<unknown>;
const lost = () => Promise.reject(new TypeError("Failed to fetch"));
const never = () => new Promise(() => {});
const { notSaved: NOT_SAVED, onPhone: ON_PHONE } = training.gym;
/** «Parti», 20 s of set after its setup, «Serie fatta»; a pair: both sides. */
const doSet = async (see: ReturnType<typeof open>, pair = false) => {
  see.tap();
  await wait(25);
  see.shown("reps");
  see.tap();
  if (pair) {
    await wait(30);
    see.shown("reps");
    see.tap();
  }
  await wait(0);
};
/** What was sent: its exercise, its numbers, its id, its times and its sides. */
const sentBy = (tick: { mock: { calls: unknown[][] } }, n: number) => {
  const [entry, , input, timing] = tick.mock.calls[n]!;
  return { entry, input, timing } as {
    entry: string;
    input: { reps: string; rir: string; loadKg: string };
    timing: { id: string; startedAt: number; endedAt: number };
  };
};
/** What the phone keeps, the oldest first. */
const waiting = () =>
  (
    (
      JSON.parse(phone.get("lifeos:gym:s") ?? "{}") as {
        sent?: { id: string; endedAt: number }[];
      }
    ).sent ?? []
  ).sort((a, b) => a.endedAt - b.endedAt);
/** The refusals of the server's own check. */
const real: Tick = async (_e, position, input) => {
  const c = checkSet(input as SetInput);
  return c.ok ? { position } : { refused: c.error };
};
/** The page's row for a tick sent. */
const row = (call: unknown[], position: number, over = {}) => {
  const [, , input, t] = call as [
    string,
    number,
    SetInput,
    { startedAt: number; endedAt: number },
  ];
  return {
    ...done(position),
    reps: Number(input.reps),
    loadKg: input.loadKg,
    rir: input.rir === "" ? null : Number(input.rir),
    startedAt: t.startedAt,
    endedAt: t.endedAt,
    ...over,
  };
};

describe("a set done whose save does not land waits aside, whole (ADR-0070, TR-07, TR-13)", () => {
  const kinds = {
    "a plain set": exercise(),
    "a pair": exercise({ unilateral: true, betweenS: 10 }),
  };
  for (const [what, e] of Object.entries(kinds)) {
    const pair = e.unilateral;
    const typedSet = async (tick: Tick) => {
      const see = open([e], { tick });
      see.more("kg");
      await doSet(see, pair);
      return see;
    };
    const check = (one: unknown) =>
      expect(one).toMatchObject({
        entry: "e",
        input: { loadKg: "42.5", reps: "8" },
        timing: {
          startedAt: T0 + 5_000,
          sides: pair ? { leftEnd: T0 + 20_000, rightStart: T0 + 35_000, left: 8 } : null,
        },
      });
    for (const [how, fail] of [
      ["refused", async () => ({ refused: "No." })],
      ["thrown", lost],
    ] as const)
      it(
        what + ", " + how + ": the next set goes on, and both are sent in order",
        async () => {
          const tick = vi.fn<Tick>().mockImplementationOnce(fail);
          tick.mockResolvedValueOnce({ position: 1 }).mockResolvedValue({ position: 2 });
          const see = await typedSet(tick);
          expect(see.word()).toBe(how === "refused" ? "No." : ON_PHONE);
          expect(waiting()).toHaveLength(1);
          await wait(40);
          await doSet(see, pair);
          expect(tick).toHaveBeenCalledTimes(3);
          check(sentBy(tick, 0));
          expect(sentBy(tick, 1)).toEqual(sentBy(tick, 0));
          const [a, b] = [sentBy(tick, 1).timing, sentBy(tick, 2).timing];
          expect(b.startedAt).toBeGreaterThan(a.endedAt);
          expect(b.id).not.toBe(a.id);
          expect(waiting()).toEqual([]);
        },
      );

    it(what + ", on its way at a reload, then failed: sent again by itself", async () => {
      const before = vi.fn<Tick>(never);
      await typedSet(before);
      const tick = vi.fn<Tick>(async () => ({ position: 1 }));
      open([e], { tick });
      await wait(0);
      check(sentBy(before, 0));
      // the same id: had it landed after the page was read, it is one set (`addSet`)
      expect(sentBy(tick, 0)).toEqual(sentBy(before, 0));
      expect(waiting()).toEqual([]);
    });

    it(what + ", on its way at a reload, then landed: read back, not sent", async () => {
      const before = vi.fn<Tick>(never);
      await typedSet(before);
      const { startedAt, endedAt } = sentBy(before, 0).timing;
      const tick = vi.fn<Tick>();
      open([{ ...e, done: [done(0), { ...done(1), startedAt, endedAt }] }], { tick });
      await wait(0);
      expect(tick).not.toHaveBeenCalled();
      expect(phone.size).toBe(0);
    });
  }

  it("the network is back: sent then, with no tap", async () => {
    const tick = vi.fn<Tick>().mockImplementationOnce(lost);
    tick.mockResolvedValue({ position: 1 });
    await doSet(open([exercise()], { tick }));
    online();
    await wait(0);
    expect(sentBy(tick, 1)).toEqual(sentBy(tick, 0));
    expect(waiting()).toEqual([]);
  });

  it("three sets with no network, then a reload: the oldest first, each on the RIR said before it", async () => {
    const see = open([exercise({ done: [] })], { tick: lost });
    await doSet(see);
    see.more("rir");
    for (const _ of [1, 2]) {
      await wait(30);
      await doSet(see);
    }
    const tick = vi.fn<Tick>(async (_e, position) => ({ position }));
    const change = vi.fn<Tick>(async () => null);
    open([exercise({ done: [] })], { tick, change });
    await wait(1);
    expect(change.mock.calls).toEqual([
      ["e", 0, { rir: "0" }, sentBy(tick, 0).timing.id],
    ]);
    expect(tick.mock.calls.map((c) => c[1])).toEqual([0, 1, 2]);
    const starts = [0, 1, 2].map((n) => sentBy(tick, n).timing.startedAt);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
    expect(sentBy(tick, 1).input.rir).toBe("0");
    expect(sentBy(tick, 2).input.rir).toBe("0");
  });

  for (const how of ["fails", "lands"])
    it("the RIR said while the save flies, and it " + how + ": kept", async () => {
      const change = vi.fn<Tick>(async () => null);
      const tick = vi
        .fn<Tick>()
        .mockImplementationOnce(
          () =>
            new Promise((yes, no) =>
              setTimeout(
                () => (how === "lands" ? yes({ position: 1 }) : no(new Error())),
                3000,
              ),
            ),
        );
      tick.mockResolvedValue({ position: 1 });
      const see = open([exercise()], { tick, change });
      await doSet(see);
      see.less("rir");
      await wait(4);
      expect(see.shown("rir")).toBe("2");
      online();
      await wait(0);
      expect(change.mock.calls).toEqual([
        ["e", 1, { rir: "2" }, sentBy(tick, 0).timing.id],
      ]);
      expect(waiting()).toEqual([]);
    });

  it("its exercise changed for another: never sent there, and the other goes on", async () => {
    const cold = exercise({ done: [] });
    const see = open([cold], { tick: lost });
    await doSet(see);
    const mine = waiting();
    const tick = vi.fn<Tick>(async () => ({ position: 0 }));
    const other = open([{ ...cold, exerciseId: "y" }], { tick });
    await wait(0);
    expect(tick).not.toHaveBeenCalled();
    await wait(30);
    await doSet(other);
    expect(tick).toHaveBeenCalledTimes(1);
    expect(sentBy(tick, 0).timing).toMatchObject({ exerciseId: "y" });
    expect(waiting()).toEqual(mine);
  });

  it("«Annulla» on a saved set, another begun: that one keeps its clock and its own id", async () => {
    const tick = vi.fn<Tick>(async () => ({ position: 1 }));
    const see = open([exercise()], { tick, untick: async () => ({ undo: null }) });
    await doSet(see);
    const from = Date.now() + 5_000;
    see.tap();
    await wait(10);
    see.shown("kg");
    expect(see.undo()).toBe(true);
    await wait(10);
    see.shown("kg");
    see.tap();
    await wait(0);
    expect(tick).toHaveBeenCalledTimes(2);
    expect(sentBy(tick, 1).timing.startedAt).toBe(from);
    expect(sentBy(tick, 1).timing.id).not.toBe(sentBy(tick, 0).timing.id);
  });

  it("one that waits is put right, or taken off, on its bar", async () => {
    const tick = vi.fn<Tick>(async () => ({ refused: "No." }));
    const see = open([exercise()], { tick });
    await doSet(see);
    see.bar(1);
    see.more("reps");
    await wait(0);
    expect(sentBy(tick, 1).input.reps).toBe("9");
    expect(sentBy(tick, 1).timing).toEqual(sentBy(tick, 0).timing);
    see.verb("take");
    await wait(0);
    expect(waiting()).toEqual([]);
  });

  it("one taken off whose save had landed: taken off there too", async () => {
    const untick = vi.fn<Tick>(async () => ({ undo: null }));
    const tick = vi.fn<Tick>().mockImplementationOnce(lost);
    tick.mockResolvedValue({ position: 1 });
    const see = open([exercise()], { tick, untick });
    await doSet(see);
    see.bar(1);
    see.verb("take");
    await wait(0);
    expect(untick.mock.calls).toEqual([["e", 1, sentBy(tick, 0).timing.id]]);
    expect(waiting()).toEqual([]);
  });

  it("the next set's load, typed while the exercise's first is saving, stays", async () => {
    const cold = exercise({
      done: [{ ...done(0), warmup: true }],
      warmups: [{ reps: 10, loadKg: "20" }],
      ramps: [[], [{ reps: 10, loadKg: "20" }]],
    });
    const see = open([cold], { tick: async () => ({ position: 1 }) });
    await doSet(see);
    see.more("kg");
    const next = see.shown("kg");
    see.read([{ ...cold, warmups: [], ramps: [], done: [...cold.done, done(1)] }]);
    expect(see.shown("kg")).toBe(next);
  });

  it("«Finisci» sends them first, in order; one not stored: not finished, and said", async () => {
    const finish = vi.fn(async () => {});
    const tick = vi.fn<Tick>(lost);
    const see = open([exercise()], { tick, finish });
    await doSet(see);
    await wait(30);
    await doSet(see);
    await see.finish();
    expect(finish).not.toHaveBeenCalled();
    expect(waiting()).toHaveLength(2);
    expect(see.word()).toBe(ON_PHONE);
    tick.mockClear();
    tick.mockImplementation(async (_e, position) => ({ position }));
    await see.finish();
    expect(tick.mock.calls.map((c) => c[1])).toEqual([1, 2]);
    expect(finish).toHaveBeenCalledTimes(1);
    expect(phone.size).toBe(0);
  });
});

describe("its exercise changed or taken out by another device", () => {
  it("swapped back by another door: the set is still seen, or Finish says it", async () => {
    const cold = exercise({ done: [] });
    const finish = vi.fn(async () => {});
    const see = open([cold], { tick: lost, finish });
    await doSet(see);
    see.read([{ ...cold, exerciseId: "y" }]);
    await wait(1);
    await see.finish();
    expect(waiting()).toHaveLength(1);
    // finished with one set never stored and not a word
    expect([finish.mock.calls.length, see.word()]).not.toEqual([1, undefined]);
  });
  it("its exercise removed: the session is not finished without a word", async () => {
    const f = exercise({ entryId: "f", exerciseId: "z" });
    const finish = vi.fn(async () => {});
    const see = open([exercise(), f], { tick: lost, finish });
    await doSet(see);
    see.read([f]);
    await wait(1);
    await see.finish();
    expect(waiting()).toHaveLength(1);
    expect([finish.mock.calls.length, see.word()]).not.toEqual([1, undefined]);
  });
});

describe("«Finisci» and «Elimina» with a save on its way", () => {
  it("a save that hangs: Finish answers within two minutes", async () => {
    const finish = vi.fn(async () => {});
    const see = open([exercise()], { tick: () => new Promise(() => {}), finish });
    await doSet(see);
    let over = false;
    void see.finish().then(() => (over = true));
    await wait(120);
    expect(over || finish.mock.calls.length > 0).toBe(true);
  });
  it("deleted with a set that waits, then given back by the Cestino: the set is sent again", async () => {
    const remove = async () => {};
    const see = open([exercise()], { tick: lost, remove });
    await doSet(see);
    const [kept] = waiting();
    see.more("kg");
    await see.remove();
    // the set alone: not the numbers typed for the next one
    expect(Object.keys(JSON.parse(phone.get("lifeos:gym:s") ?? "{}"))).toEqual(["sent"]);
    const tick = vi.fn(real);
    open([exercise()], { tick });
    await wait(0);
    expect([tick.mock.calls.length, sentBy(tick, 0).timing.id]).toEqual([1, kept!.id]);
    expect(waiting()).toEqual([]);
  });
  it("deleted with a save on its way: its answer lost, the set waits for the Cestino", async () => {
    let no!: (e: Error) => void;
    const see = open([exercise()], {
      tick: () => new Promise((_, n) => (no = n)),
      remove: async () => {},
    });
    await doSet(see);
    await see.remove();
    no(new Error());
    await wait(1);
    expect(waiting()).toHaveLength(1);
  });
});

describe("a change that waits against a newer one", () => {
  it("RIR stepped in flight, its change lost, the page read, stepped again: the last holds", async () => {
    let yes!: (v: unknown) => void;
    const tick = vi.fn<Tick>(() => new Promise((y) => (yes = y)));
    const store = { rir: 3 as number };
    let net = false;
    const change = vi.fn<Tick>(async (_e, _p, c) => {
      if (!net) return lost();
      store.rir = Number((c as { rir: string }).rir);
      return null;
    });
    const see = open([exercise()], { tick, change });
    await doSet(see);
    see.less("rir"); // 2
    yes({ position: 1 });
    await wait(0);
    const page = () => [
      exercise({ done: [done(0), row(tick.mock.calls[0]!, 1, { rir: store.rir })] }),
    ];
    see.read(page()); // the tick's own answer draws the page
    await wait(0);
    const shown = see.shown("rir");
    net = true;
    see.less("rir");
    await wait(0);
    see.less("rir");
    await wait(0);
    const last = see.shown("rir");
    see.read(page());
    await wait(0);
    see.read(page());
    await wait(0);
    expect({ shown, last, stored: String(store.rir) }).toEqual({
      shown: "2",
      last: "0",
      stored: "0",
    });
  });
  it("one that waits, then taken off: it is not said to be kept", async () => {
    const see = open([exercise()], { tick: lost, untick: lost });
    await doSet(see);
    expect(see.word()).toBe(ON_PHONE);
    see.bar(1);
    see.verb("take");
    await wait(0);
    expect(see.word()).toBe(NOT_SAVED);
  });
  it("RIR of a set taken off does not stick to the next one in its place", async () => {
    let n = 0;
    const tick = vi.fn<Tick>((_e, position) =>
      ++n === 1 ? Promise.resolve({ position }) : lost(),
    );
    const see = open([exercise()], {
      tick,
      change: async () => null,
      untick: async () => ({ undo: null }),
    });
    await doSet(see);
    see.less("rir");
    await wait(0);
    see.less("rir"); // 1, stored
    await wait(0);
    see.shown("rir");
    expect(see.undo()).toBe(true);
    await wait(30);
    see.shown("reps");
    await doSet(see); // in its place, waits; carried from set 0: 3
    const first = see.shown("rir");
    see.more("rir");
    await wait(0);
    const second = see.shown("rir");
    const kept = waiting()[0] as unknown as {
      input: { rir: string };
      later?: { input: { rir: string } };
    };
    expect({ first, second, kept: kept.later?.input.rir ?? kept.input.rir }).toEqual({
      first: "3",
      second: "4",
      kept: "4",
    });
  });
});

describe("a stored set changed here, then changed in another tab of the phone, not landed", () => {
  const at = { startedAt: T0 - 60_000, endedAt: T0 - 30_000 };
  const one = { ...done(0), id: "a", ...at };
  const sides = { leftEnd: T0 - 50_000, rightStart: T0 - 40_000, left: 8, right: 8 };
  for (const [k, up, last] of [
    ["reps", "9", "8"],
    ["kg", "42,5", "40"],
    ["rir", "4", "3"],
    ["repsDx", "9", "8"],
  ] as const)
    it(k + ": the next tap draws the number it sends", async () => {
      const pair = k === "repsDx";
      const row = pair ? { ...one, sides } : one;
      const change = vi.fn<Tick>(async () => null);
      const side = vi.fn<Tick>(async () => true);
      const see = open([exercise({ done: [row], unilateral: pair })], { change, side });
      see.bar(0);
      see.more(k);
      await wait(0);
      expect(see.shown(k)).toBe(up);
      // the other tab's, as the phone keeps it
      const n = { reps: "8", loadKg: "40", rir: "3", durationS: "" };
      const input = { ...n, warmup: false, perDumbbell: false };
      const theirs = {
        id: "a",
        entryId: "e",
        exerciseId: "x",
        input,
        sides: null,
        ...at,
      };
      const later = { input: { durationS: "1" } };
      const sent = [{ ...theirs, asked: true, later }];
      phone.set("lifeos:gym:s", JSON.stringify({ sent }));
      see.less(k);
      await wait(0);
      expect(see.shown(k)).toBe(last);
      const [was] = (pair ? side : change).mock.calls.slice(-1);
      expect(JSON.stringify(was)).toContain(pair ? '"right",8' : '"' + last + '"');
      expect(waiting()).toEqual([]);
    });
});

describe("places that move under a lit waiting set", () => {
  it("another device's set read in its place: a tap changes the lit one, not that", async () => {
    const change = vi.fn<Tick>(async () => null);
    const see = open([exercise()], { tick: lost, change });
    await doSet(see);
    see.bar(1);
    see.shown("reps");
    see.read([
      exercise({
        done: [done(0), { ...done(1), reps: 5, startedAt: T0 + 1, endedAt: T0 + 2 }],
      }),
    ]);
    see.more("reps");
    await wait(0);
    expect(change).not.toHaveBeenCalled();
  });
  it("«Annulla» of the set before, one waiting lit: the tap is still its own", async () => {
    const tick = vi
      .fn<Tick>()
      .mockResolvedValueOnce({ position: 1 })
      .mockImplementation(lost);
    const see = open([exercise({ proposed: Array(6).fill(exercise().proposed[0]) })], {
      tick,
      untick: async () => ({ undo: null }),
    });
    for (const _ of [1, 2, 3]) {
      await doSet(see);
      await wait(30);
    }
    const [b] = waiting();
    see.bar(2);
    see.shown("reps");
    expect(see.undo()).toBe(true);
    await wait(0);
    see.more("reps");
    await wait(0);
    const of = waiting().map((s) => {
      const v = s as unknown as {
        id: string;
        input: SetInput;
        later?: { input?: SetInput };
      };
      return [v.id === b!.id, v.later?.input?.reps ?? v.input.reps];
    });
    expect(of).toEqual([
      [true, "9"],
      [false, "8"],
    ]);
  });
  it("a set lit while its neighbour was out of the session: the neighbour back, it is still the lit one", async () => {
    const e = exercise();
    const f = exercise({ entryId: "f", exerciseId: "z" });
    const see = open([e, f]);
    // «Togli» on the lit exercise: the next one is on the screen, and its set is tapped
    see.read([f]);
    see.bar(0);
    see.read([e, f]);
    const { x, lit } = see.card();
    expect([x?.entryId, lit]).toEqual(["f", 0]);
  });
  it("a set landed on f, a page read before it: f still draws it", async () => {
    const e = exercise();
    const f = exercise({ entryId: "f", exerciseId: "z", done: [] });
    const tick = vi.fn<Tick>(async () => ({ position: 0 }));
    const see = open([e, f], { tick });
    see.go(1);
    await doSet(see);
    see.read([{ ...e }, { ...f }]);
    see.go(1);
    await wait(30);
    await doSet(see);
    // drawn, the next one goes after it; vanished, it is asked in its place
    expect(tick.mock.calls.map((c) => c.slice(0, 2))).toEqual([
      ["f", 0],
      ["f", 1],
    ]);
  });
});

describe("a set refused for good", () => {
  const blank = exercise({
    done: [],
    proposed: [{ reps: null, loadKg: null, durationS: null }] as never,
  });
  it("no reps: can be put right on its bar, and Finish goes", async () => {
    const finish = vi.fn(async () => {});
    const tick = vi.fn<Tick>(real);
    const see = open([blank], { tick, finish });
    see.tap();
    await wait(25);
    see.has("kg");
    see.tap();
    await wait(0);
    expect(see.word()).toBe("empty");
    see.bar(0);
    see.more("reps");
    await wait(0);
    expect(waiting()).toEqual([]);
    await see.finish();
    expect(finish).toHaveBeenCalledTimes(1);
  });
  it("no network, taken off, then refused: Finish is not shut for ever", async () => {
    const finish = vi.fn(async () => {});
    const tick = vi.fn<Tick>().mockImplementationOnce(lost).mockImplementation(real);
    const see = open([blank], { tick, finish });
    see.tap();
    await wait(25);
    see.has("kg");
    see.tap();
    await wait(0);
    see.bar(0);
    see.verb("take");
    await wait(0);
    // refused, it is nothing to store: the first press finishes
    await see.finish();
    expect([finish.mock.calls.length, waiting().length]).toEqual([1, 0]);
  });
  it("one refused: a set of another exercise is stored", async () => {
    const f = exercise({ entryId: "f", exerciseId: "z" });
    const tick = vi.fn<Tick>(async (e) =>
      e === "e" ? { refused: "No." } : { position: 1 },
    );
    const see = open([exercise(), f], { tick });
    await doSet(see);
    see.go(1);
    await doSet(see);
    expect(waiting()).toHaveLength(1);
  });
});

describe("a save with no answer at all", () => {
  it("the next set is begun and done, and both wait", async () => {
    const see = open([exercise()], { tick: () => new Promise(() => {}) });
    await doSet(see);
    await wait(30);
    await doSet(see);
    expect(waiting()).toHaveLength(2);
  });
});

describe("«Cambia» and «Togli» of an exercise with a set that waits (TR-07)", () => {
  const cold = exercise({ done: [] });
  /** The gym, its exercise as «Cambia» leaves it. */
  const gym = () => {
    let list = [cold];
    const finish = vi.fn(async () => {});
    const drop = vi.fn<Tick>(async () => true);
    const swap = vi.fn<Tick>(async (_e, id) => {
      const was = list[0]!.exerciseId;
      list = [{ ...cold, exerciseId: id as string }];
      see.read(list);
      return was;
    });
    const see = open(list, { tick: lost, swap, drop, finish });
    return { see, swap, drop, finish };
  };
  const after = async ({ see, finish }: ReturnType<typeof gym>) => {
    await wait(0);
    const drawn = see.card().x!.done.length;
    await see.finish();
    return { drawn, finished: finish.mock.calls.length, kept: waiting().length };
  };
  it("opened while the set runs, picked after its save failed: refused, and said", async () => {
    const g = gym();
    g.see.tap();
    await wait(10);
    expect(g.see.chip("swap")).toBe(true);
    await wait(10);
    g.see.tap();
    await wait(0);
    expect(g.see.word()).toBe(ON_PHONE);
    await g.see.pick("y");
    expect(g.see.word()).toBe(ON_PHONE);
    expect(g.swap).not.toHaveBeenCalled();
    expect(await after(g)).toEqual({ drawn: 1, finished: 0, kept: 1 });
  });
  it("changed, a set on the new one not saved, then the toast's «Annulla»: refused", async () => {
    const g = gym();
    g.see.chip("swap");
    await g.see.pick("y");
    await doSet(g.see);
    expect(waiting()).toHaveLength(1);
    g.see.undo();
    await wait(0);
    expect(g.swap).toHaveBeenCalledTimes(1);
    expect(await after(g)).toEqual({ drawn: 1, finished: 0, kept: 1 });
  });
  it("taken out of the session: refused, and the set is still there", async () => {
    const g = gym();
    await doSet(g.see);
    g.see.chip("drop");
    await wait(0);
    expect(g.drop).not.toHaveBeenCalled();
    expect(g.see.word()).toBe(ON_PHONE);
    expect(await after(g)).toEqual({ drawn: 1, finished: 0, kept: 1 });
  });
  it("changed by another device: «Finisci» asks of the set; taken off, it finishes", async () => {
    const finish = vi.fn(async () => {});
    const see = open([cold], { tick: lost, finish });
    await doSet(see);
    see.read([{ ...cold, exerciseId: "y" }]);
    await see.finish();
    expect(see.asked()).toBe("Rematore · 8 × 40\u00a0kg");
    expect(waiting()).toEqual([]);
    await see.finish();
    expect(finish).toHaveBeenCalledTimes(1);
    expect(see.asked()).toBe(false);
  });
});
