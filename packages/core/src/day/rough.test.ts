import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import { createTestDb, createTestUser } from "../db/test-db";
import { readEnergyRows } from "../energy/read";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { call } from "../verbs/door";
import { recorded } from "../verbs/undo";
import { revert, revive, type Change } from "../verbs/writer";
import { readClosure, setClosure } from "./closure";
import { sayDay, setRoughVerb, type SaidDay } from "./rough";
import { readRangeDecisions } from "./targets";

const FEAST = { low: 4300, high: 6200 };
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
    await call(db, a, setRoughVerb, { day: "2026-12-25", rough: FEAST });
    expect(await said(a)).toEqual({ "2026-12-25": FEAST });
    expect(await said(b)).toEqual({});
    await call(db, b, setRoughVerb, { day: "2026-12-25", rough: null });
    const typed = { low: null, high: 5000 };
    await call(db, a, setRoughVerb, { day: "2026-12-25", rough: typed });
    expect(await said(a)).toEqual({ "2026-12-25": typed });
    await call(db, a, setRoughVerb, { day: "2026-12-25", rough: null });
    expect(await said(a)).toEqual({});
  });

  it("it does not close the day; closed whole, the mark waits, opened again it is back", async () => {
    await call(db, a, setRoughVerb, { day: "2026-12-26", rough: FEAST });
    expect((await readEnergyRows(db, a, from, to)).closed).toEqual([]);
    await setClosure(db, a, "2026-12-26", "complete");
    expect(await said(a)).toEqual({});
    await setClosure(db, a, "2026-12-26", null);
    expect(await said(a)).toEqual({ "2026-12-26": FEAST });
  });

  it("a day an older version closed «in part» takes a range, and stays as it was", async () => {
    const day = "2026-12-28";
    await setClosure(db, a, day, "partial");
    await call(db, a, setRoughVerb, { day, rough: FEAST });
    expect(await said(a)).toMatchObject({ [day]: FEAST });
    expect((await readEnergyRows(db, a, from, to)).partial).toEqual([day]);
    await call(db, a, setRoughVerb, { day, rough: null });
    expect(await said(a)).not.toHaveProperty(day);
    expect(await readClosure(db, a, day)).toBe("partial");
  });

  describe("a command whose answer was lost, asked again (ADR-0070)", () => {
    const [one, two, three] = [1, 2, 3].map(
      (n) => "00000000-0000-4000-8000-00000000000" + n,
    ) as [string, string, string];
    const R = (high: number) => ({ low: null, high });
    const ask = (day: string, what: SaidDay, id: string, lost: string[] = [], o = a) =>
      recorded(() => sayDay(db, o, { day, said: what, asked: { id, lost } }));
    /** Its «Annulla»: what was lost, then its own (`oggi/day-acts.ts`), as the token carries it. */
    const back = ({ value, changes }: Awaited<ReturnType<typeof ask>>) =>
      revert(
        db,
        a,
        (JSON.parse(JSON.stringify([...value, ...changes])) as Change[]).map(revive),
      );
    const on = async (day: string) => (await said(a))[day];

    it("the same one: stored once, its «Annulla» goes back to the range before", async () => {
      const day = "2026-12-29";
      await call(db, a, setRoughVerb, { day, rough: R(3000) });
      await ask(day, R(5000), one);
      const again = await ask(day, R(5000), one);
      expect(again.changes).toEqual([]);
      expect(await on(day)).toEqual(R(5000));
      expect(await back(again)).toEqual({ ok: true });
      expect(await on(day)).toEqual(R(3000));
    });

    it("another one after it: «Annulla» goes back before the lost one; closed whole too", async () => {
      const day = "2026-12-30";
      await setClosure(db, a, day, "complete");
      await ask(day, R(4000), two);
      expect([await readClosure(db, a, day), await on(day)]).toEqual([null, R(4000)]);
      const whole = await ask(day, "whole", three, [two]);
      expect([await readClosure(db, a, day), await on(day)]).toEqual([
        "complete",
        undefined,
      ]);
      expect(await back(whole)).toEqual({ ok: true });
      expect(await readClosure(db, a, day)).toBe("complete");
      await setClosure(db, a, day, null);
      expect(await on(day)).toBeUndefined();
    });

    it("another user's command of that id is not theirs", async () => {
      const got = await ask("2026-12-29", R(6000), one, [], b);
      expect(got.value).toEqual([]);
      expect((await said(b))["2026-12-29"]).toEqual(R(6000));
      expect(await on("2026-12-29")).toEqual(R(3000));
    });
  });

  it("a range upside down or over the limit is refused", async () => {
    for (const bad of [
      { low: 5000, high: 4000 },
      { low: 0, high: 50_000 },
      { low: 0, high: 0 },
      { low: null, high: 0 },
    ])
      await expect(
        call(db, a, setRoughVerb, { day: "2026-12-27", rough: bad }),
      ).rejects.toThrow();
  });
});
