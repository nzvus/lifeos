/**
 * core/food/kin.ts — a meal held as a line of another (MOD-23, ADR-0065): the line is the held
 * meal × k, its foods counted in the holder by the expansion. Its multiplier typed, a meal put
 * inside, a line taken out. Never a loop: a meal cannot hold itself, at any depth. Only live meals
 * of the owner. Each write a verb through the door (PAT-24). In the commands `parentId` is the held
 * meal and `childId` its holder: the names stay, the changes stored carry them.
 */
import { and, eq, inArray, isNull, max } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { catalogItems, catalogParts } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { together } from "../db/together";
import { levelOf } from "../kinds/traits";
import { letGo, MAX_KIN_DEPTH } from "../catalog/family";
import { asked, type Asked } from "../sync/asked";
import { lockOwner, wroteBy } from "../sync/list";
import { call, defineVerb, run, within } from "../verbs/door";
import type { Change, Writer } from "../verbs/writer";
import { circles } from "./cooked-circle";
import { mealCatalogs, readRecipeFamily, setRecipePartsVerb } from "./recipes";

async function liveMeals(db: Db, owner: Owner): Promise<Map<string, string>> {
  const rows = await db
    .select({ id: catalogItems.id, name: catalogItems.name })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        inArray(catalogItems.catalog, mealCatalogs()),
        isNull(catalogItems.deletedAt),
      ),
    );
  return new Map(rows.map((r) => [r.id, r.name]));
}

const partsAsked = (db: Pick<Db, "select">, owner: Owner) =>
  db
    .select({ itemId: catalogParts.itemId, partItemId: catalogParts.partItemId })
    .from(catalogParts)
    .where(ownedBy(catalogParts, owner));
type Held = { itemId: string; partItemId: string };

/** The meals each meal holds as lines, at any depth (loop-safe): the parts read once for all. */
const readHeld = async (db: Db, owner: Owner, meals: ReadonlyMap<string, unknown>) =>
  heldIn(await partsAsked(db, owner), meals);

function heldIn(parts: readonly Held[], meals: ReadonlyMap<string, unknown>) {
  return (id: string) => {
    const out = new Set<string>();
    const walk = (at: string, depth: number) => {
      if (depth > MAX_KIN_DEPTH) return;
      for (const p of parts)
        if (p.itemId === at && meals.has(p.partItemId) && !out.has(p.partItemId)) {
          out.add(p.partItemId);
          walk(p.partItemId, depth + 1);
        }
    };
    walk(id, 0);
    return out;
  };
}

/**
 * A held meal's «× k» typed on its line (Q-630 (a)); null takes the line out, its foods with it, as
 * any line swiped away. False when the line is not there or k is not > 0.
 */
export const setParentKVerb = defineVerb({
  name: "setParentK",
  input: z.object({
    childId: z.string(),
    parentId: z.string(),
    k: z.number().finite().nullable(),
  }),
  write: async (w, { childId, parentId, k }): Promise<boolean> => {
    const line = and(
      eq(catalogParts.itemId, childId),
      eq(catalogParts.partItemId, parentId),
    )!;
    if (k === null) return (await w.drop(catalogParts, line)) > 0;
    if (!(k > 0) || k > 99) return false;
    return (await w.change(catalogParts, line, { quantity: String(k) })).length > 0;
  },
});

export function setParentK(
  db: Db,
  owner: Owner,
  childId: string,
  parentId: string,
  k: number | null,
): Promise<boolean> {
  if (k !== null && (!(k > 0) || k > 99)) return Promise.resolve(false);
  return call(db, owner, setParentKVerb, { childId, parentId, k });
}

/**
 * A pasto picked in the lines' search: a new last line × 1. Null when it would loop, or is there.
 * Asked again after its answer was lost it is stored once, and answers what the commands with no
 * answer wrote, for its «Annulla» (ADR-0070).
 */
export const addParentVerb = defineVerb({
  name: "addParent",
  input: z.object({
    childId: z.string(),
    parentId: z.string(),
    asked: asked.optional(),
  }),
  write: async (w, { childId, parentId, asked: ask }): Promise<Change[] | null> => {
    const { db, owner } = w;
    // the same one sent twice waits here for the first, then finds it
    if (ask) await lockOwner(db, owner);
    const lost = ask ? await wroteBy(db, owner, [...ask.lost, ask.id]) : [];
    const before = lost.flatMap((l) => l.rows);
    if (lost.some((l) => l.id === ask?.id)) return before;
    const meals = await liveMeals(db, owner);
    if (childId === parentId || !meals.has(childId) || !meals.has(parentId)) return null;
    // a stima has no ingredienti: nothing goes inside it (W-56)
    if ((await readRecipeFamily(db, owner)).partsOf(childId) === null) return null;
    const heldBy = await readHeld(db, owner, meals);
    if (heldBy(parentId).has(childId) || heldBy(childId).has(parentId)) return null;
    const [last] = await db
      .select({
        n: max(catalogParts.position),
        circles: circles(owner, childId, [parentId]),
      })
      .from(catalogParts)
      .where(and(ownedBy(catalogParts, owner), eq(catalogParts.itemId, childId)));
    if (last?.circles) return null;
    await w.add(catalogParts, [
      {
        itemId: childId,
        position: (last?.n ?? -1) + 1,
        partItemId: parentId,
        quantity: "1",
        unit: null,
      },
    ]);
    return before;
  },
});

