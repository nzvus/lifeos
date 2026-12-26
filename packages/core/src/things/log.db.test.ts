import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import type { FoodChoice } from "../food/choices";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { createRoute } from "../movement/routes";
import { createExercise } from "../training/write";
import { undo } from "../verbs";
import { setEstimateNum } from "../entries/estimate";
import { logEstimate, logThing, type LogContext } from "./log";

const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const now = new Date("2026-12-03T09:00:00Z"); // 10:00 in Rome

describe("one verb logs any thing (PAT-60, ACT-01, ACT-08, ACT-09; Q-264 (a))", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let ctx: LogContext;
  let walnuts: string;
  let creatine: string;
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
    walnuts = n!.id;
    creatine = c!.id;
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
        choice(walnuts, "Noci", { set: 15 }),
        choice(creatine, "Creatina", {
          intake: { dose: "3.4", doseName: null, chosen: true },
        }),
      ],
    };
  });
  afterAll(() => close());

  const entry = async (id: string) => {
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

  it("a kind: the amount typed, then one tap repeats it; «Annulla» takes it back (Q-544 (a))", async () => {
    const first = await logThing(
      db,
      a,
      { key: "kind:water", day: "2026-12-03", minute: null, amount: 330 },
      ctx,
    );
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const w = await entry(first.id);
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
    expect((await entry(again.id)).values.map((v) => Number(v.num))).toEqual([330]);
    expect((await undo(db, a, again.undo!)).ok).toBe(true);
    // Q-544 (a): «Annulla» reverts the rows written, so the entry is gone, not in the trash
    expect((await entry(again.id)).e).toBeUndefined();
  });

  it("a required number never logged asks first; a span never logged starts at the spot (Q-508 (a))", async () => {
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
    expect((await entry(p.id)).values.map((v) => [v.field, Number(v.num)])).toEqual([
      ["weightKg", 74.6],
    ]);
    const nap = await logThing(
      db,
      a,
      { key: "kind:nap", day: "2026-12-03", minute: null },
      ctx,
    );
    if (!nap.ok) throw new Error(nap.refused);
    const n = await entry(nap.id);
    expect(n.e.startAt?.toISOString()).toBe(now.toISOString());
    expect(n.e.endAt).toBeNull();
    // a required choice starts on its first state; a day gone with no minute has no start
    const act = await logThing(
      db,
      a,
      { key: "kind:activity", day: "2026-12-03", minute: 8 * 60 },
      ctx,
    );
    if (!act.ok) throw new Error(act.refused);
    expect((await entry(act.id)).values.map((v) => [v.field, v.text])).toEqual([
      ["category", "work"],
    ]);
    // a blocco's defaults over his last (PL-01, W-42: `logBlock`)
    const study = await logThing(
      db,
      a,
      {
        key: "kind:activity",
        day: "2026-12-03",
        minute: 9 * 60,
        given: { category: "study" },
      },
      ctx,
    );
    if (!study.ok) throw new Error(study.refused);
    expect((await entry(study.id)).values.map((v) => [v.field, v.text])).toEqual([
      ["category", "study"],
    ]);
    expect(
      await logThing(
        db,
        a,
        { key: "kind:reading", day: "2026-12-01", minute: null },
        ctx,
      ),
    ).toEqual({ ok: false, refused: "needs_value" });
    // Q-509 (a): a number never logged is left empty, typed on its tile
    const m = await logThing(
      db,
      a,
      { key: "kind:measurements", day: "2026-12-03", minute: null },
      ctx,
    );
    if (!m.ok) throw new Error(m.refused);
    expect((await entry(m.id)).values).toEqual([]);
  });

  it("a sonno again as his last: its clock times, ending on the day, never after now (Q-508 (a))", async () => {
    await db.insert(s.entries).values({
      userId: a.id,
      kind: "sleep",
      day: "2026-12-02",
      status: "done",
      startAt: new Date("2026-12-01T22:30:00Z"), // 23:30 in Rome
      endAt: new Date("2026-12-02T06:15:00Z"), // 07:15
      source: "typed",
    });
    const ask = { key: "kind:sleep", day: "2026-12-03", minute: null };
    const one = await logThing(db, a, ask, ctx);
    if (!one.ok) throw new Error(one.refused);
    const e = (await entry(one.id)).e;
    expect([e.startAt?.toISOString(), e.endAt?.toISOString()]).toEqual([
      "2026-12-02T22:30:00.000Z",
      "2026-12-03T06:15:00.000Z",
    ]);
    expect((await undo(db, a, one.undo!)).ok).toBe(true);
    // logged at 07:00, before the last one's wake: it ends now, the same 7 h 45
    const early = await logThing(db, a, ask, {
      ...ctx,
      now: new Date("2026-12-03T06:00:00Z"),
    });
    if (!early.ok) throw new Error(early.refused);
    const f = (await entry(early.id)).e;
    expect([f.startAt?.toISOString(), f.endAt?.toISOString()]).toEqual([
      "2026-12-02T22:15:00.000Z",
      "2026-12-03T06:00:00.000Z",
    ]);
    expect((await undo(db, a, early.undo!)).ok).toBe(true);
  });

  /** The values one tap stores after `had`, as `[field, value]`; the rows are taken back. */
  const tapped = async (
    kind: string,
    had: (typeof s.entries.$inferInsert & {
      with?: { field: string; num?: string; text?: string; bool?: boolean }[];
    })[],
    at: Partial<LogContext> = {},
  ) => {
    const ids: string[] = [];
    for (const { with: v, ...row } of had) {
      const [e] = await db.insert(s.entries).values(row).returning();
      ids.push(e!.id);
      if (v?.length)
        await db
          .insert(s.entryValues)
          .values(v.map((x) => ({ ...x, userId: a.id, entryId: e!.id })));
    }
    const c = { ...ctx, ...at };
    const r = await logThing(
      db,
      a,
      { key: "kind:" + kind, day: c.today, minute: null },
      c,
    );
    if (!r.ok) throw new Error(r.refused);
    const { e, values } = await entry(r.id);
    await undo(db, a, r.undo);
    for (const id of ids) await db.delete(s.entries).where(eq(s.entries.id, id));
    return {
      values: values.map((v) => [v.field, v.num === null ? (v.text ?? v.bool) : +v.num]),
      span: [e.startAt?.toISOString(), e.endAt?.toISOString()],
    };
  };
  const row = (kind: string, day: string, startAt: string | null, endAt?: string) => ({
    userId: a.id,
    kind,
    day,
    status: "done" as const,
    startAt: startAt ? new Date(startAt) : null,
    endAt: endAt ? new Date(endAt) : null,
    source: "typed" as const,
  });

  it("«Peso» again is the kg alone, from the last weighing with an hour (MOD-12, Q-178 (a))", async () => {
    const got = await tapped(
      "weigh_in",
      [
        {
          ...row("weigh_in", "2026-12-04", "2026-12-04T07:00:00Z"),
          with: [
            { field: "weightKg", num: "76" },
            { field: "waistCm", num: "90" },
            { field: "bodyFatPct", num: "20" },
            { field: "fasted", bool: true },
          ],
        },
        {
          ...row("weigh_in", "2026-11-15", null),
          with: [{ field: "weightKg", num: "80" }],
        },
      ],
      { now: new Date("2026-12-04T09:00:00Z"), today: "2026-12-04" },
    );
    expect(got.values).toEqual([["weightKg", 76]]);
  });

  it("no answer, score or measure of another moment is stored as said now (MOD-12)", async () => {
    const said = [
      { field: "mood", num: "4" },
      { field: "moment", text: "evening" },
    ];
    const last = "2026-12-02T20:00:00Z";
    expect(
      (await tapped("checkin", [{ ...row("checkin", "2026-12-02", last), with: said }]))
        .values,
    ).toEqual([]);
    expect(
      (
        await tapped("measurements", [
          {
            ...row("measurements", "2026-12-02", last),
            with: [{ field: "bodyFatPct", num: "20" }],
          },
        ])
      ).values,
    ).toEqual([]);
    // a night: its clock times, not its quality nor what a device wrote on it
    const night = await tapped("sleep", [
      {
        ...row("sleep", "2026-12-03", "2026-12-02T22:30:00Z", "2026-12-03T06:15:00Z"),
        source: "device",
        with: [
          { field: "quality", num: "4" },
          { field: "bandRead", text: "{}" },
        ],
      },
    ]);
    expect(night.values).toEqual([]);
    expect(night.span).toEqual(["2026-12-02T22:30:00.000Z", "2026-12-03T06:15:00.000Z"]);
  });

  it("a nap the band wrote is not the last night (BD-44, Q-508 (a))", async () => {
    const got = await tapped("sleep", [
      row("sleep", "2026-12-02", "2026-12-01T22:30:00Z", "2026-12-02T06:15:00Z"),
      {
        ...row("sleep", "2026-12-02", "2026-12-02T14:00:00Z", "2026-12-02T14:40:00Z"),
        source: "device",
      },
    ]);
    expect(got.span).toEqual(["2026-12-02T22:30:00.000Z", "2026-12-03T06:15:00.000Z"]);
  });

  it("a night keeps its clock times over a clock change (Q-508 (a))", async () => {
    // Rome goes from +1 to +2 in the night of 28 Mar 2027, and back in that of 31 Oct
    const spring = await tapped(
      "sleep",
      [row("sleep", "2027-03-28", "2027-03-27T22:30:00Z", "2027-03-28T05:30:00Z")],
      { now: new Date("2027-03-29T08:00:00Z"), today: "2027-03-29" },
    );
    expect(spring.span).toEqual(["2027-03-28T21:30:00.000Z", "2027-03-29T05:30:00.000Z"]);
    const autumn = await tapped(
      "sleep",
      [row("sleep", "2027-10-31", "2027-10-30T21:30:00Z", "2027-10-31T06:30:00Z")],
      { now: new Date("2027-11-01T09:00:00Z"), today: "2027-11-01" },
    );
    expect(autumn.span).toEqual(["2027-10-31T22:30:00.000Z", "2027-11-01T06:30:00.000Z"]);
  });

  it("an assunzione at its dose, a cibo alone a pasto of one riga at his «Di solito»", async () => {
    const c = await logThing(
      db,
      a,
      { key: "item:" + creatine, day: "2026-12-03", minute: null },
      ctx,
    );
    if (!c.ok) throw new Error(c.refused);
    const cv = await entry(c.id);
    expect(cv.e.kind).toBe("intake");
    expect(cv.lines.map((l) => [l.itemId, Number(l.quantity)])).toEqual([
      [creatine, 3.4],
    ]);
    const n = await logThing(
      db,
      a,
      { key: "item:" + walnuts, day: "2026-12-02", minute: 16 * 60 },
      ctx,
    );
    if (!n.ok) throw new Error(n.refused);
    const nv = await entry(n.id);
    expect(nv.e.kind).toBe("meal");
    expect(nv.e.day).toBe("2026-12-02");
    expect(nv.lines.map((l) => [l.name, Number(l.quantity), l.unit])).toEqual([
      ["Noci", 15, "g"],
    ]);
  });

  it("a cibo he never used is logged at the type's default, not refused (MOD-51; his inbox, 11 Dec)", async () => {
    const [p] = await db
      .insert(s.catalogItems)
      .values({ userId: a.id, catalog: "food", name: "Popcorn" })
      .returning({ id: s.catalogItems.id });
    const popcorn: FoodChoice = {
      key: p!.id,
      foodId: p!.id,
      productId: null,
      name: "Popcorn",
      brand: null,
      unit: "g",
      per100: { kcal: "375" },
      uses: 0,
      lastQty: null,
    };
    const r = await logThing(
      db,
      a,
      { key: "item:" + p!.id, day: "2026-12-03", minute: null },
      { ...ctx, choices: [...ctx.choices, popcorn] },
    );
    if (!r.ok) throw new Error(r.refused);
    expect((await entry(r.id)).lines.map((l) => [l.name, Number(l.quantity)])).toEqual([
      ["Popcorn", 100],
    ]);
  });

  it("a pasto salvato: its righe as saved, × the porzioni typed; a stima its totals", async () => {
    const recipes = [
      {
        key: "recipe:r1",
        recipeId: walnuts,
        name: "Spuntino",
        parts: [
          { key: walnuts, quantity: "20" },
          { key: creatine, quantity: "3" },
        ],
        uses: 4,
      },
      {
        key: "recipe:r2",
        recipeId: creatine,
        name: "Pizza",
        parts: [],
        uses: 1,
        estimate: { kcal: "800", protein: "30" },
      },
    ];
    const r = await logThing(
      db,
      a,
      { key: "item:" + walnuts, day: "2026-12-03", minute: 11 * 60, amount: 2 },
      { ...ctx, recipes },
    );
    if (!r.ok) throw new Error(r.refused);
    const rv = await entry(r.id);
    expect(rv.e.kind).toBe("meal");
    expect(rv.e.itemId).toBe(walnuts);
    expect(rv.lines.map((l) => [l.name, Number(l.quantity)])).toEqual([
      ["Noci", 20],
      ["Creatina", 3],
    ]);
    expect(rv.values.map((v) => [v.field, Number(v.num)])).toEqual([["servings", 2]]);
    const p = await logThing(
      db,
      a,
      { key: "item:" + creatine, day: "2026-12-03", minute: null },
      { ...ctx, recipes },
    );
    if (!p.ok) throw new Error(p.refused);
    const pv = await entry(p.id);
    expect(Number(pv.e.confidence)).toBe(0.6);
    expect(pv.lines.map((l) => [l.name, Number(l.quantity)])).toEqual([["Pizza", 100]]);
    const kcal = await db
      .select({ num: s.entryLineValues.num })
      .from(s.entryLineValues)
      .where(
        and(
          eq(s.entryLineValues.lineId, pv.lines[0]!.id),
          eq(s.entryLineValues.field, "kcal"),
        ),
      );
    expect(kcal.map((k) => Number(k.num))).toEqual([800]);
  });

  it("a percorso: its tragitto from the spot's minute; a run's is a corsa", async () => {
    const walk = await createRoute(db, a, {
      name: "Casa → palestra",
      mode: "walk",
      distanceKm: 1.4,
      durationMin: 18,
      walkingM: 1400,
      mapsUrl: null,
    });
    const run = await createRoute(db, a, {
      name: "Giro del parco",
      mode: "run",
      distanceKm: 5,
      durationMin: null,
      walkingM: null,
      mapsUrl: null,
    });
    expect(
      await createExercise(db, a, "Corsa", {
        pattern: null,
        equipment: null,
        sides: "both",
      }),
    ).not.toBe("taken");
    const t = await logThing(
      db,
      a,
      { key: "item:" + walk, day: "2026-12-03", minute: 8 * 60 },
      ctx,
    );
    if (!t.ok) throw new Error(t.refused);
    const tv = await entry(t.id);
    expect([tv.e.kind, tv.e.itemId]).toEqual(["trip", walk]);
    expect(tv.e.startAt?.toISOString()).toBe("2026-12-03T07:00:00.000Z");
    expect(tv.e.endAt?.toISOString()).toBe("2026-12-03T07:18:00.000Z");
    const c = await logThing(
      db,
      a,
      { key: "item:" + run, day: "2026-12-03", minute: null },
      ctx,
    );
    if (!c.ok) throw new Error(c.refused);
    expect(c.kind).toBe("session");
    expect((await entry(c.id)).e.endAt?.toISOString()).toBe(now.toISOString());
    expect((await undo(db, a, c.undo!)).ok).toBe(true);
  });

  it("passi: a reading; at the same minute it replaces the count, «Annulla» has what it held", async () => {
    const ask = { key: "kind:steps", day: "2026-12-03", minute: 9 * 60 };
    // no number typed: a reading with its count empty, typed on its tile (Q-509 (a))
    const blank = await logThing(db, a, { ...ask, minute: 7 * 60 }, ctx);
    if (!blank.ok) throw new Error(blank.refused);
    expect((await entry(blank.id)).values).toEqual([]);
    expect((await undo(db, a, blank.undo!)).ok).toBe(true);
    const one = await logThing(db, a, { ...ask, amount: 4200 }, ctx);
    if (!one.ok) throw new Error(one.refused);
    expect(one.undo.map((c) => c.table)).toContain("entries");
    const two = await logThing(db, a, { ...ask, amount: 5100 }, ctx);
    expect(two).toMatchObject({ ok: true, id: one.id, kind: "steps", was: 4200 });
    expect((await entry(one.id)).values.map((v) => [v.field, Number(v.num)])).toEqual([
      ["steps", 5100],
    ]);
    const later = await logThing(db, a, { ...ask, minute: 12 * 60, amount: 8000 }, ctx);
    if (!later.ok) throw new Error(later.refused);
    expect(later.id).not.toBe(one.id);
  });

  it("a spot later today is previsto, now or before fatto (MOD-15, PAT-60)", async () => {
    const later = await logThing(
      db,
      a,
      { key: "item:" + creatine, day: "2026-12-03", minute: 20 * 60 },
      ctx,
    );
    if (!later.ok) throw new Error(later.refused);
    expect((await entry(later.id)).e.status).toBe("planned");
    const before = await logThing(
      db,
      a,
      { key: "item:" + creatine, day: "2026-12-03", minute: 8 * 60 },
      ctx,
    );
    if (!before.ok) throw new Error(before.refused);
    expect((await entry(before.id)).e.status).toBe("done");
  });

  it("a route put later today is planned, its run too, as every other kind (MOD-15, PAT-60)", async () => {
    const made = async (name: string, mode: "walk" | "run") =>
      createRoute(db, a, {
        name,
        mode,
        distanceKm: 3,
        durationMin: 20,
        walkingM: null,
        mapsUrl: null,
      });
    await createExercise(db, a, "Corsa", {
      pattern: null,
      equipment: null,
      sides: "both",
    });
    for (const key of [
      "item:" + (await made("Al parco", "walk")),
      "item:" + (await made("Giro serale", "run")),
      "kind:water",
    ]) {
      const at = async (minute: number | null, day = "2026-12-03") => {
        const x = await logThing(db, a, { key, day, minute, amount: 250 }, ctx);
        if (!x.ok) throw new Error(x.refused);
        const { status } = (await entry(x.id)).e;
        expect((await undo(db, a, x.undo!)).ok).toBe(true);
        return status;
      };
      // 18:00, then 10:21: past the slack of 20 minutes
      expect([key, await at(18 * 60), await at(10 * 60 + 21)]).toEqual([
        key,
        "planned",
        "planned",
      ]);
      // now, within the slack, gone by, a day gone: done
      for (const [minute, day] of [
        [null, "2026-12-03"],
        [10 * 60 + 20, "2026-12-03"],
        [8 * 60, "2026-12-03"],
        [18 * 60, "2026-12-02"],
      ] as const)
        expect([key, minute, await at(minute, day)]).toEqual([key, minute, "done"]);
    }
  });

  it("a day to come: every thing is saved previsto, a count read now refused (Q-438 (a), Q-440 (a), MOD-15)", async () => {
    const day = "2026-12-04";
    // a kind with a value, no spot: planned with no time
    const w = await logThing(
      db,
      a,
      { key: "kind:water", day, minute: null, amount: 500 },
      ctx,
    );
    if (!w.ok) throw new Error(w.refused);
    expect((await entry(w.id)).e).toMatchObject({
      day,
      status: "planned",
      startAt: null,
    });
    // a food at a spot: planned at its minute (08:00 in Rome)
    const c = await logThing(db, a, { key: "item:" + walnuts, day, minute: 8 * 60 }, ctx);
    if (!c.ok) throw new Error(c.refused);
    const meal = await entry(c.id);
    expect(meal.e.status).toBe("planned");
    expect(meal.e.startAt?.toISOString()).toBe("2026-12-04T07:00:00.000Z");
    expect(meal.lines).toHaveLength(1);
    // an estimate too
    const st = await logEstimate(
      db,
      a,
      { name: "Pizza fuori", day, minute: 20 * 60 },
      ctx,
    );
    if (!st.ok) throw new Error(st.refused);
    expect((await entry(st.id)).e.status).toBe("planned");
    // a count read now (steps) is not for a day to come
    expect(
      await logThing(db, a, { key: "kind:steps", day, minute: null, amount: 4000 }, ctx),
    ).toEqual({ ok: false, refused: "future" });
    // a route: its trip planned
    const walk = await createRoute(db, a, {
      name: "Casa → ufficio",
      mode: "walk",
      distanceKm: 2,
      durationMin: 25,
      walkingM: 2000,
      mapsUrl: null,
    });
    const t = await logThing(db, a, { key: "item:" + walk, day, minute: 9 * 60 }, ctx);
    if (!t.ok) throw new Error(t.refused);
    expect((await entry(t.id)).e).toMatchObject({ day, kind: "trip", status: "planned" });
    // an exercise: its session planned at the spot, the gym not started; today it is not
    // the verb's (the gym's start)
    const made = await createExercise(db, a, "Squat domani", {
      pattern: null,
      equipment: null,
      sides: "both",
    });
    if (made === "taken") throw new Error("taken");
    const squat = made.id;
    const g = await logThing(db, a, { key: "item:" + squat, day, minute: 18 * 60 }, ctx);
    if (!g.ok) throw new Error(g.refused);
    expect(g.kind).toBe("session");
    const sess = await entry(g.id);
    expect(sess.e).toMatchObject({ day, kind: "session", status: "planned" });
    expect(sess.e.startAt?.toISOString()).toBe("2026-12-04T17:00:00.000Z");
    const kids = await db.select().from(s.entries).where(eq(s.entries.parentId, g.id));
    expect(kids.map((k) => [k.itemId, k.status, k.day])).toEqual([
      [squat, "planned", day],
    ]);
    expect(
      await logThing(
        db,
        a,
        { key: "item:" + squat, day: "2026-12-03", minute: null },
        ctx,
      ),
    ).toEqual({ ok: false, refused: "not_yet" });
    // «Annulla» takes each back
    for (const x of [w, c, st, t, g]) expect((await undo(db, a, x.undo!)).ok).toBe(true);
  });

  it("refuses an unknown thing, a bad amount", async () => {
    const ask = { key: "kind:water", day: "2026-12-03", minute: null };
    expect(await logThing(db, a, { ...ask, key: "kind:nope" }, ctx)).toEqual({
      ok: false,
      refused: "unknown",
    });
    expect(await logThing(db, a, { ...ask, amount: -1 }, ctx)).toEqual({
      ok: false,
      refused: "invalid",
    });
  });

  it("«+» with a name logs a pasto «stima»: one riga, no cibo, nothing known yet (FD-92, Q-277 (a))", async () => {
    const r = await logEstimate(
      db,
      a,
      { name: " 30 Tarallini ", day: "2026-12-03", minute: null },
      ctx,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const [e] = await db.select().from(s.entries).where(eq(s.entries.id, r.id));
    expect(e).toMatchObject({ kind: "meal", status: "done", confidence: "0.60" });
    const lines = await db
      .select()
      .from(s.entryLines)
      .where(eq(s.entryLines.entryId, r.id));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      name: "30 Tarallini",
      itemId: null,
      quantity: "100.00",
    });
    const vals = await db
      .select()
      .from(s.entryLineValues)
      .where(eq(s.entryLineValues.lineId, lines[0]!.id));
    expect(vals).toEqual([]); // unknown, never 0 (FOOD-41)
    expect(
      (await logEstimate(db, a, { name: "  ", day: "2026-12-03", minute: null }, ctx)).ok,
    ).toBe(false);
  });

  it("a stima's numbers are typed on its one riga, «Annulla» gets what it held; not his: refused", async () => {
    const r = await logEstimate(
      db,
      a,
      { name: "Lasagna", day: "2026-12-03", minute: 780 },
      ctx,
    );
    if (!r.ok) throw new Error("not logged");
    expect(await setEstimateNum(db, a, r.id, "kcal", 450)).toBeNull();
    expect(await setEstimateNum(db, a, r.id, "kcal", 500)).toBe(450);
    expect(await setEstimateNum(db, a, r.id, "protein", 9)).toBeNull();
    expect(await setEstimateNum(db, a, r.id, "kcal", null)).toBe(500);
    expect(await setEstimateNum(db, a, r.id, "kcal", -1)).toBeUndefined();
    expect(await setEstimateNum(db, a, r.id, "caffeine", 1)).toBeUndefined();
    const b = ownerFromVerifiedSession(
      await createTestUser(db as never, "b@example.test"),
    );
    expect(await setEstimateNum(db, b, r.id, "kcal", 300)).toBeUndefined();
    // a meal of foods is not an estimate: its lines are never rewritten here
    const noc = await logThing(
      db,
      a,
      { key: "item:" + walnuts, day: "2026-12-03", minute: null },
      ctx,
    );
    if (!noc.ok) throw new Error("not logged");
    expect(await setEstimateNum(db, a, noc.id, "kcal", 300)).toBeUndefined();
  });
});
