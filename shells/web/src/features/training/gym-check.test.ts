// The checker's tries at breaking the queue of sets (ADR-0070, TR-07, TR-13): red = broken.
import { describe, expect, it, vi } from "vitest";

const tabs = vi.hoisted(() => ({
  now: null as null | { react: Record<string, unknown> },
}));
vi.mock("react", async (orig) => {
  const { fake } = await import("./gym-react.fake");
  const by = Object.fromEntries(
    Object.keys(fake.react).map((k) => [
      k,
      (...a: unknown[]) =>
        ((tabs.now ?? fake).react as Record<string, (...a: unknown[]) => unknown>)[k]!(
          ...a,
        ),
    ]),
  );
  return { ...(await orig<object>()), ...by };
});
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("./pausa-push", () => ({ usePausaPush: () => {} }));

import { checkSet, type SetInput } from "@lifeos/core/training/set-input";
import {
  addSet,
  changeSet,
  createExercise,
  removeSet,
  startSession,
} from "@lifeos/core/training";
import type { Db } from "@lifeos/core/db/db";
import { trainingSets } from "@lifeos/core/db/schema";
import { createTestDb, createTestUser } from "@lifeos/core/db/test-db";
import { readEntry } from "@lifeos/core/entries";
import { ownerFromVerifiedSession } from "@lifeos/core/identity/owner";
import type { CubeData } from "@lifeos/kit";
import { Gym } from "./Gym";
import { fake } from "./gym-react.fake";
import {
  done,
  exercise,
  online,
  open,
  part,
  phone,
  props,
  T0,
  wait,
} from "./gym-screen.fake";
import type { Props, Verb } from "./gym-screen.fake";
import type { GymExercise } from "./gym-types";
import { useSent } from "./use-sent";

type Act = (...a: unknown[]) => Promise<unknown>;
const lost = () => Promise.reject(new TypeError("Failed to fetch"));
const KEY = "lifeos:gym:s";
/** What the phone keeps, the oldest first. */
const waiting = () =>
  (
    (JSON.parse(phone.get(KEY) ?? "{}") as { sent?: { id: string; endedAt: number }[] })
      .sent ?? []
  ).sort((a, b) => a.endedAt - b.endedAt);
