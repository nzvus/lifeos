// A set done whose save does not land (ADR-0070, TR-07, TR-13): it waits on the phone, whole, and
// the next one goes on; then any run of taps, saves and reloads (the twins of gym-5).
import { describe, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("./gym-react.fake")).fake.react,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("./pausa-push", () => ({ usePausaPush: () => {} }));

import { training } from "@/i18n/training";
import { done, exercise, online, open, phone, T0, wait } from "./gym-screen.fake";

type Tick = (...a: unknown[]) => Promise<unknown>;
const lost = () => Promise.reject(new TypeError("Failed to fetch"));
const never = () => new Promise(() => {});
const NOT_SAVED = training.gym.notSaved;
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
const waiting = () =>
  (JSON.parse(phone.get("lifeos:gym:s") ?? "{}") as { sent?: { id: string }[] }).sent ??
  [];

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
          expect(see.word()).toBe(how === "refused" ? "No." : NOT_SAVED);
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
    expect(change.mock.calls).toEqual([["e", 0, { rir: "0" }]]);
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
      expect(change.mock.calls).toEqual([["e", 1, { rir: "2" }]]);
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
    expect(untick.mock.calls).toEqual([["e", 1]]);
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
    expect(see.word()).toBe(NOT_SAVED);
    tick.mockClear();
    tick.mockImplementation(async (_e, position) => ({ position }));
    await see.finish();
    expect(tick.mock.calls.map((c) => c[1])).toEqual([1, 2]);
    expect(finish).toHaveBeenCalledTimes(1);
    expect(phone.size).toBe(0);
  });
});

