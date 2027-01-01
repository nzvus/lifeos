/**
 * Every act of Oggi (`oggi/day-acts.ts`) with random arguments that fit what the database holds,
 * for the sync's tests (W-237 A3): made-up foods, pasti and a Piano, and one draw an act. Only
 * tests import it.
 */
import { and, asc, eq, isNull } from "drizzle-orm";
import { readClock } from "@lifeos/core/day/read";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { addDays, type IsoDate } from "@lifeos/core/engines/time";
import { createEntry, setEntryStatus } from "@lifeos/core/entries";
import {
  createFood,
  createFormat,
  createProduct,
  setIntake,
} from "@lifeos/core/food/edit";
import { createRecipe } from "@lifeos/core/food/recipes";
import { ownedBy, type Owner } from "@lifeos/core/identity/owner";
import { kindRegistry } from "@lifeos/core/kinds";
import { readBlocks, setBlockWhat } from "@lifeos/core/plans";
import { addSet, finishSession, startSession } from "@lifeos/core/training";
import { act } from "@lifeos/core/verbs";
import type { Seeded } from "@lifeos/core/verbs/property";
import { DAY_ACTS, type Place } from "../../(app)/oggi/day-acts";

export type ActName = keyof typeof DAY_ACTS;
export const ACTS = Object.keys(DAY_ACTS) as ActName[];
/** Runs an act by its name, as the worker does. */
export const runAct = (at: Place, name: ActName, args: unknown[]): Promise<unknown> =>
  (DAY_ACTS[name] as (at: Place, ...a: unknown[]) => Promise<unknown>)(at, ...args);

/** On the server, before any device: foods with brands and packs, pasti, a Piano, a day's entries. */
export async function furnish(db: Db, o: Owner, today: IsoDate): Promise<void> {
  const made = (r: { id: string } | "taken" | "gone") => {
    if (typeof r === "string") throw new Error(r);
    return r.id;
  };
  const foods: string[] = [];
  for (const [i, name] of ["Avena", "Latte", "Riso"].entries()) {
    const values = { kcal: String(100 + 50 * i), protein: "3", carbs: "10", fat: "2" };
    const id = made(await createFood(db, o, name, i === 1 ? "ml" : "g", values));
    foods.push(id);
    for (const brand of ["Marca A", "Marca B"]) {
      const p = made(
        await createProduct(db, o, id, brand, { ...values, kcal: String(90 + 7 * i) }),
      );
      await createFormat(db, o, p, {
        name: "500 g",
        unit: "g",
        size: "500",
        barcode: null,
      });
    }
  }
  const pill = made(await createFood(db, o, "Vitamina", "g", { kcal: "1" }));
  await setIntake(db, o, pill, { intake: true, dose: "5", doseName: null });
  const line = (i: number, quantity: string) => ({
    itemId: foods[i]!,
    productId: null,
    name: ["Avena", "Latte", "Riso"][i]!,
    quantity,
    unit: "g",
    per100: { kcal: "120", protein: "3" },
  });
  const meal = await createRecipe(db, o, "Colazione", [line(0, "60"), line(1, "200")]);
  // its second ricetta: a voce of either goes on the other (MOD-21)
  const [way] = await db
    .insert(s.catalogItems)
    .values({ userId: o.id, catalog: "recipe_way", name: "Con riso", parentId: meal })
    .returning({ id: s.catalogItems.id });
  await db.insert(s.catalogParts).values(
    [foods[2]!, foods[1]!].map((partItemId, position) => ({
      ...{ userId: o.id, itemId: way!.id, partItemId, position, quantity: "70" },
    })),
  );
  const block = await act(db, o, "create", "block", null, {
    name: "Bicchiere",
    values: { area: "Oggi", recurrence: '{"type":"daily"}', when: "time", at: "13:00" },
  });
  if (!block.ok) throw new Error(block.refused);
  await setBlockWhat(db, o, block.id, {
    kind: "water",
    defaults: { ml: "500" },
  } as never);
  const cycle = await act(db, o, "create", "cycle", null, {
    name: "AB",
    values: { advance: "occurrence", onSkip: "lose", start: today },
  });
  if (!cycle.ok) throw new Error(cycle.refused);
  const at = (h: number) => new Date(`${today}T${String(h).padStart(2, "0")}:00:00Z`);
  const base = { day: today, startAt: at(6), endAt: null, note: "", values: [] };
  for (const more of [
    {
      kind: "meal",
      status: "done",
      itemId: meal,
      lines: [line(0, "60"), line(1, "200")],
    },
    { kind: "meal", status: "planned", startAt: at(17), lines: [line(2, "80")] },
    { kind: "sleep", status: "done", startAt: at(1), endAt: at(5) },
    {
      kind: "water",
      status: "planned",
      startAt: at(12),
      blockId: block.id,
      values: [{ field: "ml", num: "500" }],
    },
  ])
    await createEntry(db, o, { ...base, ...more } as never, at(7));
  // a session trained and finished: a set, and one done a side at a time (TR-13)
  const [press] = await db
    .insert(s.catalogItems)
    .values({ userId: o.id, catalog: "exercise", name: "Panca piana" })
    .returning({ id: s.catalogItems.id });
  const session = await startSession(db, o, {
    day: today,
    startAt: at(6),
    routineId: null,
    exerciseIds: [press!.id],
  });
  const [part] = await db
    .select({ id: s.entries.id })
    .from(s.entries)
    .where(and(ownedBy(s.entries, o), eq(s.entries.parentId, session)));
  const lift = {
    ...{ reps: 8, loadKg: "60", loadEntry: "total" as const },
    ...{ rir: 2, durationS: null, warmup: false },
  };
  const min = (m: number) => new Date(at(6).getTime() + m * 60_000);
  await addSet(db, o, crypto.randomUUID(), part!.id, 0, lift, min(5));
  await addSet(db, o, crypto.randomUUID(), part!.id, 1, lift, min(12), {
    startedAt: min(9),
    sides: { leftEnd: min(10), rightStart: min(11), left: 8, right: 7 },
  });
  await finishSession(db, o, session, min(20));
  // one ticked at another time than planned: its time can be swapped back
  const meant = { ...base, kind: "meal", status: "planned", startAt: at(8) };
  const id = await createEntry(db, o, meant as never, at(7));
  await setEntryStatus(db, o, id, "done", { at: at(9), today });
}

