/**
 * core/food/kin.ts — kinship between meals written (MOD-23, ADR-0065): a parent is one of the
 * child's lines, the parent meal × k. Its multiplier stepped, a parent added (its foods then count
 * in the child, by the expansion), a child made (a copy named by the copy rule, holding this meal
 * × 1). Never a loop: a meal cannot hold itself, at any depth. Only live meals of the owner.
 * Each write a verb through the door (PAT-24); a change judged on the family first is one
 * `setRecipeParts`.
 */
import { and, eq, isNotNull, isNull, max } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../db/db";
import { catalogItems, catalogParts } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import {
  expandParts,
  kinship,
  letGo,
  lineKey,
  MAX_KIN_DEPTH,
  NAME_MAX,
  nearKin,
} from "../catalog/family";
import { call, defineVerb, within } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import {
  readRecipeFamily,
  recipeNameTaken,
  setRecipeParts,
  setRecipePartsVerb,
} from "./recipes";

async function liveMeals(db: Db, owner: Owner): Promise<Map<string, string>> {
  const rows = await db
    .select({ id: catalogItems.id, name: catalogItems.name })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.catalog, "recipe"),
        isNull(catalogItems.deletedAt),
      ),
    );
  return new Map(rows.map((r) => [r.id, r.name]));
}

/** The meals a meal holds as lines, at any depth (loop-safe). */
async function heldBy(db: Db, owner: Owner, id: string, meals: Map<string, string>) {
  const parts = await db
    .select({ itemId: catalogParts.itemId, partItemId: catalogParts.partItemId })
    .from(catalogParts)
    .where(ownedBy(catalogParts, owner));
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
}

/** «× k» stepped on a stored parent: false when the line is not there or k is not > 0. */
export const setParentKVerb = defineVerb({
  name: "setParentK",
  input: z.object({ childId: z.string(), parentId: z.string(), k: z.number().finite() }),
  write: async (w, { childId, parentId, k }): Promise<boolean> => {
    if (!(k > 0) || k > 99) return false;
    const rows = await w.change(
      catalogParts,
      and(eq(catalogParts.itemId, childId), eq(catalogParts.partItemId, parentId))!,
      { quantity: String(k) },
    );
    return rows.length > 0;
  },
});

export function setParentK(
  db: Db,
  owner: Owner,
  childId: string,
  parentId: string,
  k: number,
): Promise<boolean> {
  if (!(k > 0) || k > 99) return Promise.resolve(false);
  return call(db, owner, setParentKVerb, { childId, parentId, k });
}

/** «+ genitore»: the parent as a new last line × 1. False when it would loop, or is there. */
export const addParentVerb = defineVerb({
  name: "addParent",
  input: z.object({ childId: z.string(), parentId: z.string() }),
  write: async (w, { childId, parentId }): Promise<boolean> => {
    const { db, owner } = w;
    const meals = await liveMeals(db, owner);
    if (childId === parentId || !meals.has(childId) || !meals.has(parentId)) return false;
    if ((await heldBy(db, owner, parentId, meals)).has(childId)) return false;
    if ((await heldBy(db, owner, childId, meals)).has(parentId)) return false;
    const [last] = await db
      .select({ n: max(catalogParts.position) })
      .from(catalogParts)
      .where(and(ownedBy(catalogParts, owner), eq(catalogParts.itemId, childId)));
    await w.add(catalogParts, [
      {
        itemId: childId,
        position: (last?.n ?? -1) + 1,
        partItemId: parentId,
        quantity: "1",
        unit: null,
      },
    ]);
    return true;
  },
});

export function addParent(
  db: Db,
  owner: Owner,
  childId: string,
  parentId: string,
): Promise<boolean> {
  return call(db, owner, addParentVerb, { childId, parentId });
}

/** The copy rule (as the importer's): «name (2)», «name (3)»… the first free, kept in the cap. */
export async function copyName(db: Db, owner: Owner, name: string): Promise<string> {
  for (let n = 2; ; n++) {
    const tail = ` (${n})`;
    const next = name.slice(0, NAME_MAX - tail.length).trimEnd() + tail;
    if (!(await recipeNameTaken(db, owner, next))) return next;
  }
}

/** «+ figlio»: a new meal holding this one × 1, named by the copy rule; its id, or null. */
export const addChildVerb = defineVerb({
  name: "addChild",
  input: z.object({ parentId: z.string() }),
  write: async (w, { parentId }, given): Promise<string | null> => {
    const name = (await liveMeals(w.db, w.owner)).get(parentId);
    if (!name) return null;
    const [row] = await w.add(catalogItems, [
      {
        ...(given ? { id: given } : {}),
        catalog: "recipe",
        name: await copyName(w.db, w.owner, name),
        basedOnId: parentId,
      },
    ]);
    await w.add(catalogParts, [
      { itemId: row!.id, position: 0, partItemId: parentId, quantity: "1", unit: null },
    ]);
    return row!.id;
  },
});