describe("any run of taps, saves and reloads", () => {
  type Row = ReturnType<typeof sentBy>["timing"] & {
    exerciseId: string;
    position: number;
    sides: { leftEnd: number; rightStart: number } | null;
  };
  const seen = { done: 0, waited: 0, twice: 0, off: 0 };
  /** The server's part, as `addSet`, `removeSet` and `substituteExercise` do it. */
  const server = () => {
    const kept = ["e", "f", "g"].map((entryId, i) => ({
      entryId,
      exerciseId: "x" + i,
      unilateral: i === 1,
      sets: [] as Row[],
    }));
    const of = (id: unknown) => kept.find((e) => e.entryId === id)!;
    return {
      kept,
      tick: (entry: unknown, asked: unknown, _input: unknown, t: unknown) => {
        const e = of(entry);
        const row = t as Row;
        const own = e.sets.find((s) => s.id === row.id);
        if (own) seen.twice++;
        if (own) return { position: own.position };
        if (row.exerciseId !== e.exerciseId) return { refused: "No." };
        const rows = row.sides ? 2 : 1;
        const last = Math.max(-1, ...e.sets.map((s) => s.position + (s.sides ? 1 : 0)));
        const free = !e.sets.some(
          (s) =>
            s.position + (s.sides ? 1 : 0) >= Number(asked) &&
            s.position < Number(asked) + rows,
        );
        const position = free ? Number(asked) : last + 1;
        e.sets.push({ ...row, position });
        return { position };
      },
      untick: (entry: unknown, position: unknown) => {
        const e = of(entry);
        const there = e.sets.find((s) => s.position === position);
        e.sets = e.sets.filter((s) => s !== there);
        return there ? { undo: null } : false;
      },
      page: () =>
        kept.map((e) =>
          exercise({
            entryId: e.entryId,
            exerciseId: e.exerciseId,
            unilateral: e.unilateral,
            betweenS: 10,
            done: [...e.sets]
              .sort((a, b) => a.position - b.position)
              .map((s) => ({
                ...done(s.position),
                startedAt: s.startedAt,
                endedAt: s.endedAt,
                sides: s.sides && { ...s.sides, left: 8, right: 8 },
              })),
          }),
        ),
    };
  };

  /** One run by its seed: what went wrong, or null. */
  async function run(seed: number): Promise<string | null> {
    let n = seed * 7919 + 1;
    const chance = () => (n = (n * 48271) % 2147483647) / 2147483647;
    const pick = (k: number) => Math.floor(chance() * k);
    phone.clear();
    const s = server();
    let calm = false;
    let page = 0;
    let over = false;
    let see!: ReturnType<typeof open>;
    /** An action of this page: it lands, fails, or lands with its answer lost, after a while. */
    const send =
      (mine: number, act: (...a: unknown[]) => unknown) =>
      (...a: unknown[]) =>
        new Promise((yes, no) => {
          const how = calm ? 0 : pick(3);
          setTimeout(
            () => {
              const r = how === 1 ? null : act(...a);
              // the page it was asked by is gone: its answer too
              if (mine !== page) return;
              if (how > 0) return no(new TypeError("Failed to fetch"));
              yes(r);
              see.read(s.page());
            },
            calm ? 0 : pick(4) * 3000,
          );
        });
    const load = () => {
      const mine = ++page;
      see = open(s.page(), {
        tick: send(mine, s.tick),
        untick: send(mine, (e, p) => {
          const row = s.kept
            .find((x) => x.entryId === e)!
            .sets.find((o) => o.position === p);
          if (row) undone.add(row.startedAt);
          return s.untick(e, p);
        }),
        finish: send(mine, () => void (over = true)),
      });
    };
    const undone = new Set<number>();
    const truth: { entry: string; exerciseId: string; row: Partial<Row> }[] = [];
    let begun: { entry: number; from: number; sx?: number; right?: number } | null = null;
    load();
    const log: string[] = [];
    for (let k = 0; k < 45 && !over; k++) {
      const what = pick(12);
      log.push(what + "@" + (Date.now() - T0) / 1000);
      if (what < 7) {
        const lit = see.lit();
        const e = s.kept[begun?.entry ?? lit]!;
        if (begun && begun.entry !== lit)
          return "lit " + lit + ", begun on " + begun.entry;
        see.tap();
        const now = Date.now();
        if (!begun) begun = { entry: lit, from: now + 5000 };
        else if (e.unilateral && begun.sx === undefined) {
          begun.sx = Math.max(begun.from + 1000, now - 5000);
          begun.right = now + 10_000;
        } else {
          const from = begun.right ?? begun.from;
          truth.push({
            entry: e.entryId,
            exerciseId: e.exerciseId,
            row: {
              startedAt: begun.from,
              endedAt: Math.max(from + 1000, now - 5000),
              sides: begun.right
                ? expect.objectContaining({ leftEnd: begun.sx, rightStart: begun.right })
                : null,
            },
          });
          begun = null;
        }
        // past the setup, or the change: the next tap is the set's
        await wait(11 + pick(20));
        see.shown("reps");
      } else if (what === 7) {
        if (!begun) see.go(pick(3));
      } else if (what === 8) load();
      else if (what === 9) {
        const e = s.kept[pick(3)]!;
        // «Cambia», here or on another device: only before its first set
        if (e.sets.length === 0 && begun?.entry !== s.kept.indexOf(e)) {
          e.exerciseId = e.exerciseId.endsWith("b")
            ? e.exerciseId.slice(0, -1)
            : e.exerciseId + "b";
          see.read(s.page());
        }
      } else if (what === 10) see.undo();
      else if (!begun && pick(3) === 0) await Promise.race([see.finish(), wait(60)]);
      else online();
      await wait(pick(8));
    }
    const kept = () =>
      waiting() as unknown as { startedAt: number; exerciseId: string }[];
    const fault = (end: boolean) => {
      for (const t of truth) {
        const at = s.kept.flatMap((e) =>
          e.sets.filter((r) => r.startedAt === t.row.startedAt).map((r) => ({ e, r })),
        );
        if (undone.has(t.row.startedAt!) && at.length === 0) continue;
        const here = kept().filter((o) => o.startedAt === t.row.startedAt);
        if (at.length > 1) return "stored twice";
        if (at.length === 0) {
          if (here.length !== 1) return "lost " + JSON.stringify(t);
          const e = s.kept.find((x) => x.entryId === t.entry)!;
          if (end && e.exerciseId === t.exerciseId) return "not sent";
          continue;
        }
        const [{ e, r }] = at as [(typeof at)[number]];
        if (e.entryId !== t.entry || r.exerciseId !== t.exerciseId) return "elsewhere";
        expect(r).toMatchObject(t.row);
      }
      for (const e of s.kept) {
        const starts = [...e.sets]
          .sort((a, b) => a.position - b.position)
          .map((r) => r.startedAt);
        if (starts.some((x, i) => i > 0 && x < starts[i - 1]!)) return "out of order";
        if (e.sets.length > truth.length) return "one more";
      }
      return null;
    };
    const told = (no: string | null) =>
      no && no + " · seed " + seed + " · " + log.join(" ");
    await wait(60);
    seen.done += truth.length;
    seen.waited += waiting().length;
    seen.off += undone.size;
    const no = fault(false);
    if (no) return told(no);
    calm = true;
    load();
    await wait(60);
    return told(fault(true));
  }

  it("each set is stored once, in order, on its exercise, with its own times, or it waits", async () => {
    const faults: string[] = [];
    Object.assign(seen, { done: 0, waited: 0, twice: 0, off: 0 });
    for (let seed = 1; seed <= 150; seed++) {
      const no = await run(seed);
      if (no) faults.push(no);
    }
    expect(faults).toEqual([]);
    // the runs did meet what they are for
    for (const n of Object.values(seen)) expect(n).toBeGreaterThan(30);
  }, 120_000);
});
