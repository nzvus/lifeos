/**
 * core/read/seed.ts — random voci of one person for the read tests of slice 3 (change
 * 2026-12-19-read-door; floors.md 5): every kind the moved reads read, in each state, some in
 * the trash, written as the app writes them. Only tests import it, as `verbs/property.ts`.
 */
import { sql } from "drizzle-orm";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { addDays, type IsoDate } from "../engines/time";
import type { Owner } from "../identity/owner";
import type { Seeded } from "../verbs/property";

export const FIRST = "2026-11-01";
export const SPAN = 40;

const STATUSES = ["done", "done", "done", "planned", "skipped"] as const;

/** `count` random voci of `who` over the span; every id made, to tell whose a row is. */
export async function seedEntries(
  db: Db,
  who: Owner,
  r: Seeded,
  count: number,
): Promise<Set<string>> {
  const ids = new Set<string>();
  const keep = (id: string) => (ids.add(id), id);
  const number = (max: number) => `${r.int(0, max)}.${r.int(0, 9999)}`;
  const thing = async (name: string, values: Record<string, string>) => {
    const [row] = await db
      .insert(s.catalogItems)
      .values({ userId: who.id, catalog: "food", name })
      .returning({ id: s.catalogItems.id });
    for (const [field, num] of Object.entries(values))
      await db
        .insert(s.catalogValues)
        .values({ userId: who.id, itemId: row!.id, field, num });
    return { id: keep(row!.id), name };
  };
  const foods = [
    await thing("Riso", { kcal: "350" }),
    await thing("Creatina monoidrato", { creatine: "100" }),
    await thing("Whey", { creatine: "0.5", kcal: "400" }),
    null,
  ];
  const at = (day: IsoDate) => {
    const d = new Date(`${day}T00:00:00Z`);
    d.setUTCMinutes(r.int(0, 1439));
    return d;
  };
  const entry = async (
    kind: string,
    day: IsoDate,
    more: Record<string, unknown> = {},
  ) => {
    const start = r.next() < 0.85 ? at(day) : null;
    const [row] = await db
      .insert(s.entries)
      .values({
        userId: who.id,
        kind,
        day,
        status: r.pick(STATUSES),
        startAt: start,
        confidence: r.pick(["1", "1", "0.5"]),
        deletedAt: r.next() < 0.06 ? new Date() : null,
        ...more,
      })
      .returning({ id: s.entries.id });
    return keep(row!.id);
  };
  const value = (entryId: string, field: string, v: { num?: string; text?: string }) =>
    db.insert(s.entryValues).values({ userId: who.id, entryId, field, ...v });
  const eaten = (role: boolean) => async (kind: string, day: IsoDate) => {
    const saved = r.next() < 0.15 ? foods[0]!.id : null;
    const e = await entry(kind, day, { itemId: saved });
    if (r.next() < 0.3) await value(e, "servings", { num: r.pick(["0.5", "2", "1.25"]) });
    if (role && r.next() < 0.6)
      await value(e, "role", { text: r.pick(["breakfast", "lunch", "dinner", "snack"]) });
    for (let position = 0; position < r.int(0, 3); position++) {
      const food = r.pick(foods);
      const [line] = await db
        .insert(s.entryLines)
        .values({
          userId: who.id,
          entryId: e,
          position,
          itemId: food?.id ?? null,
          name: food?.name ?? r.pick(["riga", "creatina sfusa", "CREATINA"]),
          quantity: `${r.int(1, 400)}.${r.int(0, 99)}`,
          unit: r.pick(["g", "g", "ml", "pz"]),
        })
        .returning({ id: s.entryLines.id });
      keep(line!.id);
      for (const field of r.next() < 0.7 ? ["kcal", "protein"] : r.pick([["kcal"], []]))
        await db
          .insert(s.entryLineValues)
          .values({ userId: who.id, lineId: line!.id, field, num: number(900) });
    }
  };
  const span = async (kind: string, day: IsoDate) => {
    const start = at(day);
    const end = new Date(start.getTime() + r.int(20, 600) * 60_000);
    await entry(kind, day, { startAt: start, endAt: r.next() < 0.85 ? end : null });
  };
  /** A maker a type, each as the app writes that type. */
  const MAKERS: Record<string, (kind: string, day: IsoDate) => Promise<unknown>> = {
    meal: eaten(true),
    intake: eaten(false),
    water: async (kind, day) =>
      value(await entry(kind, day), "ml", { num: r.pick(["250", "500", "330"]) }),
    weigh_in: async (kind, day) => {
      const e = await entry(kind, day);
      await value(e, "weightKg", { num: number(99) });
      if (r.next() < 0.5) await value(e, "waistCm", { num: number(99) });
    },
    // a running total: several readings a day, some with no hour (the closing one)
    steps: async (kind, day) =>
      value(await entry(kind, day), "steps", { num: String(r.int(0, 20000)) }),
    sleep: span,
    nap: span,
  };
  const kinds = [
    "meal",
    "meal",
    "intake",
    "water",
    "weigh_in",
    "steps",
    "steps",
    "sleep",
    "nap",
  ];
  for (let i = 0; i < count; i++) {
    const kind = r.pick(kinds);
    await MAKERS[kind]!(kind, addDays(FIRST, r.int(0, SPAN - 1)));
  }
  return ids;
}

