// W-233, BD-44, DT-67: one run of the band on the phone — what it asks, what it sends, when it
// sends nothing. Made-up rows in a real SQLite, a made-up hand, clock and server.
import { describe, expect, it, vi } from "vitest";
import { bandFacts, BAND_DAYS_BACK, type BandRows, type Fact } from "@lifeos/core/band";
import { day, minutes, night, none, ROME } from "@lifeos/core/band/test-band";
import type { NoRows } from "@lifeos/app/device/band";
import { keptFor, keyOf } from "./kept";
import { lastDay } from "./last-day";
import {
  bandRun,
  NOTHING_KEPT,
  RUN_EVERY_MS,
  SEND_TRIES,
  type Deps,
  type Said,
  type Sent,
} from "./run";
import { ABSENT, answered, fileOf, handOf, keptOf } from "./test-hand";

const NOW = Date.parse("2026-06-13T10:00Z");
const ROWS: BandRows = {
  ...none,
  minutes: minutes("2026-06-10T22:00Z", "2026-06-13T09:00Z", {
    "2026-06-11T06:10Z": 300,
    "2026-06-12T11:10Z": 900,
  }),
  days: [day("2026-06-11T22:00Z", 900, { hrRest: 55, spo2Mean: 97 }, 8)],
  nights: [night("2026-06-11T21:00Z", "2026-06-12T05:00Z")],
};
/** The same file an hour of steps later. */
const LATER: BandRows = {
  ...ROWS,
  minutes: [
    ...ROWS.minutes,
    ...minutes("2026-06-13T09:00Z", "2026-06-13T09:30Z", { "2026-06-13T09:05Z": 40 }),
  ],
};

const grown = (to: string, steps: number): BandRows => ({
  ...ROWS,
  minutes: [
    ...ROWS.minutes,
    ...minutes("2026-06-13T09:00Z", to, { "2026-06-13T09:05Z": steps }),
  ],
});
const MORE = grown("2026-06-13T10:30Z", 60);
const MOST = grown("2026-06-13T10:50Z", 90);

function phone(
  files: Parameters<typeof handOf>[0],
  more: Partial<Deps> = {},
  ask = answered("silent"),
) {
  const { hand, calls } = handOf(files, ask);
  const sent: Fact[][] = [];
  const said: Said[] = [];
  const clock = { now: NOW };
  const deps: Deps = {
    hand,
    owner: "someone",
    clock: ROME,
    writes: true,
    send: async (facts): Promise<Sent> => (sent.push(facts), { is: "ok" }),
    now: () => clock.now,
    kept: keptOf(),
    say: (s) => void said.push(s),
    ...more,
  };
  const next = () => ((clock.now += RUN_EVERY_MS), bandRun(deps));
  return { deps, calls, sent, said, clock, run: () => bandRun(deps), next };
}

