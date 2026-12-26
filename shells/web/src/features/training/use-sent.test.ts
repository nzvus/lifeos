// What waits on a set, asked of a server that refuses, hangs or is asked by two tabs (ADR-0070,
// TR-07, TR-13): a refused number takes no other with it, and on one phone the last tap wins.
import { describe, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("./test-tabs")).fake.react,
}));

import { checkChange, checkSet, type SetInput } from "@lifeos/core/training/set-input";
import { exercise, online, T0, wait } from "./test-gym";
import { make } from "./test-tabs";
import { inTurn, useSent } from "./use-sent";

const lost = () => Promise.reject(new TypeError("Failed to fetch"));
const set = {
  id: "id1",
  entryId: "e",
  exerciseId: "x",
  input: { reps: "8", loadKg: "40", rir: "2", durationS: "", warmup: false },
  startedAt: T0 - 20_000,
  endedAt: T0,
  sides: null,
};

/** A server that stores one set, checked as the real one does, and the tabs that ask it. */
function server() {
  const s = {
    row: null as SetInput | null,
    net: true,
    loseAnswer: false,
    asked: 0,
    said: [] as string[],
  };
  const tab = () => {
    /** How late a request of this tab lands (`first`), or is answered (`then`). */
    const late = { first: 0, then: 0 };
    const act = async <T>(f: () => T) => {
      if (!s.net) return lost();
      const { first, then } = late;
      if (first) await new Promise((ok) => setTimeout(ok, first));
      s.asked++;
      const r = f();
      if (then) await new Promise((ok) => setTimeout(ok, then));
      if (!s.loseAnswer) return r;
      s.loseAnswer = false;
      return lost();
    };
    const actions = {
      tick: (_e: string, _p: number, input: SetInput) =>
        act(() => {
          if (s.row) return { position: 1 };
          const c = checkSet(input);
          if (!c.ok) return { refused: c.error };
          s.row = { ...input };
          return { position: 1 };
        }),
      change: (_e: string, _p: number, input: Partial<SetInput>) =>
        act(() => {
          const c = checkChange(input);
          if (!c.ok) return c.error as string;
          s.row = { ...s.row!, ...input };
          return null;
        }),
      side: async () => true,
      untick: async () => ({ undo: null }),
    };
    const { draw } = make();
    const read = [exercise({ done: [] })];
    const use = () =>
      draw(() =>
        useSent({
          sessionId: "s",
          read,
          actions: actions as never,
          saved: () => {},
          failed: (why) => void (why && s.said.push(why)),
        }),
      );
    return {
      late,
      actions,
      use,
      change: (input: Partial<SetInput>) => use().change(set, { input }),
    };
  };
  return { s, tab };
}

describe("a number refused on a set that waits", () => {
  /** The set stored, then the server slow to answer. */
  const stored = async (then = 1000) => {
    const { s, tab } = server();
    const t = tab();
    t.use().add(set);
    await wait(0);
    t.late.then = then;
    return { s, t };
  };
  it("sent with good ones: they are stored, and it is said which was refused", async () => {
    const { s, t } = await stored(0);
    s.row = null;
    s.loseAnswer = true;
    t.use().add({ ...set, id: "id2", endedAt: T0 + 9 });
    await wait(0);
    s.net = false;
    t.change({ loadKg: "45", perDumbbell: true });
    t.use().change({ id: "id2" }, { input: { loadKg: "45", perDumbbell: true } });
    t.use().change({ id: "id2" }, { input: { rir: "11" } });
    t.use().change({ id: "id2" }, { input: { reps: "1000" } });
    await wait(0);
    s.net = true;
    s.said = [];
    expect(await t.use().all()).toBeNull();
    expect(s.row).toMatchObject({ reps: "8", loadKg: "45", perDumbbell: true, rir: "2" });
    expect(s.said).toEqual(["rir reps"]);
  });
  it("put right while the wrong one is on its way: the right one is stored", async () => {
    const { s, t } = await stored();
    t.change({ reps: "1000" });
    await wait(0.5);
    t.change({ reps: "10" });
    await wait(5);
    expect(s.row!.reps).toBe("10");
  });
  it("another number changed while it is on its way: that one is stored", async () => {
    const { s, t } = await stored();
    t.change({ reps: "1000" });
    await wait(0.5);
    t.change({ rir: "1" });
    await wait(5);
    expect(s.row).toMatchObject({ reps: "8", rir: "1" });
    // the tick, the refused one once, the good one
    expect(s.asked).toBe(3);
  });
  it("the load typed again a dumbbell while the first is on its way: stored as typed", async () => {
    const { s, t } = await stored();
    t.change({ loadKg: "20", perDumbbell: true });
    await wait(0.5);
    t.change({ loadKg: "22", perDumbbell: true });
    await wait(5);
    expect(s.row).toMatchObject({ loadKg: "22", perDumbbell: true });
  });
  it("mistyped with the set itself on its way, after a good one: the good one is stored", async () => {
    const { s, tab } = server();
    const t = tab();
    t.late.then = 1000;
    t.use().add(set);
    await wait(0.2);
    t.change({ loadKg: "45", perDumbbell: false });
    t.change({ reps: "1000" });
    await wait(8);
    expect(s.row).toMatchObject({ reps: "8", loadKg: "45" });
  });
});

describe("one phone: the last tap wins", () => {
  /** Two tabs, both with 9 to send; the second one's lands 3 s late. */
  const both = async () => {
    const { s, tab } = server();
    const [a, b] = [tab(), tab()];
    a.use().add(set);
    await wait(0);
    s.net = false;
    a.change({ reps: "9" });
    await wait(0);
    b.use().open();
    await wait(0);
    s.net = true;
    b.late.first = 3000;
    online();
    await wait(1);
    expect(s.row!.reps).toBe("9");
    return { s, a };
  };
  it("both tabs send 9 when the network is back, 10 is tapped in one: 10 holds", async () => {
    const { s, a } = await both();
    a.change({ reps: "10" });
    await wait(10);
    expect(s.row!.reps).toBe("10");
  });
  it("the same, 10 sent by the page's own row, not by the queue: 10 holds", async () => {
    const { s, a } = await both();
    const own = inTurn(a.actions, () => {});
    void own.change("e", 1, { reps: "10" });
    await wait(10);
    expect(s.row!.reps).toBe("10");
  });
  it("one unanswered for 30 s that lands after all: the newer one holds", async () => {
    const { s, tab } = server();
    const a = tab();
    a.use().add(set);
    await wait(0);
    a.late.first = 40_000;
    a.change({ reps: "9" });
    await wait(32);
    a.late.first = 0;
    a.change({ reps: "10" });
    await wait(30);
    expect(s.row!.reps).toBe("10");
  });
  it("a browser with no Web Locks sends all the same", async () => {
    vi.stubGlobal("navigator", {});
    const { s, tab } = server();
    const a = tab();
    a.use().add(set);
    await wait(0);
    a.change({ reps: "9" });
    await wait(0);
    expect(s.row!.reps).toBe("9");
  });
});
