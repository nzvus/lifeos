/**
 * core/read/seed.ts — random voci of one person for the read tests of slice 3 (change
 * 2026-12-19-read-door; floors.md 5): every kind the moved reads read, in each state, some in
 * the trash, written as the app writes them. Only tests import it, as `verbs/property.ts`.
 */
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
