import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { createTestDb, createTestUser } from "../db/test-db";
import { readEnergyRows } from "../energy/read";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { setClosure } from "./closure";
import { setRough } from "./rough";
import { readRangeDecisions } from "./targets";

const FEAST = { level: "feast" as const, low: 4300, high: 6200 };
const from = "2026-12-20";
const to = "2026-12-31";

describe("a day said roughly (BD-46)", () => {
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

  /** As the filter and as a page read it: the same. */
  const said = async (o: Owner) => {
    const energy = (await readEnergyRows(db, o, from, to)).rough ?? new Map();
    const page = (await readRangeDecisions(db, o, from, to)).rough;
    expect(page).toEqual(energy);
    return Object.fromEntries(page);
  };

  it("said, changed, taken away; only for its owner", async () => {
    await setRough(db, a, "2026-12-25", FEAST);
    expect(await said(a)).toEqual({ "2026-12-25": FEAST });
    expect(await said(b)).toEqual({});
    await setRough(db, b, "2026-12-25", null);
    const typed = { level: null, low: 5000, high: 5000 };
    await setRough(db, a, "2026-12-25", typed);
    expect(await said(a)).toEqual({ "2026-12-25": typed });
    await setRough(db, a, "2026-12-25", null);
    expect(await said(a)).toEqual({});
  });

  it("it does not close the day; closed, the mark waits, opened again it is back", async () => {
    await setRough(db, a, "2026-12-26", FEAST);
    expect((await readEnergyRows(db, a, from, to)).closed).toEqual([]);
    await setClosure(db, a, "2026-12-26", "complete");
    expect(await said(a)).toEqual({});
    await setClosure(db, a, "2026-12-26", null);
    expect(await said(a)).toEqual({ "2026-12-26": FEAST });
  });

  it("a range upside down or over the limit is refused", async () => {
    for (const bad of [
      { level: null, low: 5000, high: 4000 },
      { level: null, low: 0, high: 50_000 },
    ])
      await expect(setRough(db, a, "2026-12-27", bad)).rejects.toThrow();
  });
});
