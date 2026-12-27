// A scheda or an esercizio at an hour of today still to come is planned, the gym not started
// (W-283, MOD-15); now, or an hour gone by, it is refused: that is the gym's start.
import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { instantAt } from "../engines/time";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { clock, NOW, on, repeatBed, TODAY } from "../plans/test-repeat";
import { undo } from "../verbs";
import { ownerTables } from "../verbs/property";
import { logThing } from "./log";

let db: Db;
let close: () => Promise<void>;
let a: Owner;
let b: Owner;
let n = 0;
beforeAll(async () => {
  const t = await createTestDb();
  db = t.db as unknown as Db;
  close = t.close;
});
afterAll(() => close());
const user = async () =>
  ownerFromVerifiedSession(
    await createTestUser(db as never, `later${(n += 1)}@example.test`),
  );
beforeEach(async () => {
  [a, b] = [await user(), await user()];
});
const { routine } = repeatBed(() => ({ db, a, food: "" }));

/** The scheda, or its one esercizio; and the esercizio either holds. */
async function thing(kind: "scheda" | "esercizio") {
  const push = await routine();
  const [part] = await db
    .select({ id: s.catalogParts.partItemId })
    .from(s.catalogParts)
    .where(eq(s.catalogParts.itemId, push));
  return { id: kind === "scheda" ? push : part!.id, lift: part!.id };
}
const log = (item: string, minute: number | null, id?: string, owner = a, day = TODAY) =>
  logThing(
    db,
    owner,
    { key: "item:" + item, day, minute },
    { clock, now: NOW, today: TODAY, choices: [], ...(id ? { id } : {}) },
  );
const sessions = () =>
  db
    .select()
    .from(s.entries)
    .where(and(eq(s.entries.userId, a.id), isNull(s.entries.parentId)));

// it is 20:00
describe.each(["scheda", "esercizio"] as const)("a %s, later today", (kind) => {
  it("is planned at its hour with its exercises, once for a tap asked twice; one «Annulla»", async () => {
    const t = await thing(kind);
    const before = await ownerTables(db, a);
    const tap = crypto.randomUUID();
    const r = await log(t.id, 1290, tap);
    expect(r).toMatchObject({ ok: true, id: tap, kind: "session" });
    expect(await log(t.id, 1290, tap)).toMatchObject({ ok: true, id: tap });
    expect(await sessions()).toMatchObject([
      {
        id: tap,
        day: TODAY,
        status: "planned",
        startAt: instantAt(TODAY, 1290, clock),
        itemId: kind === "scheda" ? t.id : null,
      },
    ]);
    const kids = await db.select().from(s.entries).where(eq(s.entries.parentId, tap));
    expect(kids.map((k) => [k.itemId, k.status])).toEqual([[t.lift, "planned"]]);
    if (!r.ok) throw new Error(r.refused);
    expect(await undo(db, a, r.undo)).toMatchObject({ ok: true });
    expect(await ownerTables(db, a)).toEqual(before);
  });

  it("an hour still to come inside the slack, and one of the night after, are planned too", async () => {
    const t = await thing(kind);
    for (const minute of [1201, 1500])
      expect(await log(t.id, minute)).toMatchObject({ ok: true });
    expect((await sessions()).map((e) => e.status)).toEqual(["planned", "planned"]);
  });

  it("now, no hour, an hour or a day gone, another user's: refused, nothing written", async () => {
    const t = await thing(kind);
    const refused = { ok: false, refused: "not_yet" };
    for (const minute of [1200, 1199, 480, null])
      expect(await log(t.id, minute)).toEqual(refused);
    expect(await log(t.id, 1290, undefined, a, on(-1))).toEqual(refused);
    expect(await log(t.id, 1290, undefined, b)).toEqual(refused);
    expect(await sessions()).toEqual([]);
  });
});
