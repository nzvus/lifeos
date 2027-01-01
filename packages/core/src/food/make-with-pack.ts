/**
 * core/food/make-with-pack.ts — what a form or a code makes in one go (ADR-0060, W-286 (2)): a new
 * ingrediente with its marca and its confezione, or a marca and its confezione on one already there.
 * One command, so all of it is there or none, and one «Annulla» takes all of it back. Each row is the
 * one its own verb writes (`new-rows.ts`).
 */
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import * as z from "zod";
import { thingOnce } from "../catalog/once";
import type { Db } from "../db/db";
import { catalogItems, catalogValues } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { call, defineVerb, within } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import {
  addNew,
  brandAsked,
  createFormat,
  createFoodVerb,
  foodNamed,
  keepBeside,
  packAsked,
  packMade,
  packTakes,
} from "./edit";
import {
  brandRows,
  foodRows,
  intakeRows,
  newBrand,
  newFood,
  newPack,
  packRows,
  unit,
} from "./new-rows";
import { removePack } from "./remove";

const input = z.object({
  /** The ingrediente to make, or the one it goes on. */
  food: z.union([z.object({ id: z.string() }), newFood]),
  /** None: the ingrediente alone. */
  brand: newBrand.extend({ pack: newPack.nullable() }).nullable(),
  /** A form's: asked again, the confezione it made the first time is as typed now; else it is left. */
  typed: z.boolean().optional(),
});
type Input = z.infer<typeof input>;
type Brand = NonNullable<Input["brand"]>;

/**
 * "gone": the ingrediente is not a live one; "taken": its name is another's, or the marca is there and
 * no confezione with a code comes to go on it; "pack": that confezione is there with another code.
 * `brand`: null for none, `made` false for one that was there and keeps its values.
 */
export type Made =
  "gone" | "taken" | "pack" | { id: string; brand: { id: string; made: boolean } | null };

/**
 * The id of what is made with this one and under it: an ingrediente's marca, a marca's confezione. So
 * an ask sent again after a lost answer finds all it made the first time (ADR-0070).
 */
export const nextId = (id: string) =>
  id.slice(0, -1) + ((parseInt(id.slice(-1), 16) + 1) % 16).toString(16);

/** A marca's rows and its confezione's. */
function withPack(foodId: string, id: string, { pack, ...b }: Brand) {
  const made = brandRows(id, foodId, b);
  return [made, ...(pack ? [packRows(nextId(id), id, pack)] : [])];
}

/** What this very ask made the first time, its answer lost: asked with its ids, whatever its life. */
const madeBefore = (w: Writer, given: string) =>
  w.db
    .select({
      id: catalogItems.id,
      parentId: catalogItems.parentId,
      deletedAt: catalogItems.deletedAt,
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, w.owner),
        inArray(catalogItems.id, [given, nextId(given)]),
      ),
    );

/** A confezione as typed now: its marca, its size with its name, its unit; "taken": another has that size. */
export const retypePackVerb = defineVerb({
  name: "retypePack",
  input: newPack.extend({ formatId: z.string(), productId: z.string() }),
  write: async (w, { formatId, productId, ...f }): Promise<boolean | "taken"> => {
    const { there } = await w.underLock({
      there: packAsked(w, eq(catalogItems.parentId, productId), f.name),
    });
    if (there[0] && there[0].id !== formatId) return "taken";
    const { item, values } = packRows(formatId, productId, f);
    const [had] = await w.change(
      catalogItems,
      and(
        eq(catalogItems.id, formatId),
        eq(catalogItems.catalog, "format"),
        isNull(catalogItems.deletedAt),
      )!,
      { name: item.name, parentId: productId },
    );
    if (!had) return false;
    for (const { itemId, field, ...says } of values) {
      const at = and(eq(catalogValues.itemId, itemId), eq(catalogValues.field, field))!;
      if (!(await w.change(catalogValues, at, says)).length)
        await w.add(catalogValues, [{ itemId, field, ...says }]);
    }
    return true;
  },
});

/**
 * The confezione a form made with its marca (`nextId`), the form sent again: as typed now, made if
 * there was none, taken off when none is typed. False: the marca has another of that size.
 */
export async function packAgain(
  db: Db,
  owner: Owner,
  productId: string,
  pack: z.infer<typeof newPack> | null,
): Promise<boolean> {
  const formatId = nextId(productId);
  if (!pack) {
    await removePack(db, owner, formatId);
    return true;
  }
  const typed = { ...pack, formatId, productId };
  const done = await call(db, owner, retypePackVerb, typed);
  if (done) return done !== "taken";
  const no = (r: Awaited<ReturnType<typeof createFormat>>) => !packMade(r);
  const make = (id?: string) => createFormat(db, owner, productId, pack, id);
  return !no(await thingOnce(db, owner, formatId, make, (id) => id, no));
}