type See = ReturnType<typeof open>;
const doSet = async (see: See) => {
  see.tap();
  await wait(25);
  see.shown("reps");
  see.tap();
  await wait(0);
};
const real: Act = async (_e, position, input) => {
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

describe("1, 11 a swap under a waiting set", () => {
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

describe("5 finish and delete", () => {
  it("a save that hangs: Finish answers within two minutes", async () => {
    const finish = vi.fn(async () => {});
    const see = open([exercise()], { tick: () => new Promise(() => {}), finish });
    await doSet(see);
    let over = false;
    void see.finish().then(() => (over = true));
    await wait(120);
    expect(over || finish.mock.calls.length > 0).toBe(true);
  });
  it("deleted with a save on its way: nothing is left on the phone", async () => {
    let no!: (e: Error) => void;
    const see = open([exercise()], {
      tick: () => new Promise((_, n) => (no = n)),
      remove: async () => {},
    });
    await doSet(see);
    await see.remove();
    no(new Error());
    await wait(1);
    expect(phone.size).toBe(0);
  });
});

describe("6, 9 a change that waits against a newer one", () => {
  it("RIR stepped in flight, its change lost, the page read, stepped again: the last holds", async () => {
    let yes!: (v: unknown) => void;
    const tick = vi.fn<Act>(() => new Promise((y) => (yes = y)));
    const store = { rir: 3 as number };
    let net = false;
    const change = vi.fn<Act>(async (_e, _p, c) => {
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
  it("RIR of a set taken off does not stick to the next one in its place", async () => {
    let n = 0;
    const tick = vi.fn<Act>((_e, position) =>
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

describe("4, 12 places that move under a lit waiting set", () => {
  it("another device's set read in its place: a tap changes the lit one, not that", async () => {
    const change = vi.fn<Act>(async () => null);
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
      .fn<Act>()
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
  it("a set landed on f, a page read before it: f still draws it", async () => {
    const e = exercise();
    const f = exercise({ entryId: "f", exerciseId: "z", done: [] });
    const tick = vi.fn<Act>(async () => ({ position: 0 }));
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

describe("7 load typed on a ramp", () => {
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
    const at = waiting() as unknown as { input: SetInput }[];
    expect(at.map((s) => [s.input.loadKg, s.input.warmup])).toEqual([
      ["22.5", true],
      ["35", true],
      ["47.5", false],
    ]);
  });
});

describe("10 refused for good", () => {
  const blank = exercise({
    done: [],
    proposed: [{ reps: null, loadKg: null, durationS: null }] as never,
  });
  it("no reps: can be put right on its bar, and Finish goes", async () => {
    const finish = vi.fn(async () => {});
    const tick = vi.fn<Act>(real);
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
    const tick = vi.fn<Act>().mockImplementationOnce(lost).mockImplementation(real);
    const see = open([blank], { tick, finish });
    see.tap();
    await wait(25);
    see.has("kg");
    see.tap();
    await wait(0);
    see.bar(0);
    see.verb("take");
    await wait(0);
    await see.finish();
    await see.finish();
    expect([finish.mock.calls.length, waiting().length]).toEqual([1, 0]);
  });
  it("one refused: a set of another exercise is stored", async () => {
    const f = exercise({ entryId: "f", exerciseId: "z" });
    const tick = vi.fn<Act>(async (e) =>
      e === "e" ? { refused: "No." } : { position: 1 },
    );
    const see = open([exercise(), f], { tick });
    await doSet(see);
    see.go(1);
    await doSet(see);
    expect(waiting()).toHaveLength(1);
  });
});

describe("13 the phone's store", () => {
  for (const [what, sent] of Object.entries({
    "a null": [null],
    "an old shape": [{ id: "a", entryId: "e", exerciseId: "x", position: 1 }],
    "not a list": { a: 1 },
  }))
    it("sent holds " + what + ": the gym opens", () => {
      phone.set(KEY, JSON.stringify({ sent }));
      expect(open([exercise()]).shown("reps")).toBe("8");
    });
  it("full: the set waits in memory, is sent when it can, and he is told it is not kept", async () => {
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
    online();
    await wait(0);
    expect(tick).toHaveBeenCalledTimes(2);
  });
});

describe("8 two tabs, one phone, one server", () => {
  const input: SetInput = {
    reps: "8",
    loadKg: "40",
    rir: "3",
    durationS: "",
    warmup: false,
    perDumbbell: false,
  };
  const set = {
    id: "id1",
    entryId: "e",
    exerciseId: "x",
    input,
    startedAt: T0,
    endedAt: T0 + 9,
    sides: null,
  };
  async function two() {
    const rows = new Map<string, { position: number; reps: string }>();
    const mode = { now: "refuse" as "refuse" | "lose" | "ok" };
    const actions = {
      tick: async (_e: string, position: number, i: SetInput, t: { id: string }) => {
        if (mode.now === "refuse") return { refused: "No." };
        if (mode.now === "lose") return lost();
        const own = rows.get(t.id);
        if (own) return { position: own.position };
        rows.set(t.id, { position, reps: i.reps });
        return { position };
      },
      change: async (_e: string, p: number, c: Partial<SetInput>) => {
        const r = [...rows.values()].find((o) => o.position === p);
        if (r && c.reps) r.reps = c.reps;
        return r ? null : "gone";
      },
      untick: async (_e: string, p: number) => {
        for (const [k, r] of rows)
          if (r.position === p) return (rows.delete(k), { undo: null });
        return false as const;
      },
      side: async () => true,
    };
    const tab = async (n: string) => {
      const { fake } = (await import(
        /* @vite-ignore */ "./gym-react.fake?" + n
      )) as typeof import("./gym-react.fake");
      fake.leave();
      const read: GymExercise[] = [exercise({ done: [] })];
      return () => {
        tabs.now = fake as never;
        const got = fake.draw(() =>
          useSent({
            sessionId: "s",
            read,
            actions: actions as never,
            saved: () => {},
            failed: () => {},
          }),
        );
        tabs.now = null;
        return got;
      };
    };
    return { rows, mode, a: await tab("a"), b: await tab("b") };
  }
  it("both send the same one: stored once", async () => {
    const { rows, mode, a, b } = await two();
    mode.now = "lose";
    a().add(set);
    await wait(0);
    b().open();
    await wait(0);
    mode.now = "ok";
    online();
    await wait(1);
    expect([rows.size, waiting().length]).toEqual([1, 0]);
  });
  it("taken off in one: the other does not store it", async () => {
    const { rows, mode, a, b } = await two();
    a().add(set);
    await wait(0);
    b().open();
    await wait(0);
    b().takeOff("id1");
    await wait(0);
    mode.now = "ok";
    online();
    await wait(1);
    expect(rows.size).toBe(0);
  });
  it("put right in one after a refusal: the other does not store the old numbers", async () => {
    const { rows, mode, a, b } = await two();
    a().add(set);
    await wait(0);
    b().open();
    await wait(0);
    b().change("id1", { input: { reps: "9" } });
    await wait(0);
    mode.now = "ok";
    online();
    await wait(1);
    expect(rows.get("id1")?.reps).toBe("9");
  });
  it("landed with its answer lost, taken off elsewhere: not stored again", async () => {
    const { rows, mode, a } = await two();
    mode.now = "lose";
    a().add(set);
    await wait(0);
    // it had landed; another device then took it off: the server holds nothing of it
    rows.clear();
    mode.now = "ok";
    online();
    await wait(1);
    expect(rows.size).toBe(0);
  });
});

describe("1 by his own taps", () => {
  const cold = exercise({ done: [] });
  /** The gym drawn whole, for the pieces the harness has no door to. */
  const gym = () => {
    let list: GymExercise[] = [cold];
    const finish = vi.fn(async () => {});
    const swap = vi.fn<Act>(async (_e, id) => {
      const was = list[0]!.exerciseId;
      list = [{ ...cold, exerciseId: id as string }];
      return was;
    });
    fake.leave();
    const actions = { tick: lost, swap, finish } as never;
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
          },
          exercises: list,
          catalog: [],
          actions,
        }),
      );
    const at = (is: (p: Props) => boolean) =>
      props(tree(), is) as never as {
        onClick: () => void;
        onHold: (k: string) => void;
        onPick: (id: string) => Promise<void>;
        held: { verbs: Verb[] };
        toast: { n: number } | null;
        onUndo: (n: number) => void;
        onFinish: () => Promise<void>;
        text?: string;
      };
    tree();
    return {
      swap,
      finish,
      key: () => at((p) => "share" in p).onClick(),
      find: () => {
        at((p) => "chips" in p).onHold("x:0");
        at((p) => "chips" in p)
          .held.verbs.find((v) => v.key === "swap")!
          .onClick();
      },
      pick: () => at((p) => "catalog" in p && "onPick" in p).onPick("y"),
      undo: () => {
        const p = at((q) => "onUndo" in q);
        p.onUndo(p.toast!.n);
      },
      word: () => at((p) => typeof p["text"] === "string")?.text,
      done: () =>
        list[0] &&
        (
          at((p) => "exercises" in p && "aim" in p) as never as {
            exercises: GymExercise[];
          }
        ).exercises[0]!.done.length,
      end: async () => {
        void at((p) => "onFinish" in p && "verbs" in p).onFinish();
        await at((p) => "onFinish" in p && "onBack" in p).onFinish();
      },
    };
  };
  const after = async (g: ReturnType<typeof gym>) => {
    await wait(0);
    const drawn = g.done();
    await g.end();
    return { drawn, finished: g.finish.mock.calls.length, kept: waiting().length };
  };
  it("«Cambia» opened while the set runs, picked after its save failed", async () => {
    const g = gym();
    g.key();
    await wait(10);
    g.find();
    await wait(10);
    g.done();
    g.key();
    await wait(0);
    expect(g.word()).toBeTruthy();
    await g.pick();
    expect(g.swap).toHaveBeenCalledTimes(1);
    expect(await after(g)).toEqual({ drawn: 1, finished: 0, kept: 1 });
  });
  it("«Cambia», a set on the new one not saved, then the toast's «Annulla»", async () => {
    const g = gym();
    g.find();
    await g.pick();
    g.done();
    g.key();
    await wait(25);
    g.done();
    g.key();
    await wait(0);
    expect(waiting()).toHaveLength(1);
    g.undo();
    await wait(0);
    expect(g.swap).toHaveBeenCalledTimes(2);
    expect(await after(g)).toEqual({ drawn: 1, finished: 0, kept: 1 });
  });
});

describe("2 a save with no answer at all", () => {
  it("the next set is begun and done, and both wait", async () => {
    const see = open([exercise()], { tick: () => new Promise(() => {}) });
    await doSet(see);
    await wait(30);
    await doSet(see);
    expect(waiting()).toHaveLength(2);
  });
});

describe("9 the server's part, its real verbs on PGlite", () => {
  it("a set taken off elsewhere stays off, and a newer number holds, when the phone sends again", async () => {
    vi.useRealTimers();
    // the phone's fake window makes PGlite take itself for a browser
    vi.unstubAllGlobals();
    const { db: raw, close } = await createTestDb();
    try {
      const db = raw as unknown as Db;
      const me = ownerFromVerifiedSession(await createTestUser(raw, "a@example.test"));
      const made = await createExercise(db, me, "Rematore", {
        pattern: null,
        equipment: null,
        sides: "both",
      });
      if (made === "taken") throw new Error("taken");
      const at = new Date("2026-12-23T17:00:00Z");
      const sid = await startSession(db, me, {
        day: "2026-12-23",
        startAt: at,
        routineId: null,
        exerciseIds: [made.id],
      });
      const ex = (await readEntry(db, me, sid))!.children[0]!.id;
      const rows = async () => (await db.select().from(trainingSets)).map((r) => r.reps);
      const c = checkSet({
        reps: "8",
        loadKg: "40",
        rir: "",
        durationS: "",
        warmup: false,
      });
      if (!c.ok) throw new Error(c.error);
      const id = crypto.randomUUID();
      const send = () =>
        addSet(db, me, id, ex, 0, c.set, new Date(at.getTime() + 40_000));
      await send();
      await changeSet(db, me, ex, 0, { reps: 12 });
      await send();
      const resent = await rows();
      await removeSet(db, me, ex, 0);
      await send();
      expect({ resent, off: await rows() }).toEqual({ resent: [12], off: [] });
    } finally {
      await close();
    }
  }, 60_000);
});
