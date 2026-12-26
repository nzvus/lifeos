// «Ripeti»'s tests: a made-up user with random days and blocchi of every kind — foods, a routine, a
// rotation, a type, a ciclo's; live, archived, deleted, moved into another; of one hour, of a part.
import { eq } from "drizzle-orm";
import type { Db } from "../db/db";
import * as schema from "../db/schema";
import { createTestUser } from "../db/test-db";
import { addDays, instantAt, type DayClock, type IsoDate } from "../engines/time";
import { ownerFromVerifiedSession } from "../identity/owner";
import type { Seeded } from "../verbs/property";
import { FROM, INTO, OF, PART } from "./blocks";
import { LOOSE } from "./repeat-lines";

const { catalogItems, catalogParts, catalogValues, entries } = schema;
const { entryLines, entryLineValues, entryValues } = schema;

export const clock: DayClock = { timeZone: "Europe/Rome", boundaryMin: 240 };
export const TODAY = "2026-11-11" as IsoDate; // a Wednesday
export const NOW = "2026-11-11T19:00:00.000Z";

const WHEN: Record<string, string>[] = [
  { when: "time", at: "08:00" },
  { when: "time", at: "08:00" },
  { when: "time", at: "02:00" },
  { [PART]: "morning" },
  { [PART]: "evening" },
  { when: "wake" },
  {},
];
const OFTEN = [
  { type: "daily" },
  { type: "daily" },
  { type: "daily" },
  { type: "weekdays", days: [1, 3, 5] },
  { type: "weekdays", days: [] },
  { type: "everyN", n: 2, start: "2026-11-01" },
  { type: "inCycle" },
];
export const MINUTES = [480, 480, 495, 120, 1200, 1560];
const DAYS_USED = [-1, 0, 0, 0, 1].map((n) => addDays(TODAY, n));