/** An ingrediente's g or ml, changed when its form is sent again. */
export const setUnitVerb = defineVerb({
  name: "setUnit",
  input: z.object({ foodId: z.string(), unit }),
  write: async (w, { foodId, unit }): Promise<boolean> => {
    const at = and(eq(catalogValues.itemId, foodId), eq(catalogValues.field, "unit"))!;
    return (await w.change(catalogValues, at, { text: unit })).length > 0;
  },
});

export const setUnit = (db: Db, owner: Owner, foodId: string, unit: "g" | "ml") =>
  call(db, owner, setUnitVerb, { foodId, unit });

/**
 * On an ingrediente there already: the marca is made, or the confezione goes on the one there; the
 * confezione this ask made before goes where it is typed now.
 */
async function onFood(
  w: Writer,
  foodId: string,
  brand: Brand,
  given: string | null,
  typed = false,
): Promise<Made> {
  const b = alias(catalogItems, "b");
  const { pack } = brand;
  const itsBrand = sql`${catalogItems.parentId} = (select "b"."id" from ${catalogItems} as "b"
    where ${ownedBy(b, w.owner)} and ${b.catalog} = 'product' and ${b.parentId} = ${foodId}
      and ${b.deletedAt} is null and lower(${b.name}) = lower(${brand.brand}))`;
  const read = await w.underLock({
    asked: brandAsked(w, foodId, brand),
    ...(pack && { packs: packAsked(w, itsBrand, pack.name) }),
    ...(given && { before: madeBefore(w, given) }),
  });
  const [food] = read.asked;
  if (!food) return "gone";
  const before = read.before ?? [];
  // the marca is its own, made the first time: the caller's to type anew
  if (before.some((x) => x.id === given && !x.deletedAt)) return "taken";
  const mine = before.find((x) => x.id !== given);
  const moved = pack && mine && !mine.deletedAt && { ...pack, formatId: mine.id };
  if (moved && !typed) return { id: foodId, brand: { id: mine.parentId!, made: false } };
  const had = food.twin;
  if (had === null) {
    const id = given ?? crypto.randomUUID();
    const rows = withPack(foodId, id, moved ? { ...brand, pack: null } : brand);
    await addNew(w, rows);
    await keepBeside(w, food.past, rows[0]!);
    if (moved) {
      await w.send();
      await within(w, retypePackVerb, { ...moved, productId: id });
    }
    return { id: foodId, brand: { id, made: true } };
  }
  if (!pack?.barcode) return "taken";
  const there = read.packs?.[0];
  const packId = given && !mine ? nextId(given) : crypto.randomUUID();
  if (moved && there?.id !== mine?.id) {
    const done = await within(w, retypePackVerb, { ...moved, productId: had });
    if (done === "taken") return "pack";
  } else if (!there) await addNew(w, [packRows(packId, had, pack)]);
  else if ((await packTakes(w, there, pack.barcode)) === "taken") return "pack";
  return { id: foodId, brand: { id: had, made: false } };
}

export const makeWithPackVerb = defineVerb({
  name: "makeWithPack",
  input,
  write: async (w, { food, brand, typed }, given): Promise<Made> => {
    if ("id" in food)
      return brand
        ? onFood(w, food.id, brand, given, typed)
        : { id: food.id, brand: null };
    const { twin } = await w.underLock({ twin: foodNamed(w, food.name) });
    if (twin.length) return "taken";
    const id = given ?? crypto.randomUUID();
    const brandId = nextId(id);
    await addNew(w, [foodRows(id, food), ...(brand ? withPack(id, brandId, brand) : [])]);
    return { id, brand: brand && { id: brandId, made: true } };
  },
});

/** `id`: the ingrediente's, or the marca's on one already there (ADR-0070). */
export const makeWithPack = (
  db: Db,
  owner: Owner,
  it: Input,
  id?: string,
): Promise<Made> => call(db, owner, makeWithPackVerb, it, undefined, id);

const newIntake = z.object({ food: newFood, dose: z.string() });

/** «+ Nuova assunzione» (W-42): the ingrediente and its dose, both or none. */
export const makeIntakeVerb = defineVerb({
  name: "makeIntake",
  input: newIntake,
  write: async (w, { food, dose }, given): Promise<{ id: string } | "taken"> => {
    const made = await within(w, createFoodVerb, food, given);
    if (made === "taken") return made;
    await w.add(
      catalogValues,
      intakeRows(made.id, { intake: true, dose, doseName: null }),
    );
    return made;
  },
});

export const makeIntake = (
  db: Db,
  owner: Owner,
  it: z.infer<typeof newIntake>,
  id?: string,
): Promise<{ id: string } | "taken"> =>
  call(db, owner, makeIntakeVerb, it, undefined, id);