const KINDS = kindRegistry();
const HOURS = (r: Seeded) => r.pick([null, r.int(0, 1439)]);

/** Arguments for each act, from what the database holds; null: nothing to act on. */
type Draw = (db: Db, o: Owner, r: Seeded, today: IsoDate) => Promise<unknown[] | null>;

type Some = { id: string; kind: string; status: string; item: string | null };
async function entry(
  db: Db,
  o: Owner,
  r: Seeded,
  fits: (e: Some) => boolean = () => true,
) {
  const all = await db
    .select({
      id: s.entries.id,
      kind: s.entries.kind,
      status: s.entries.status,
      item: s.entries.itemId,
    })
    .from(s.entries)
    .where(and(ownedBy(s.entries, o), isNull(s.entries.deletedAt)))
    .orderBy(asc(s.entries.id));
  const some = all.filter(fits);
  return some.length ? r.pick(some) : null;
}
const EATEN = ["meal", "intake"];
const eaten = (e: Some) => EATEN.includes(e.kind);
const is = (x: { catalog: string }, ...of: string[]) => of.includes(x.catalog);
/** A thing of the catalog, live, by the kind of it. */
async function thing(db: Db, o: Owner, r: Seeded, ...catalogs: string[]) {
  const all = await db
    .select()
    .from(s.catalogItems)
    .where(and(ownedBy(s.catalogItems, o), isNull(s.catalogItems.deletedAt)))
    .orderBy(asc(s.catalogItems.id));
  const some = all.filter((x) => is(x, ...catalogs));
  return some.length ? r.pick(some) : null;
}
async function line(db: Db, o: Owner, r: Seeded, food = false) {
  const live = await db
    .select({
      id: s.entryLines.id,
      entry: s.entryLines.entryId,
      item: s.entryLines.itemId,
    })
    .from(s.entryLines)
    .where(ownedBy(s.entryLines, o))
    .orderBy(asc(s.entryLines.id));
  const some = food ? live.filter((l) => l.item) : live;
  return some.length ? r.pick(some) : null;
}
/** One field of an entry that takes a value of these types. */
async function field(db: Db, o: Owner, r: Seeded, ...types: string[]) {
  const of = (kind: string) =>
    KINDS.get(kind).fields.filter((f) => types.includes(f.type) && !f.internal);
  const e = await entry(db, o, r, (x) => of(x.kind).length > 0);
  return e && { id: e.id, f: r.pick(of(e.kind)) };
}
/** A saved set of a session: its exercise's entry and its place. */
async function set(db: Db, o: Owner, r: Seeded) {
  const all = await db
    .select({ entry: s.trainingSets.entryId, at: s.trainingSets.position })
    .from(s.trainingSets)
    .where(ownedBy(s.trainingSets, o))
    .orderBy(asc(s.trainingSets.entryId), asc(s.trainingSets.position));
  return all.length ? r.pick(all) : null;
}
/** A command of the screen's, none before it lost. */
const asks = () => ({ id: crypto.randomUUID(), lost: [] });
const days = (r: Seeded, today: IsoDate) => addDays(today, r.pick([0, 0, -1, -2]));