describe("a run of the band (BD-44, DT-67, W-233)", () => {
  it("the switch off: the file is read and said, and no request leaves the page", async () => {
    const p = phone([fileOf(ROWS)], { writes: false }, answered("yes"));
    await p.run();
    expect(p.calls).toEqual(["rows", "ask", "rows"]);
    expect(p.said.at(-1)!.facts!.length).toBeGreaterThan(0);
    expect(p.sent).toEqual([]);
    // nothing is remembered as taken: turned on, all of it goes
    p.deps.writes = true;
    await p.next();
    expect(p.sent).toHaveLength(1);
    expect(p.sent[0]).toEqual(p.said.at(-1)!.facts);
  });

  it("the server still off: nothing is remembered as taken", async () => {
    const p = phone([fileOf(ROWS)], { send: async () => ({ is: "off" }) });
    await p.run();
    expect(p.deps.kept.get().seals).toEqual({});
  });

  it("a request only for what is new: what the file holds, then what the newer one adds", async () => {
    const p = phone([fileOf(ROWS), fileOf(LATER)], {}, answered("yes"));
    await p.run();
    expect(p.calls).toEqual(["rows", "ask", "rows"]);
    expect(p.sent).toHaveLength(2);
    expect(p.sent[1]!.map((f) => [f.kind, f.day, f.values])).toEqual([
      ["steps", "2026-06-13", { steps: 40 }],
    ]);
    await p.next();
    expect(p.sent).toHaveLength(2);
  });

  it("today grows within the hour: a file written since is read and its news sent, Gadgetbridge not asked", async () => {
    const p = phone([fileOf(ROWS)]);
    await p.run();
    for (const [i, [rows, n]] of (
      [
        [MORE, 60],
        [MOST, 90],
      ] as const
    ).entries()) {
      p.clock.now += 60_000;
      const { hand, calls } = handOf([fileOf(rows)]);
      p.deps.hand.rows = hand.rows;
      await p.run();
      expect(p.sent.at(-1)!.map((f) => [f.kind, f.day, f.values["steps"]])).toEqual([
        ["steps", "2026-06-13", n],
      ]);
      await p.run(); // the same file: only its hour is asked
      expect(calls).toEqual(["at", "rows", "at"]);
      expect(p.sent).toHaveLength(i + 2);
    }
    expect(p.calls.filter((c) => c === "ask")).toHaveLength(1);
    // up to when the server knows today: the last minute of the last file
    expect(p.deps.kept.get().to).toBe(Date.parse("2026-06-13T10:50Z"));
    expect(p.deps.kept.get().days).toEqual(["2026-06-11", "2026-06-12", "2026-06-13"]);
  });

  it("the app stopped while Gadgetbridge is waited for: the days are saved, and stay so", async () => {
    const held = new Map<string, string>();
    const store = {
      getItem: (k: string) => held.get(k) ?? null,
      setItem: (k: string, v: string) => void held.set(k, v),
    };
    const file = fileOf(ROWS);
    const p = phone([file], { kept: keptFor("a", store) });
    p.deps.hand.ask = () => new Promise(() => {}); // the app is gone before any answer
    void p.run();
    await vi.waitFor(() => expect(p.sent).toHaveLength(1));
    await vi.waitFor(() => expect(keptFor("a", store).get().undone).toBe(false));
    expect(keptFor("a", store).get().days).toEqual(["2026-06-11", "2026-06-12"]);
    // opened again within the hour: nothing is lost, nothing is sent twice
    const again = phone([file], { kept: keptFor("a", store) });
    await again.run();
    expect(again.calls).toEqual(["at"]);
    expect(again.sent).toEqual([]);
  });

  it("a run left undone is taken up at the next opening, not an hour later, and Gadgetbridge asked once", async () => {
    // no network at first
    let up = false;
    const sent: Fact[][] = [];
    const send = async (facts: Fact[]): Promise<Sent> => {
      if (!up) throw new Error("no network");
      return (sent.push(facts), { is: "ok" });
    };
    const p = phone([fileOf(ROWS)], { send });
    await p.run();
    up = true;
    await p.run();
    expect(sent).toHaveLength(1);
    expect(p.calls.filter((c) => c === "ask")).toHaveLength(1);
    // done: within its hour nothing more is read
    const calls = p.calls.length;
    await p.run();
    expect(p.calls.slice(calls)).toEqual(["at"]);

    // a good file with nothing new, then one half written on asking: no trouble is said
    p.deps.hand.rows = handOf([fileOf(ROWS), "cut"]).hand.rows;
    p.deps.hand.ask = async () => answered("yes");
    await p.next();
    expect(p.said.at(-1)).toEqual({ trouble: null });

    // the file not there yet, then there
    const q = phone(["missing", fileOf(ROWS)]);
    await q.run();
    await q.run();
    expect(q.sent).toHaveLength(1);
    // never chosen: said at each opening, so Oggi can ask for it
    const n = phone(["none"]);
    await n.run();
    await n.run();
    expect(n.said).toEqual([{ trouble: "none" }, { trouble: "none" }]);
    // the app shut while Gadgetbridge was asked: what was not sent goes at the next opening
    const shut = phone([fileOf(ROWS)], {
      kept: keptOf({ ...NOTHING_KEPT, ran: NOW - 60_000, undone: true }),
    });
    await shut.run();
    expect(shut.calls).toEqual(["rows"]);
    expect(shut.sent).toHaveLength(1);
  });

  it("a file cut twice, or cut as it is chosen, is no file of Gadgetbridge's: said", async () => {
    const p = phone(["cut"]);
    await p.run();
    await p.run();
    expect(p.said).toEqual([{ trouble: null }, { trouble: "cut" }]);
    const chosen = phone(["cut"]);
    await bandRun(chosen.deps, true);
    expect(chosen.said).toEqual([{ trouble: "cut" }]);
  });

  it("only what changed is sent: an hour more of steps is one fact", async () => {
    const p = phone([fileOf(ROWS), fileOf(LATER)]);
    await p.run();
    await p.next();
    expect(p.sent).toHaveLength(2);
    expect(p.sent[1]!.map((f) => [f.kind, f.day])).toEqual([["steps", "2026-06-13"]]);
  });

  it("twice in an hour is one asking, and the same file is not read again; the user's choice of a file is not made to wait", async () => {
    const p = phone([fileOf(ROWS)]);
    await p.run();
    p.clock.now += RUN_EVERY_MS - 1;
    await p.run();
    expect(p.calls).toEqual(["rows", "ask", "at"]);
    await bandRun(p.deps, true);
    expect(p.calls.slice(3)).toEqual(["rows", "ask"]);
    // the phone's clock put back does not stop the runs
    p.clock.now = NOW - 10 * RUN_EVERY_MS;
    await p.run();
    expect(p.calls.slice(5)).toEqual(["rows", "ask"]);
  });

  it.each<[NoRows, Said["trouble"], string[]]>([
    ["none", "none", ["rows"]],
    ["refused", "refused", ["rows"]],
    ["missing", "missing", ["rows", "ask"]],
    ["unreadable", "unreadable", ["rows", "ask"]],
    ["cut", null, ["rows", "ask"]],
  ])(
    "the file «%s»: said as %s, nothing sent, tried again at the next run",
    async (reason, trouble, calls) => {
      const p = phone([reason, fileOf(ROWS)]);
      await p.run();
      expect(p.said).toEqual([{ trouble }]);
      expect(p.calls).toEqual(calls);
      expect(p.sent).toEqual([]);
      await p.next();
      expect(p.sent).toHaveLength(1);
      expect(p.said.at(-1)!.trouble).toBeNull();
    },
  );

  it("a file cut at first and written again on asking is read in the same run", async () => {
    const p = phone(["cut", fileOf(ROWS)], {}, answered("yes"));
    await p.run();
    expect(p.sent).toHaveLength(1);
  });

  it("written badly on asking: what was read before still goes", async () => {
    const p = phone([fileOf(ROWS), "cut"], {}, answered("yes"));
    await p.run();
    expect(p.sent).toHaveLength(1);
  });

  it("«silent» or «failed»: the file is not read again, and no trouble is said", async () => {
    for (const ask of [answered("silent", "silent"), answered("failed")]) {
      const p = phone([fileOf(ROWS)], {}, ask);
      await p.run();
      expect(p.calls).toEqual(["rows", "ask"]);
      expect(p.said.map((s) => s.trouble)).toEqual([null]);
      expect(p.sent).toHaveLength(1);
    }
  });

  it("«absent» is said, and the file there is still read and sent", async () => {
    const p = phone([fileOf(ROWS)], {}, ABSENT);
    await p.run();
    expect(p.said.at(-1)).toEqual({ trouble: "absent" });
    expect(p.sent).toHaveLength(1);
  });

  it("the hand or the network failing throws nothing, and the next run sends", async () => {
    let up = false;
    const sent: Fact[][] = [];
    const p = phone([fileOf(ROWS)], {
      send: async (facts) => {
        if (!up) throw new Error("no network");
        sent.push(facts);
        return { is: "ok" };
      },
    });
    p.deps.hand.ask = () => Promise.reject(new Error("gone"));
    await p.run();
    up = true;
    await p.next();
    expect(sent).toHaveLength(1);
  });

  it("every refused fact is left out in the one run, whatever their number; they are tried again when nothing else is new", async () => {
    for (const all of [false, true]) {
      const sent: string[][] = [];
      let bad: string[] = [];
      const p = phone([fileOf(ROWS)], {
        send: async (facts) => {
          const ids = facts.map((f) => f.id);
          if (!sent.length) bad = ids.slice(1);
          sent.push(ids);
          const no = ids.filter((id) => bad.includes(id));
          if (!no.length) return { is: "ok" };
          return { is: "refused", id: no[0]!, ...(all ? { ids: no } : {}) };
        },
      });
      await p.run();
      // one request for each it names, all of them in one when the server names them all
      const first = all ? 2 : bad.length + 1;
      expect(bad.length).toBeGreaterThan(1);
      expect(sent).toHaveLength(first);
      expect(sent.at(-1)).toEqual([sent[0]![0]]); // the good one is in
      expect(p.deps.kept.get().undone).toBe(false);
      await p.next(); // nothing else is new: a run with no request, then another try
      expect(sent).toHaveLength(first);
      await p.next();
      expect(sent[first]).toEqual(bad);
    }
  });

  it("a server that refuses without end: a run stops at its bound, and the next opening goes on", async () => {
    let asked = 0;
    const p = phone([fileOf(ROWS)], {
      send: async () => (asked++, { is: "refused", id: "no fact of these" }),
    });
    await p.run();
    expect(asked).toBe(SEND_TRIES);
    expect(p.deps.kept.get().undone).toBe(true);
  });

  it("who is silent is remembered, and forgotten when it answers", async () => {
    const p = phone([fileOf(ROWS)]);
    for (const [ask, mute] of [
      [answered("silent", "silent"), "gadgetbridge"],
      [answered("failed"), "export"],
      [answered("yes", "silent"), "band"],
      [answered("yes"), null],
    ] as const) {
      p.deps.hand.ask = async () => ask;
      await p.next();
      expect(p.deps.kept.get().mute).toBe(mute);
    }
  });

  it("two owners on one phone never mix: their hour, their prints, their ids", async () => {
    const held = new Map<string, string>();
    const store = {
      getItem: (k: string) => held.get(k) ?? null,
      setItem: (k: string, v: string) => void held.set(k, v),
    };
    const file = fileOf(ROWS);
    const [a, b] = ["a", "b"].map((owner) =>
      phone([file], { owner, kept: keptFor(owner, store) }),
    );
    await a!.run();
    await b!.run();
    expect(b!.sent).toHaveLength(1);
    const ids = (p: typeof a) => p!.sent[0]!.map((f) => f.id);
    expect(ids(b).some((id) => ids(a).includes(id))).toBe(false);
    expect([...held.keys()].sort()).toEqual([keyOf("a"), keyOf("b")]);
    // the page loaded again: each one's own memory, and no count or time of theirs in it (DT-60)
    const again = phone([file], { owner: "a", kept: keptFor("a", store) });
    await again.next();
    expect(again.sent).toEqual([]);
    const prints = Object.values(JSON.parse(held.get(keyOf("a"))!).seals);
    expect(prints.every((p) => /^[0-9a-f]{16}$/.test(String(p)))).toBe(true);
  });

  it("a store that refuses: the hour holds while the page is open", async () => {
    const no = () => {
      throw new Error("blocked");
    };
    const p = phone([fileOf(ROWS)], { kept: keptFor("a", { getItem: no, setItem: no }) });
    await p.run();
    await p.run();
    expect(p.calls).toEqual(["rows", "ask", "at"]);
  });

  it("a column gone from the file: unreadable, never a day made of its name", async () => {
    for (const col of ["STEPS", "WAKEUP_TIME", "IDENTIFIER"]) {
      const p = phone([fileOf(ROWS, col)]);
      await p.run();
      expect(p.said, col).toEqual([{ trouble: "unreadable" }]);
      expect(p.sent).toEqual([]);
    }
  });

  it("a long file: the last days alone, each as the whole file gives it", async () => {
    const from = Date.parse("2026-05-01T22:00Z");
    const long: BandRows = { ...none, days: [], minutes: [], nights: [] };
    for (let i = 0; i < 43; i++) {
      const at = from + i * 86_400_000;
      const iso = (ms: number) => new Date(ms).toISOString();
      long.days.push(day(iso(at), 1200, { hrRest: 50 + (i % 9) }, 8));
      long.nights.push(night(iso(at - 3_600_000), iso(at + 6 * 3_600_000)));
      // a step an hour, some hours lost
      for (let m = 0; m < 1440; m += 60)
        if ((i + m) % 7)
          long.minutes.push({ device: 1, at: (at + m * 60_000) / 1000, steps: 10 });
    }
    const p = phone([fileOf(long)]);
    await p.run();
    const whole = bandFacts(long, { owner: "someone", clock: ROME });
    const sent = p.sent[0]!;
    const first = sent[0]!.day;
    expect(sent).toEqual(whole.filter((f) => f.day >= first));
    expect(new Set(sent.map((f) => f.day)).size).toBeLessThanOrEqual(BAND_DAYS_BACK);
    expect(first).toBe("2026-05-17");
  });

  it("the last day as the row shows it: its steps, its longest night, its pulse at rest", () => {
    const facts = bandFacts(
      {
        ...ROWS,
        minutes: minutes("2026-06-11T22:00Z", "2026-06-12T21:00Z", {
          "2026-06-12T11:10Z": 900,
        }),
        nights: [...ROWS.nights, night("2026-06-12T12:00Z", "2026-06-12T13:00Z")],
      },
      { owner: "someone", clock: ROME },
    );
    expect(lastDay(facts)).toEqual({
      day: "2026-06-12",
      steps: { n: 900 },
      night: { from: new Date("2026-06-11T21:00Z"), to: new Date("2026-06-12T05:00Z") },
      vital: { field: "hrRest", n: 55 },
    });
    expect(lastDay([])).toBeNull();
  });
});