export function addChild(db: Db, owner: Owner, parentId: string): Promise<string | null> {
  return call(db, owner, addChildVerb, { parentId });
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
 * «× k» set on a kin link (MOD-23): a stored line takes k; a found one is first stored — the
 * child rewritten as the parent × k plus what is left of its own foods (the same foods at the found
 * k) — then takes k. False when they are not kin or k is not > 0.
 */
export async function setKin(
  db: Db,
  owner: Owner,
  childId: string,
  parentId: string,
  k: number,
): Promise<boolean> {
  if (!(k > 0) || k > 99) return false;
  if (await setParentK(db, owner, childId, parentId, k)) return true;
  const f = await readRecipeFamily(db, owner);
  if (childId === parentId || !f.family.has(childId) || !f.family.has(parentId))
    return false;
  const foods = expandParts(childId, f.partsOf);
  const base = expandParts(parentId, f.partsOf);
  const found = kinship([
    { id: childId, own: [], foods },
    { id: parentId, own: [], foods: base },
  ])
    .get(childId)
    ?.find((x) => x.id === parentId);
  if (!found) return false;
  const rest = foods.flatMap((c) => {
    const b = base.find((x) => lineKey(x) === lineKey(c));
    const left = Number(c.quantity) - (b ? Number(b.quantity) * found.k : 0);
    // within the 2 % the link allows, nothing is left of a food
    return left > Number(c.quantity) * 0.02
      ? [{ ...c, quantity: String(+left.toFixed(3)) }]
      : [];
  });
  return setRecipeParts(db, owner, childId, [
    { partItemId: parentId, quantity: String(k), unit: null, defaults: {} },
    ...rest,
  ]);
}

/**
 * A stored parent let go (his W-28, Q-117 (a), 30 Nov): its line leaves the child and its foods
 * × k become the child's own, added to the same food where the child had one — the child's foods
 * unchanged, only the link gone (MOD-23's «never deleted by hand» changed by his pick). False when
 * the parent is not a stored line of the child.
 */
export async function detachParent(
  db: Db,
  owner: Owner,
  childId: string,
  parentId: string,
): Promise<boolean> {
  const next = await letGoParts(db, owner, childId, parentId);
  return next ? setRecipeParts(db, owner, childId, next) : false;
}

/** The same inside another verb (`act`'s archive and delete), through its Writer. */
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

/**
 * His tap on the parent offered (Q-193 (a)): the offer is found again on the stored meals
 * (`nearKin`), never taken from the screen, and stored — the child rewritten as the parent × k
 * plus what is left of its foods, so its totals are unchanged. False when it is not the offer.
 */
export async function linkNear(
  db: Db,
  owner: Owner,
  childId: string,
  parentId: string,
): Promise<boolean> {
  const f = await readRecipeFamily(db, owner);
  if (!f.family.has(childId) || !f.family.has(parentId)) return false;
  // the live meals, as the Library offers among them (`readRecipeChoices` drops the archived)
  const archived = new Set(
    (
      await db
        .select({ id: catalogItems.id })
        .from(catalogItems)
        .where(
          and(
            ownedBy(catalogItems, owner),
            eq(catalogItems.catalog, "recipe"),
            isNotNull(catalogItems.archivedAt),
          ),
        )
    ).map((r) => r.id),
  );
  const meals = [...f.family.keys()]
    .filter((id) => !archived.has(id))
    .map((id) => ({
      id,
      own: f.partsOf(id) ?? [],
      foods: expandParts(id, f.partsOf),
    }));
  const offer = nearKin(meals, kinship(meals)).get(childId);
  if (!offer || offer.id !== parentId) return false;
  const foods = meals.find((x) => x.id === childId)!.foods;
  const base = meals.find((x) => x.id === parentId)!.foods;
  const rest = foods.flatMap((c) => {
    const b = base.find((x) => lineKey(x) === lineKey(c));
    const left = Number(c.quantity) - (b ? Number(b.quantity) * offer.k : 0);
    // every leftover the store can hold stays (not MOD-23's 2 % cut): linked, the totals are the
    // same to the hundredth of a gram (a quantity is stored to two decimals, and never 0)
    return left >= 0.01 ? [{ ...c, quantity: String(+left.toFixed(2)) }] : [];
  });
  return setRecipeParts(db, owner, childId, [
    { partItemId: parentId, quantity: String(offer.k), unit: null, defaults: {} },
    ...rest,
  ]);
}
