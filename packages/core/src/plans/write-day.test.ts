import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import type { DayClock } from "../engines/time";
import { createRecipe } from "../food/recipes";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { act } from "../verbs";
import { call } from "../verbs/door";
import { setBlockWhat } from "./blocks";
import {
  plannedRows,
  readPlanDay,
  writeDayPlan,
  writePlannedSessionVerb,
} from "./write-day";

const clock: DayClock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const DAY = "2026-11-11"; // a Wednesday

describe("today's Piano written as previsti (PL-40, MOD-33; Q-17 (a))", () => {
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

  const blocco = async (name: string, values: Record<string, string>) => {
    const r = await act(db, a, "create", "block", null, {
      name,
      values: { area: "Oggi", recurrence: '{"type":"daily"}', ...values },
    });
    if (!r.ok) throw new Error(r.refused);
    return r.id;
  };
  const entries = async (o: Owner) =>
    db
      .select()
      .from(s.entries)
      .where(and(eq(s.entries.userId, o.id), eq(s.entries.day, DAY)));

  it("each blocco due becomes one previsto with its blocco: a pasto with its foods, a scheda, a type", async () => {
    const [oats] = await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog: "food", name: "Avena" })
      .returning({ id: s.catalogItems.id });
    const porridge = await createRecipe(db, a, "Porridge", [
      {
        itemId: oats!.id,
        productId: null,
        name: "Avena",
        quantity: "50",
        unit: "g",
        per100: {},
      },
    ]);
    const [push] = await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog: "routine", name: "Push" })
      .returning({ id: s.catalogItems.id });
    const [route] = await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog: "route", name: "Casa → palestra" })
      .returning({ id: s.catalogItems.id });
    const breakfast = await blocco("Colazione", { when: "time", at: "07:30" });
    await setBlockWhat(db, a, breakfast, { items: [{ id: porridge, quantity: 2 }] });
    const gym = await blocco("Palestra", { when: "time", at: "18:00" });
    await setBlockWhat(db, a, gym, { items: [{ id: push!.id, quantity: null }] });
    const study = await blocco("Studio", { when: "time", at: "21:00" });
    await setBlockWhat(db, a, study, {
      kind: "activity",
      defaults: { category: "study" },
    });
    const trip = await blocco("Tragitto", {});
    await setBlockWhat(db, a, trip, { items: [{ id: route!.id, quantity: null }] });

    expect(await writeDayPlan(db, a, DAY, clock)).toBe(3);
    const written = await entries(a);
    const by = (id: string) => written.find((e) => e.blockId === id)!;
    expect(by(breakfast)).toMatchObject({
      kind: "meal",
      status: "planned",
      itemId: porridge,
      source: "template",
    });
    // 07:30 in Rome on 11 Nov is 06:30 UTC.
    expect(by(breakfast).startAt?.toISOString()).toBe("2026-11-11T06:30:00.000Z");
    const lines = await db
      .select()
      .from(s.entryLines)
      .where(eq(s.entryLines.entryId, by(breakfast).id));
    expect(lines.map((l) => [l.name, Number(l.quantity)])).toEqual([["Avena", 50]]);
    const servings = await db
      .select()
      .from(s.entryValues)
      .where(eq(s.entryValues.entryId, by(breakfast).id));
    expect(servings.find((v) => v.field === "servings")?.num).toBe("2.0000");
    expect(by(gym)).toMatchObject({ kind: "session", itemId: push!.id });
    expect(by(study)).toMatchObject({ kind: "activity" });
    // A trip makes no entry by itself: it stays a row of the Piano.
    expect(written.some((e) => e.blockId === trip)).toBe(false);
    expect(await entries(b)).toEqual([]);
  });

  it("never twice: a second read writes nothing, a voce removed («Togli») is not written again", async () => {
    expect(await writeDayPlan(db, a, DAY, clock)).toBe(0);
    const [one] = (await entries(a)).filter((e) => e.kind === "activity");
    await db
      .update(s.entries)
      .set({ deletedAt: new Date() })
      .where(eq(s.entries.id, one!.id));
    expect(await writeDayPlan(db, a, DAY, clock)).toBe(0);
    const live = await db
      .select()
      .from(s.entries)
      .where(
        and(
          eq(s.entries.userId, a.id),
          eq(s.entries.day, DAY),
          isNull(s.entries.deletedAt),
        ),
      );
    expect(live).toHaveLength(2);
  });

  it("PL-03: a voce he logged himself covers its blocco: nothing is written for it", async () => {
    const day = "2026-11-12";
    await db.insert(s.entries).values({
      userId: a.id,
      kind: "session",
      day,
      status: "done",
      itemId: (
        await db
          .select({ id: s.catalogItems.id })
          .from(s.catalogItems)
          .where(eq(s.catalogItems.name, "Push"))
      )[0]!.id,
    });
    expect(await writeDayPlan(db, a, day, clock)).toBe(2);
    const kinds = (
      await db
        .select({ kind: s.entries.kind, blockId: s.entries.blockId })
        .from(s.entries)
        .where(and(eq(s.entries.userId, a.id), eq(s.entries.day, day)))
    ).map((e) => [e.kind, e.blockId !== null]);
    expect(kinds.sort()).toEqual([
      ["activity", true],
      ["meal", true],
      ["session", false],
    ]);
  });

  it("PL-40: two reads of today at once (two tabs) write each previsto once and neither fails", async () => {
    const day = "2026-11-13";
    const wrote = await Promise.all([
      writeDayPlan(db, a, day, clock),
      writeDayPlan(db, a, day, clock),
    ]);
    expect(wrote[0] + wrote[1]).toBe(3);
    const written = await db
      .select({ blockId: s.entries.blockId })
      .from(s.entries)
      .where(and(eq(s.entries.userId, a.id), eq(s.entries.day, day)));
    expect(written).toHaveLength(3);
    expect(new Set(written.map((e) => e.blockId)).size).toBe(3);
  });

  it("a blocco changed since the day was read is not written as it was (W-287 (4))", async () => {
    const c = ownerFromVerifiedSession(
      await createTestUser(db as never, "c@example.test"),
    );
    const made = await act(db, c, "create", "block", null, {
      name: "Studio",
      values: { area: "Oggi", recurrence: '{"type":"daily"}', when: "time", at: "21:00" },
    });
    if (!made.ok) throw new Error(made.refused);
    const what = { kind: "activity", defaults: { category: "study" } };
    await setBlockWhat(db, c, made.id, what);
    const { held, input } = await readPlanDay(db, c, DAY, clock);
    const [row] = await plannedRows(db, c, DAY, clock, held, input);
    const as = JSON.stringify(input.blocks[0]);
    await db
      .update(s.catalogValues)
      .set({ text: "22:00" })
      .where(and(eq(s.catalogValues.itemId, made.id), eq(s.catalogValues.field, "at")));
    await expect(call(db, c, writePlannedSessionVerb, { ...row!, as })).rejects.toThrow();
    expect(await entries(c)).toEqual([]);
    expect(await writeDayPlan(db, c, DAY, clock)).toBe(1);
    const [now] = await entries(c);
    expect(now!.startAt?.toISOString()).toBe("2026-11-11T21:00:00.000Z");
  });
});
