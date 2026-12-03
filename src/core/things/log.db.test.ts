import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import type { FoodChoice } from "../food/choices";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { undo } from "../verbs";
import { logThing, type LogContext } from "./log";

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const now = new Date("2026-12-03T09:00:00Z"); // 10:00 in Rome

describe("one verb logs any thing (PAT-60, ACT-01, ACT-08, ACT-09; Q-264 (a))", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let ctx: LogContext;
  let noci: string;
  let creatina: string;
  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    const [n, c] = await db
      .insert(s.catalogItems)
      .values([
        { userId: a.id, catalog: "food", name: "Noci" },
        { userId: a.id, catalog: "food", name: "Creatina" },
      ])
      .returning({ id: s.catalogItems.id });
    noci = n!.id;
    creatina = c!.id;
    const choice = (id: string, name: string, more: Partial<FoodChoice>): FoodChoice => ({
      key: id,
      foodId: id,
      productId: null,
      name,
      brand: null,
      unit: "g",
      per100: { kcal: "650" },
      uses: 3,
      lastQty: null,
      ...more,
    });
    ctx = {
      clock,
      now,
      today: "2026-12-03",
      choices: [
        choice(noci, "Noci", { set: 15 }),
        choice(creatina, "Creatina", {
          intake: { dose: "3.4", doseName: null, chosen: true },
        }),
      ],
    };
  });
  afterAll(() => close());

  const voce = async (id: string) => {
    const [e] = await db
      .select()
      .from(s.entries)
      .where(and(eq(s.entries.id, id), eq(s.entries.userId, a.id)));
    const lines = await db
      .select()
      .from(s.entryLines)
      .where(eq(s.entryLines.entryId, id));
    const values = await db
      .select()
      .from(s.entryValues)
      .where(eq(s.entryValues.entryId, id));
    return { e: e!, lines, values };
  };

  it("a kind: the amount typed, then one tap repeats it; «Annulla» trashes it", async () => {
    const first = await logThing(
      db,
      a,
      { key: "kind:water", day: "2026-12-03", minute: null, amount: 330 },
      ctx,
    );
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const w = await voce(first.id);
    expect(w.e.kind).toBe("water");
    expect(w.e.status).toBe("done");
    expect(w.values.map((v) => [v.field, Number(v.num)])).toEqual([["ml", 330]]);
    const again = await logThing(
      db,
      a,
      { key: "kind:water", day: "2026-12-03", minute: 9 * 60 },
      ctx,
    );
    if (!again.ok) throw new Error(again.refused);
    expect((await voce(again.id)).values.map((v) => Number(v.num))).toEqual([330]);
    expect((await undo(db, a, again.undo)).ok).toBe(true);
    expect((await voce(again.id)).e.deletedAt).not.toBeNull();
  });

  it("a kind with no last value asks for it in its box; a sleep waits", async () => {
    expect(
      await logThing(
        db,
        a,
        { key: "kind:weigh_in", day: "2026-12-03", minute: null },
        ctx,
      ),
    ).toEqual({ ok: false, refused: "needs_value" });
    const p = await logThing(
      db,
      a,
      { key: "kind:weigh_in", day: "2026-12-03", minute: null, amount: 74.6 },
      ctx,
    );
    if (!p.ok) throw new Error(p.refused);
    expect((await voce(p.id)).values.map((v) => [v.field, Number(v.num)])).toEqual([
      ["weightKg", 74.6],
    ]);
    expect(
      await logThing(db, a, { key: "kind:sleep", day: "2026-12-03", minute: null }, ctx),
    ).toEqual({ ok: false, refused: "not_yet" });
  });

  it("an assunzione at its dose, a cibo alone a pasto of one riga at his «Di solito»", async () => {
    const c = await logThing(
      db,
      a,
      { key: "item:" + creatina, day: "2026-12-03", minute: null },
      ctx,
    );
    if (!c.ok) throw new Error(c.refused);
    const cv = await voce(c.id);
    expect(cv.e.kind).toBe("intake");
    expect(cv.lines.map((l) => [l.itemId, Number(l.quantity)])).toEqual([
      [creatina, 3.4],
    ]);
    const n = await logThing(
      db,
      a,
      { key: "item:" + noci, day: "2026-12-02", minute: 16 * 60 },
      ctx,
    );
    if (!n.ok) throw new Error(n.refused);
    const nv = await voce(n.id);
    expect(nv.e.kind).toBe("meal");
    expect(nv.e.day).toBe("2026-12-02");
    expect(nv.lines.map((l) => [l.name, Number(l.quantity), l.unit])).toEqual([
      ["Noci", 15, "g"],
    ]);
  });

  it("refuses a day to come, an unknown thing, a bad amount", async () => {
    const ask = { key: "kind:water", day: "2026-12-03", minute: null };
    expect(await logThing(db, a, { ...ask, day: "2026-12-04" }, ctx)).toEqual({
      ok: false,
      refused: "future",
    });
    expect(await logThing(db, a, { ...ask, key: "kind:nope" }, ctx)).toEqual({
      ok: false,
      refused: "unknown",
    });
    expect(await logThing(db, a, { ...ask, amount: -1 }, ctx)).toEqual({
      ok: false,
      refused: "invalid",
    });
  });
});