/**
 * `count` random sessions of `who` and the kinds E4 reads beside them (slice 3c): sessions of a
 * routine or none, each its exercises (some with no `position`) and their sets (sides,
 * warm-ups, undone, rir, time, metres, incline; some clocks to the microsecond); weigh-ins
 * with what was said about them; steps with their level; trips; meals with every macro.
 * A trashed session's exercises are trashed with it (`entries/trash.ts`), an exercise is
 * written on its session's day. Every id made, to tell whose a row is.
 */
export async function seedTraining(
  db: Db,
  who: Owner,
  r: Seeded,
  count: number,
): Promise<{ ids: Set<string>; exercises: string[]; routines: string[] }> {
  const ids = new Set<string>();
  const keep = (id: string) => (ids.add(id), id);
  const number = (max: number) => `${r.int(0, max)}.${r.int(0, 9)}`;
  const item = async (catalog: string, name: string, words: Record<string, string>) => {
    const [row] = await db
      .insert(s.catalogItems)
      .values({ userId: who.id, catalog, name })
      .returning({ id: s.catalogItems.id });
    for (const [field, text] of Object.entries(words))
      await db
        .insert(s.catalogValues)
        .values({ userId: who.id, itemId: row!.id, field, text });
    return keep(row!.id);
  };
  const exercises = [
    await item("exercise", "Panca", {
      pattern: "horizontal_push",
      muscleGroups: "chest, triceps",
    }),
    await item("exercise", "Squat", { pattern: "squat", muscleGroups: "quads,glutes" }),
    await item("exercise", "Corsa", { pattern: "run", kind: "cardio" }),
    await item("exercise", "Tapis roulant", { pattern: "treadmill" }),
    await item("exercise", "Trazioni", {
      muscleGroups: "back, biceps",
      kind: "strength",
    }),
  ];
  const routines = [await item("routine", "A", {}), await item("routine", "B", {})];
  const at = (day: IsoDate) => {
    const d = new Date(`${day}T00:00:00Z`);
    d.setUTCMinutes(r.int(0, 1439));
    return d;
  };
  const entry = async (
    kind: string,
    day: IsoDate,
    more: Record<string, unknown> = {},
  ) => {
    const [row] = await db
      .insert(s.entries)
      .values({ userId: who.id, kind, day, status: r.pick(STATUSES), ...more })
      .returning({ id: s.entries.id });
    return keep(row!.id);
  };
  const value = (
    entryId: string,
    field: string,
    v: { num?: string; text?: string; bool?: boolean },
  ) => db.insert(s.entryValues).values({ userId: who.id, entryId, field, ...v });
  /** A clock to the millisecond, or to the microsecond as the database's own `now()`. */
  const clock = (t: Date) =>
    r.next() < 0.3
      ? sql`${t.toISOString()}::timestamptz + interval '${sql.raw(String(r.int(1, 999)))} microseconds'`
      : t;
  const session = async (day: IsoDate) => {
    const start = r.next() < 0.8 ? at(day) : null;
    const end =
      start && r.next() < 0.8
        ? new Date(start.getTime() + r.int(20, 120) * 60_000)
        : null;
    const trashed = r.next() < 0.1 ? new Date() : null;
    const id = await entry("session", day, {
      itemId: r.next() < 0.7 ? r.pick(routines) : null,
      startAt: start,
      endAt: end,
      confidence: r.pick(["1", "1", "0.5"]),
      deletedAt: trashed,
    });
    if (r.next() < 0.5) await value(id, "durationMin", { num: String(r.int(10, 120)) });
    for (let i = 0; i < r.int(0, 5); i++) {
      const child = await entry("session_exercise", day, {
        parentId: id,
        itemId: r.next() < 0.9 ? r.pick(exercises) : null,
        // with its session, or alone
        deletedAt: trashed ?? (r.next() < 0.05 ? new Date() : null),
      });
      if (r.next() < 0.7) await value(child, "position", { num: String(r.int(0, 6)) });
      let position = 0;
      for (let j = 0; j < r.int(0, 5); j++) {
        const sided = r.next() < 0.2;
        const warmup = r.next() < 0.2;
        const t0 = start ? new Date(start.getTime() + r.int(0, 3600) * 1000) : null;
        for (const side of sided ? (["left", "right"] as const) : [null]) {
          const timed = t0 && r.next() < 0.7;
          await db.insert(s.trainingSets).values({
            userId: who.id,
            entryId: child,
            position: position++,
            side,
            warmup,
            done: r.next() < 0.8,
            reps: r.next() < 0.9 ? r.int(0, 15) : null,
            loadKg: r.next() < 0.8 ? number(150) : null,
            rir: r.next() < 0.5 ? r.int(0, 5) : null,
            durationS: r.next() < 0.3 ? r.int(10, 900) : null,
            distanceM: r.next() < 0.2 ? number(5000) : null,
            inclinePct: r.next() < 0.15 ? number(12) : null,
            startedAt: timed ? clock(t0) : null,
            endedAt: timed ? clock(new Date(t0.getTime() + r.int(20, 90) * 1000)) : null,
          });
        }
      }
    }
  };
  const MAKERS: Record<string, (day: IsoDate) => Promise<unknown>> = {
    session,
    weigh_in: async (day) => {
      const e = await entry("weigh_in", day, {
        startAt: r.next() < 0.7 ? at(day) : null,
      });
      await value(e, "weightKg", { num: number(99) });
      for (const field of ["fasted", "afterToilet", "afterTraining"])
        if (r.next() < 0.5) await value(e, field, { bool: r.next() < 0.5 });
    },
    steps: async (day) => {
      const e = await entry("steps", day, { startAt: r.next() < 0.6 ? at(day) : null });
      if (r.next() < 0.8) await value(e, "steps", { num: String(r.int(0, 20000)) });
      if (r.next() < 0.3) await value(e, "level", { text: r.pick(["low", "high"]) });
      if (r.next() < 0.3) await value(e, "onFeetH", { num: number(9) });
    },
    trip: async (day) => {
      const start = at(day);
      const e = await entry("trip", day, {
        startAt: start,
        endAt: r.next() < 0.8 ? new Date(start.getTime() + r.int(5, 90) * 60_000) : null,
      });
      if (r.next() < 0.8)
        await value(e, "mode", { text: r.pick(["walk", "bus", "mixed"]) });
      if (r.next() < 0.6) await value(e, "walkingM", { num: String(r.int(0, 4000)) });
    },
    meal: async (day) => {
      const e = await entry(r.pick(["meal", "intake"]), day, {
        startAt: r.next() < 0.8 ? at(day) : null,
        confidence: r.pick(["1", "0.6"]),
      });
      if (r.next() < 0.3)
        await value(e, "servings", { num: r.pick(["0.5", "2", "1.25"]) });
      for (let position = 0; position < r.int(0, 4); position++) {
        const [line] = await db
          .insert(s.entryLines)
          .values({
            userId: who.id,
            entryId: e,
            position,
            name: "riga",
            quantity: `${r.int(1, 400)}.${r.int(0, 99)}`,
            unit: "g",
          })
          .returning({ id: s.entryLines.id });
        keep(line!.id);
        for (const field of ["kcal", "protein", "carbs", "fat"])
          if (r.next() < 0.8)
            await db
              .insert(s.entryLineValues)
              .values({ userId: who.id, lineId: line!.id, field, num: number(900) });
      }
    },
  };
  const kinds = [
    "session",
    "session",
    "session",
    "weigh_in",
    "steps",
    "trip",
    "meal",
    "meal",
  ];
  for (let i = 0; i < count; i++)
    await MAKERS[r.pick(kinds)]!(addDays(FIRST, r.int(0, SPAN - 1)));
  return { ids, exercises, routines };
}