export const DRAWS: Record<ActName, Draw> = {
  changeStatus: async (db, o, r) => {
    const e = await entry(db, o, r);
    return e && [e.id, r.pick(["planned", "done", "skipped"])];
  },
  swapTime: async (db, o, r) => {
    const kept = await db.select().from(s.entryValues).where(ownedBy(s.entryValues, o));
    const of = new Set(
      kept.flatMap((v) => (v.field === "plannedStart" ? [v.entryId] : [])),
    );
    const e = await entry(db, o, r, (x) => of.has(x.id) && x.status === "done");
    return e && [e.id];
  },
  setServings: async (db, o, r) => {
    const e = await entry(db, o, r, eaten);
    return e && [e.id, r.pick(["0.5", "1", "2", "3"])];
  },
  setLineQuantity: async (db, o, r) => {
    const l = await line(db, o, r);
    return l && [l.entry, l.id, r.int(1, 400)];
  },
  addLine: async (db, o, r) => {
    const e = await entry(db, o, r, eaten);
    const f = await thing(db, o, r, "food");
    return e && f && [e.id, f.id, ...r.pick([[], [r.int(1, 300)]])];
  },
  removeLine: async (db, o, r) => {
    const l = await line(db, o, r);
    return l && [l.entry, l.id];
  },
  setLineBrand: async (db, o, r) => {
    const l = await line(db, o, r, true);
    if (!l) return null;
    const all = await db.select().from(s.catalogItems).where(ownedBy(s.catalogItems, o));
    const brands = all.filter((x) => is(x, "product") && x.parentId === l.item);
    if (!brands.length) return [l.entry, l.id, l.item, null];
    const brand = r.pick(brands.sort((a, b) => a.id.localeCompare(b.id)));
    const pack = all.find((x) => is(x, "format") && x.parentId === brand.id);
    return [l.entry, l.id, `${l.item}:${brand.id}`, r.pick([null, pack?.id ?? null])];
  },
  setWay: async (db, o, r) => {
    const dish = await thing(db, o, r, "recipe");
    const way = await thing(db, o, r, "recipe_way");
    const its = [dish?.id, way?.id];
    const e = await entry(db, o, r, (x) => !!x.item && its.includes(x.item));
    return e && [e.id, r.pick(its)];
  },
  setTime: async (db, o, r) => {
    const e = await entry(db, o, r);
    return e && [e.id, HOURS(r)];
  },
  entryBand: async (db, o, r) => {
    const e = await entry(db, o, r);
    return e && [e.id, "time"];
  },
  setEnd: async (db, o, r) => {
    const e = await entry(db, o, r, (x) => KINDS.get(x.kind).shape === "interval");
    return e && [e.id, r.pick(["start", "end"]), r.int(0, 1439)];
  },
  removeEntry: async (db, o, r) => {
    const e = await entry(db, o, r);
    return e && [e.id];
  },
  saveToLibrary: async (db, o, r) => {
    const e = await entry(db, o, r, eaten);
    return e && [e.id];
  },
  removePlanned: async (db, o, r) => {
    const e = await entry(db, o, r, (x) => x.status === "planned");
    return e && [[e.id]];
  },
  sayDay: async (_db, _o, r, today) => {
    const low = r.int(0, 60) * 100;
    return [
      days(r, today),
      r.pick(["whole", { low, high: low + r.int(1, 30) * 100 }, null]),
    ];
  },
  addWater: async (_db, _o, r, today) => [
    days(r, today),
    r.pick([250, 500]),
    { drawnToday: r.next() < 0.5 },
  ],
  setDrinkMl: async (db, o, r) => {
    const e = await entry(db, o, r, (x) => ["water"].includes(x.kind));
    return e && [e.id, r.int(100, 900)];
  },
  saveEntryNum: async (db, o, r) => {
    const x = await field(db, o, r, "number", "integer");
    if (!x) return null;
    const { min = 1, max = 90 } = x.f as { min?: number; max?: number };
    return [x.id, x.f.key, r.pick([null, r.int(Math.max(min, 1), Math.min(max, 90))])];
  },
  saveEntryNote: async (db, o, r) => {
    const e = await entry(db, o, r);
    return e && [e.id, r.word()];
  },
  saveEntryChoice: async (db, o, r) => {
    const x = await field(db, o, r, "choice", "boolean");
    if (!x) return null;
    const { choices } = x.f as { choices?: readonly string[] };
    return [x.id, x.f.key, r.pick([null, choices ? r.pick(choices) : true])];
  },
  logIntake: async (db, o, _r, today) => {
    const all = await db.select().from(s.catalogItems).where(ownedBy(s.catalogItems, o));
    const pill = all.find((x) => x.name === "Vitamina");
    return pill ? [today, pill.id] : null;
  },
  logPick: async (db, o, r, today) => {
    if (r.next() < 0.3) {
      const b = await thing(db, o, r, "block");
      if (b) return ["kind:water", today, 780, b.id];
    }
    const x = await thing(db, o, r, "food", "recipe");
    return x && ["item:" + x.id, addDays(today, r.pick([0, 0, 1])), HOURS(r)];
  },
  makeEstimate: async (_db, _o, r, today) => [
    r.pick(["Pizza", "Panino"]),
    today,
    HOURS(r),
  ],
  saveDockPins: async (_db, _o, r) => [
    { pins: [r.pick(["water", "steps"])], off: [], step: { steps: r.int(100, 900) } },
  ],
  logSteps: async (_db, _o, r, today) => [
    days(r, today),
    r.next() < 0.5 ? r.int(100, 9000) : { by: 500, shown: r.int(0, 9000) },
    { drawnToday: r.next() < 0.5 },
  ],
  skipStep: async (db, o, r, today) => {
    const c = await thing(db, o, r, "cycle");
    return c && [days(r, today), c.id, r.next() < 0.6];
  },
  changeGymSet: async (db, o, r) => {
    const x = await set(db, o, r);
    const typed = r.pick([
      { reps: String(r.int(1, 20)) },
      { loadKg: r.int(1, 120) + ",5" },
      { rir: String(r.int(0, 10)) },
      { reps: "tanti" },
    ]);
    return x && [x.entry, x.at, typed];
  },
  changeGymSide: async (db, o, r) => {
    const x = await set(db, o, r);
    return x && [x.entry, x.at, r.pick(["left", "right"]), r.int(1, 30)];
  },
  readEntryRepeat: async (db, o, r) => {
    const e = await entry(db, o, r);
    return e && [e.id];
  },
  saveEntryRepeat: async (db, o, r) => {
    const e = await entry(db, o, r, eaten);
    const days = r.pick([[1, 2, 3, 4, 5, 6, 7], [2, 4], [6]]);
    const at = r.pick([{ minute: r.int(0, 23) * 60 }, { part: "evening" }]);
    return e && [e.id, { days, at }, r.next() < 0.5, asks()];
  },
  stopEntryRepeat: async (db, o, r) => {
    const all = await db.select().from(s.entries).where(ownedBy(s.entries, o));
    const of = new Set(all.flatMap((e) => (e.blockId ? [e.id] : [])));
    const e = await entry(db, o, r, (x) => of.has(x.id));
    return e && [e.id, asks()];
  },
  skipRepeat: async (db, o, r, today) => {
    const all = (await readBlocks(db, o)).filter((b) => b.recurrence.type === "daily");
    return all.length ? [r.pick(all).id, addDays(today, r.int(1, 5)), asks()] : null;
  },
};

/** An act's place in a test: `keep` holds the rows of its undo in the caller's hand. */
export async function placeOf(
  db: Db,
  owner: Owner,
  now: Date,
  keep: Place["keep"],
): Promise<Place> {
  const { clock } = await readClock(db, owner);
  return { db, owner, now, clock: async () => clock, keep, landed: () => {} };
}
