import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { MAX, recordTimings } from "../measures/timings";
import { MEASURE_VERBS } from "./all";
import { run, type Verb } from "./door";
import { ownerTables, seeded, type Seeded } from "./property";
import { revert } from "./writer";

// PAT-24, Q-552 (a) (task 8 of change 2026-12-15-write-door): the waits his phone timed (OBJ-87,
// DT-64) through the door. Each verb on 60 seeded batches over timings earlier runs kept, bad
// ones among them (a kind, a time, an address, a batch past MAX): do then `revert` = every
// `V2_TABLES` table as before; refused = nothing written; the command parsed again from its JSON
// is the same input; the other person, with timings of his own, untouched.

const asVerb = (v: (typeof MEASURE_VERBS)[number]) => v as Verb<unknown, unknown>;

/** A timing as the phone sends it; now and then one the batch's schema refuses. */
const aTiming = (r: Seeded) => ({
  at: r.next() < 0.03 ? -1 : Date.parse("2026-12-15T08:00:00Z") + r.int(0, 86_400_000),
  kind: r.next() < 0.03 ? "scroll" : r.pick(["load", "move", "tap"]),
  path:
    r.next() < 0.03 ? "https://x" : r.pick(["/oggi", "/cibo/elenco", "/oggi/2026-12-14"]),
  ms: r.next() < 0.03 ? 600_000 : r.int(0, 5000),
  bytes: r.pick([null, 0, r.int(1, 2_000_000)]),
  device: r.pick(["phone", "computer"]),
});
const INPUTS: Record<string, (r: Seeded) => unknown> = {
  recordTimings: (r) =>
    Array.from({ length: r.next() < 0.03 ? MAX + 1 : r.int(0, 6) }, () => aTiming(r)),
};

describe("the waits timed on his phone through the door (PAT-24, Q-552 (a))", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  const tables = (o: Owner) => ownerTables(db, o);

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    const r = seeded(7);
    await recordTimings(
      db,
      b,
      [aTiming(r), aTiming(r)].filter(
        (x) =>
          x.ms < 600_000 && x.at > 0 && x.kind !== "scroll" && x.path.startsWith("/"),
      ) as never,
    );
  });
  afterAll(() => close());

  it("every measure verb has random inputs here", () => {
    for (const v of MEASURE_VERBS) expect(INPUTS[v.name], v.name).toBeDefined();
  });

  it.each(MEASURE_VERBS.map((v) => [v.name, v] as const))(
    "%s: a bad input is refused and writes nothing",
    async (_name, verb) => {
      const before = await tables(a);
      const r = await run(db, a, asVerb(verb), 42);
      expect(r.ok).toBe(false);
      expect(await tables(a)).toEqual(before);
    },
  );

  const wrote: Record<string, number> = {};
  afterAll(() =>
    console.log("measure verbs, runs that wrote of 60:", JSON.stringify(wrote)),
  );

  it.each(MEASURE_VERBS.map((v) => [v.name, v] as const))(
    "%s: do then undo leaves every table as it was",
    async (_name, verb) => {
      const r = seeded(verb.name.length * 7919 + verb.name.charCodeAt(2));
      const others = await tables(b);
      let moved = 0;
      for (let i = 0; i < 60; i++) {
        // a state to act on: now and then a batch kept (not undone)
        if (i % 6 === 5) await run(db, a, asVerb(verb), INPUTS[verb.name]!(r));
        const before = await tables(a);
        const input = INPUTS[verb.name]!(r);
        const done = await run(db, a, asVerb(verb), input).catch(() => null);
        if (!done?.ok) {
          expect(await tables(a), JSON.stringify(input)).toEqual(before);
          continue;
        }
        // the command, sent as JSON, is the same input once parsed (ADR-0070)
        expect([done.command.verb, done.command.id]).toEqual([verb.name, null]);
        expect(verb.input.parse(JSON.parse(JSON.stringify(done.command.input)))).toEqual(
          done.command.input,
        );
        if (JSON.stringify(await tables(a)) !== JSON.stringify(before)) moved++;
        expect(await revert(db, a, done.changes)).toEqual({ ok: true });
        expect(await tables(a), JSON.stringify(input)).toEqual(before);
      }
      wrote[verb.name] = moved;
      expect(moved, "runs that wrote").toBeGreaterThan(5);
      expect(await tables(b)).toEqual(others);
    },
  );

  it("the old function writes the batch for its owner only, and an empty one opens nothing", async () => {
    const before = await tables(a);
    expect(await recordTimings(db, a, [])).toBe(0);
    expect(await tables(a)).toEqual(before);
    const one = {
      at: Date.parse("2026-12-15T10:00:00Z"),
      kind: "tap",
      path: "/oggi",
      ms: 87,
      bytes: null,
      device: "phone",
    } as const;
    expect(await recordTimings(db, a, [one])).toBe(1);
    expect((await tables(a)).timings!.length).toBe(before.timings!.length + 1);
  });
});