/** A user's days and blocchi at random; `ids`: the entries. */
export async function days(db: Db, r: Seeded, name: string) {
  const id = await createTestUser(db as never, name + "@example.test");
  const own = { userId: id };
  const item = async (
    catalog: string,
    title: string,
    more: Partial<typeof catalogItems.$inferInsert> = {},
  ) => {
    const [x] = await db
      .insert(catalogItems)
      .values({ ...own, catalog, name: title, ...more })
      .returning({ id: catalogItems.id });
    return x!.id;
  };
  if (r.next() < 0.5)
    await db
      .insert(schema.settings)
      .values({ ...own, prefs: { lunchFrom: 490, dinnerFrom: 1100 } });
  const foods = [await item("food", "Avena"), await item("food", "Latte")];
  const meal = await item("recipe", "Porridge");
  const routines = [await item("routine", "Push"), await item("routine", "Pull")];
  const some = () => (r.next() < 0.6 ? [foods[0]!] : r.next() < 0.7 ? foods : []);
  const blocks: string[] = [];
  for (let n = r.int(0, 7); n > 0; n -= 1) {
    const what = r.pick(["foods", "foods", "foods", "routine", "rotation", "type"]);
    const loose = r.next() < 0.2;
    const kind = { type: "activity", foods: r.pick(["meal", "meal", "intake"]) }[what];
    const own1 = await item("block", "Avena" + (n > 1 ? " " + n : ""), {
      archivedAt: r.next() < 0.3 ? new Date(NOW) : null,
      deletedAt: r.next() < 0.1 ? new Date(NOW) : null,
    });
    const defaults = {
      ...(what === "type" && r.next() < 0.5 ? { category: "study" } : {}),
      ...(r.next() < 0.3 ? { servings: "2" } : {}),
      ...(loose
        ? {
            [LOOSE]: [
              { position: 9, name: "Stima", quantity: "10", unit: "g", per100: {} },
            ],
          }
        : {}),
    };
    const text: Record<string, string> = {
      ...r.pick(WHEN),
      recurrence: JSON.stringify(r.pick(OFTEN)),
      ...(r.next() < 0.95 ? { area: "Cibo" } : {}),
      ...(kind ? { kind } : {}),
      ...(r.next() < 0.9 ? { defaults: JSON.stringify(defaults) } : {}),
      ...(r.next() < 0.3 ? { [FROM]: r.pick(DAYS_USED) } : {}),
      ...(blocks.length && r.next() < 0.3 ? { [INTO]: r.pick(blocks) } : {}),
    };
    await db.insert(catalogValues).values([
      ...Object.entries(text).map(([field, t]) => ({
        ...{ ...own, itemId: own1 },
        ...{ field, text: t },
      })),
      ...(what === "foods" && r.next() < 0.3
        ? [{ ...own, itemId: own1, field: OF, refItemId: meal }]
        : []),
      ...(r.next() < 0.2
        ? [{ ...own, itemId: own1, field: "durationMin", num: "30" }]
        : []),
    ]);
    const parts =
      what === "foods"
        ? some()
        : what === "type"
          ? []
          : routines.slice(0, what === "rotation" ? 2 : 1);
    if (parts.length)
      await db.insert(catalogParts).values(
        parts.map((partItemId, position) => ({
          ...{ ...own, itemId: own1, position, partItemId },
          ...{ quantity: "60", unit: "g", defaults: { name: "x", per100: {} } },
        })),
      );
    blocks.push(own1);
  }
  const ids: string[] = [];
  const taken = new Set<string>();
  for (let n = r.int(2, 8); n > 0; n -= 1) {
    const kind = r.pick(["meal", "meal", "meal", "intake", "session", "activity"]);
    const day = r.pick(DAYS_USED);
    const block = blocks.length && r.next() < 0.4 ? r.pick(blocks) : null;
    const blockId = block && !taken.has(day + block) ? block : null;
    if (blockId) taken.add(day + blockId);
    const [e] = await db
      .insert(entries)
      .values({
        ...{ ...own, kind, day, blockId },
        itemId:
          kind === "session"
            ? r.pick(routines)
            : kind === "meal" && r.next() < 0.3
              ? meal
              : null,
        startAt: r.next() < 0.8 ? instantAt(day, r.pick(MINUTES), clock) : null,
        status: r.pick(["planned", "done", "done", "skipped"] as const),
        source: blockId && r.next() < 0.7 ? ("template" as const) : ("typed" as const),
        deletedAt: r.next() < 0.1 ? new Date(NOW) : null,
        parentId: ids.length && r.next() < 0.05 ? ids[0]! : null,
      })
      .returning({ id: entries.id });
    const entryId = e!.id;
    if (kind === "activity" && r.next() < 0.7)
      await db
        .insert(entryValues)
        .values({ ...own, entryId, field: "category", text: r.pick(["study", "work"]) });
    if (r.next() < 0.3)
      await db
        .insert(entryValues)
        .values({ ...own, entryId, field: "servings", num: "2" });
    const eaten = kind === "meal" || kind === "intake" ? some() : [];
    for (const [position, itemId] of eaten.entries()) {
      const [l] = await db
        .insert(entryLines)
        .values({
          ...own,
          entryId,
          position,
          itemId,
          name: "x",
          quantity: "60",
          unit: "g",
        })
        .returning({ id: entryLines.id });
      await db
        .insert(entryLineValues)
        .values({ ...own, lineId: l!.id, field: "kcal", num: "370" });
    }
    ids.push(entryId);
  }
  // written again: the table no longer holds them in the order they were made
  for (const x of ids)
    if (r.next() < 0.3)
      await db.update(entries).set({ note: "again" }).where(eq(entries.id, x));
  return { owner: ownerFromVerifiedSession(id), ids };
}

/** The tables as rows that two runs can share: no stamp, a blocco's `defaults` by its content. */
export function plain(tables: Record<string, string[]>) {
  const sorted = (v: unknown): unknown =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, x]) => [k, sorted(x)]),
        )
      : v;
  return Object.fromEntries(
    Object.entries(tables).map(([name, rows]) => [
      name,
      rows
        .map((x) => {
          const { createdAt: _c, updatedAt: _u, ...row } = JSON.parse(x);
          if (row.field === "defaults") row.text = sorted(JSON.parse(row.text));
          return JSON.stringify(row);
        })
        .sort(),
    ]),
  );
}
