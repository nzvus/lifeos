// W-233, BD-44, DT-67: the page's own wiring of a run — the switch, the store, the row's words.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Fact } from "@lifeos/core/band";
import { day, none, ROME } from "@lifeos/core/band/test-band";
import { choose, looked, opened, shownNow } from "./here";
import { answered, fileOf, handOf } from "./test-hand";

const state = vi.hoisted(() => ({ on: false }));
vi.mock("./writes", () => ({
  get BAND_WRITES() {
    return state.on;
  },
}));

const midnight = new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10);
const file = fileOf({
  ...none,
  days: [day(midnight + "T00:00Z", null, { hrRest: 55 }, 0)],
});
const held = new Map<string, string>();
const sent: Fact[][] = [];
const user = (owner: string) => ({
  owner,
  clock: ROME,
  send: async (facts: Fact[]) => (sent.push(facts), { is: "ok" as const }),
});
beforeEach(() => {
  held.clear();
  sent.length = 0;
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (k: string) => held.get(k) ?? null,
      setItem: (k: string, v: string) => void held.set(k, v),
    },
  });
});

describe("the band on this phone (BD-44, DT-67, W-233)", () => {
  it("off: opened, looked at and chosen, the last day is shown and nothing is sent", async () => {
    state.on = false;
    const { hand, calls } = handOf([file], answered("yes"));
    await opened(hand, user("a"));
    expect(shownNow()).toMatchObject({
      owner: "a",
      trouble: null,
      last: { day: midnight, vital: { field: "hrRest", n: 55 } },
    });
    await looked(hand, user("a"));
    await choose(hand, user("a"));
    await opened(hand, user("a")); // in line after the choice's own run, then within its hour
    expect(calls).toEqual([
      "rows",
      "ask",
      "rows",
      "rows",
      "choose",
      "rows",
      "rows",
      "ask",
      "rows",
      "at",
    ]);
    expect(sent).toEqual([]);
  });

  it("on: the same opening sends, once", async () => {
    state.on = true;
    const { hand } = handOf([file]);
    await Promise.all([opened(hand, user("a")), opened(hand, user("a"))]);
    expect(sent).toHaveLength(1);
    // the row says what the server took, never only that the file was read
    expect(shownNow()).toMatchObject({ days: [midnight] });
  });

  it("the picker shut with nothing chosen changes nothing; a file refused is said", async () => {
    const { hand, calls } = handOf([file]);
    await looked(hand, user("b"));
    const was = shownNow();
    hand.choose = async () => ({ ok: false, reason: "cancelled" });
    await choose(hand, user("b"));
    expect(shownNow()).toBe(was);
    hand.choose = async () => ({ ok: false, reason: "refused" });
    await choose(hand, user("b"));
    expect(shownNow()).toMatchObject({ owner: "b", trouble: "refused", last: was!.last });
    expect(calls).toEqual(["rows"]);
  });
});
