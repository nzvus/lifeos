import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { exportAll } from "../account/export";
import { MAX, parseTimings, recordTimings } from "./timings";

const one = {
  at: Date.parse("2026-12-13T10:00:00Z"),
  kind: "move",
  path: "/oggi/2026-12-12",
  ms: 412,
  bytes: 18_300,
  device: "phone",
};

describe("the waits timed on his phone (DT-64, ADR-0067)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
  });
  afterAll(() => close());

  it("a batch keeps its timings and drops what is not one", () => {
    expect(parseTimings(null)).toEqual([]);
    expect(
      parseTimings([
        one,
        { ...one, kind: "scroll" },
        { ...one, ms: -1 },
        { ...one, path: "https://x" },
        { ...one, bytes: null, kind: "tap" },
      ]),
    ).toHaveLength(2);
    expect(parseTimings(Array.from({ length: MAX + 5 }, () => one))).toHaveLength(MAX);
  });

  it("written for its owner, in his export only (a cross-user read)", async () => {
    await recordTimings(db, a, parseTimings([one]));
    await recordTimings(db, b, parseTimings([{ ...one, ms: 999 }]));
    const ofA = (await exportAll(db, a, new Date())).tables.timings as { ms: number }[];
    expect(ofA.map((r) => r.ms)).toEqual([412]);
    const ofB = (await exportAll(db, b, new Date())).tables.timings as { ms: number }[];
    expect(ofB.map((r) => r.ms)).toEqual([999]);
  });
});
