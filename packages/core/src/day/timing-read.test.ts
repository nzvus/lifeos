import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readTiming, saveTiming } from "../account/timing";
import { readDay } from "./read";
import { TIMING_DEFAULTS } from "../entries/timing";

// MOD-15 as amended (reframe §11, his 20 Nov): a planned whose day is over follows his setting,
// derived when the day is read, never stored.
describe("a past previsto, as his setting says (MOD-15)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let id: string;
  let written: string;

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    // A planned at 13:00 on a day long over: one typed, one written by a blocco.
    const planned = (source: "typed" | "template") => ({
      userId: a.id,
      kind: "water",
      day: "2026-10-16",
      status: "planned" as const,
      startAt: new Date("2026-10-16T11:00:00Z"),
      source,
    });
    const made = await db
      .insert(s.entries)
      .values([planned("typed"), planned("template")])
      .returning({ id: s.entries.id });
    [id, written] = made.map((r) => r.id) as [string, string];
  });
  afterAll(() => close());

  const shown = async (which = id) =>
    (await readDay(db, a, "2026-10-16")).entries.find((e) => e.id === which)?.status;

  it("defaults: 20 minutes, and still previsto — never saltato by itself (Q-406 (a))", async () => {
    expect(await readTiming(db, a)).toEqual(TIMING_DEFAULTS);
    expect(await shown()).toBe("planned");
  });

  it("confermato shows it fatto, da confermare leaves it previsto; the row never changes", async () => {
    await saveTiming(db, a, { slackMin: 10, pastPlanned: "confirmed" });
    expect(await readTiming(db, a)).toEqual({ slackMin: 10, pastPlanned: "confirmed" });
    expect(await shown()).toBe("done");
    // no day gone by says he ate what only his plan wrote (PL-41, PL-42)
    expect(await shown(written)).toBe("planned");
    await saveTiming(db, a, { slackMin: 10, pastPlanned: "unconfirmed" });
    expect(await shown()).toBe("planned");
    const [row] = await db.select().from(s.entries);
    expect(row!.status).toBe("planned");
  });
});