/** The same, by the screen's one command: what it answers, or null when refused. */
export async function holdMeal(
  db: Db,
  owner: Owner,
  p: { childId: string; parentId: string; asked?: Asked | undefined },
): Promise<Change[] | null> {
  const r = await run(db, owner, addParentVerb, p, { changeId: p.asked?.id });
  if (!r.ok) throw new Error(`addParent: ${r.refused} ${r.detail}`);
  return r.value;
}

export const addParent = async (
  db: Db,
  owner: Owner,
  childId: string,
  parentId: string,
): Promise<boolean> => (await holdMeal(db, owner, { childId, parentId })) !== null;

/**
 * A held pasto on another ricetta of its dish (MOD-21, MOD-23, Q-695 (a)): its line names that one,
 * its place and × k kept. Null when the line is not there, the other is no live ricetta of the same
 * dish, or is there already or would loop, as `addParent`. Asked again, as `addParent`.
 */
export const swapParentVerb = defineVerb({
  name: "swapParent",
  input: z.object({
    childId: z.string(),
    parentId: z.string(),
    toId: z.string(),
    asked: asked.optional(),
  }),
  write: async (w, { childId, parentId, toId, asked: ask }): Promise<Change[] | null> => {
    const { db, owner } = w;
    // of two at once the second reads what the first wrote: never a loop made by both
    await lockOwner(db, owner);
    const lost = ask ? await wroteBy(db, owner, [...ask.lost, ask.id]) : [];
    const before = lost.flatMap((l) => l.rows);
    if (lost.some((l) => l.id === ask?.id)) return before;
    const { id, catalog, parentId: under, archivedAt, deletedAt } = catalogItems;
    const read = await together(db, {
      meals: db
        .select({ id, catalog, under, archivedAt })
        .from(catalogItems)
        .where(
          and(
            ownedBy(catalogItems, owner),
            inArray(catalog, mealCatalogs()),
            isNull(deletedAt),
          ),
        ),
      parts: partsAsked(db, owner),
    });
    const meals = new Map(read.meals.map((m) => [m.id, m]));
    const isLine = (p: Held) => p.itemId === childId && p.partItemId === parentId;
    const [from, to] = [meals.get(parentId), meals.get(toId)];
    const dish = (m: NonNullable<typeof to>) =>
      levelOf(m.catalog) === 1 ? m.under : m.id;
    if (!meals.has(childId) || !from || !to || to.archivedAt) return null;
    if (!read.parts.some(isLine) || dish(from) !== dish(to) || childId === toId)
      return null;
    // what the line itself brings goes with it
    const heldBy = heldIn(
      read.parts.filter((p) => !isLine(p)),
      meals,
    );
    if (heldBy(toId).has(childId) || heldBy(childId).has(toId)) return null;
    await w.change(
      catalogParts,
      and(eq(catalogParts.itemId, childId), eq(catalogParts.partItemId, parentId))!,
      { partItemId: toId },
    );
    return before;
  },
});

/** The same, by the screen's one command: what it answers, or null when refused. */
export async function swapHeld(
  db: Db,
  owner: Owner,
  p: z.infer<typeof swapParentVerb.input>,
): Promise<Change[] | null> {
  const r = await run(db, owner, swapParentVerb, p, { changeId: p.asked?.id });
  if (!r.ok) throw new Error(`swapParent: ${r.refused} ${r.detail}`);
  return r.value;
}

/** A live meal's name, or null. */
export async function readRecipeName(
  db: Db,
  owner: Owner,
  id: string,
): Promise<string | null> {
  return (await liveMeals(db, owner)).get(id) ?? null;
}

/**
 * A held meal let go (his W-28, Q-117 (a), 30 Nov) inside another verb (`act`'s archive and
 * delete, the thing held being the one that goes), through its Writer: its line leaves the holder
 * and its foods × k become the holder's own, added to the same food where it had one — the
 * holder's foods unchanged. False when it is not a stored line of it.
 */
export async function detachIn(
  w: Writer,
  childId: string,
  parentId: string,
): Promise<boolean> {
  const next = await letGoParts(w.db, w.owner, childId, parentId);
  return next ? within(w, setRecipePartsVerb, { id: childId, parts: next }) : false;
}

async function letGoParts(db: Db, owner: Owner, childId: string, parentId: string) {
  const f = await readRecipeFamily(db, owner);
  const mine = f.family.has(parentId) ? f.partsOf(childId) : null;
  return mine && letGo(mine, parentId, f.partsOf);
}