/**
 * Over `who`'s voci already seeded, what else `readDays` reads (slice 3d): links (a done
 * fulfilling a planned, at times two; related), money with its category, a value naming a
 * thing, a voce's note, source and block, a line's product and format, a set's speed, load text
 * and how its load was typed. Every id made, to tell whose a row is.
 */
export async function seedWhole(db: Db, who: Owner, r: Seeded): Promise<Set<string>> {
  const ids = new Set<string>();
  const things: string[] = [];
  for (const [catalog, name] of [
    ["money", "Spesa"],
    ["money", "Bar"],
    ["food", "Pasta 500 g"],
    ["block", "Mattina"],
  ] as const) {
    const [row] = await db
      .insert(s.catalogItems)
      .values({ userId: who.id, catalog, name })
      .returning({ id: s.catalogItems.id });
    things.push(row!.id);
    ids.add(row!.id);
  }
  const mine = await db
    .select({ id: s.entries.id, day: s.entries.day, status: s.entries.status })
    .from(s.entries)
    .where(sql`${s.entries.userId} = ${who.id}`)
    .orderBy(s.entries.id);
  const planned = mine.filter((e) => e.status === "planned");
  const blocked = new Set<string>();
  for (const e of mine) {
    if (e.status === "done" && planned.length && r.next() < 0.15)
      for (const to of new Set([r.pick(planned).id, r.pick(planned).id]))
        await db
          .insert(s.entryLinks)
          .values({ userId: who.id, fromId: e.id, toId: to, relation: "fulfils" });
    if (r.next() < 0.05 && mine.length > 1)
      await db
        .insert(s.entryLinks)
        .values({
          userId: who.id,
          fromId: e.id,
          toId: r.pick(mine).id,
          relation: "related",
        })
        .onConflictDoNothing();
    if (r.next() < 0.1)
      await db.insert(s.moneyMovements).values({
        userId: who.id,
        entryId: e.id,
        amountCents: r.int(10, 9000),
        categoryId: r.next() < 0.7 ? r.pick(things.slice(0, 2)) : null,
        shop: r.pick(["", "Lidl", "Coop"]),
        method: r.pick([null, "card", "cash"]),
      });
    if (r.next() < 0.08)
      await db
        .insert(s.entryValues)
        .values({ userId: who.id, entryId: e.id, field: "place", refItemId: things[2]! })
        .onConflictDoNothing();
    const block = !blocked.has(e.day) && r.next() < 0.1;
    if (block) blocked.add(e.day);
    if (block || r.next() < 0.2)
      await db
        .update(s.entries)
        .set({
          note: r.pick(["", "dopo il lavoro", "«ok» \u00e8 fatto"]),
          source: r.pick(["typed", "quick", "timer", "import"]),
          ...(block ? { blockId: things[3]! } : {}),
        })
        .where(sql`${s.entries.id} = ${e.id}`);
  }
  await db.execute(sql`update entry_lines set product_id = ${things[2]!},
    format_id = case when ascii(md5(id::text || 'f')) % 2 = 0 then ${things[2]!}::uuid end
    where user_id = ${who.id} and ascii(md5(id::text)) % 4 = 0`);
  await db.execute(sql`update training_sets set speed_kmh = 8.5, load_text = '2×14',
    load_approx = true, load_entry = 'per_dumbbell'
    where user_id = ${who.id} and ascii(md5(id::text)) % 3 = 0`);
  return ids;
}
