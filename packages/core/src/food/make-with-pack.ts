/**
 * core/food/make-with-pack.ts — what a form or a code makes in one go (ADR-0060, W-286 (2)): a new
 * ingrediente with its marca and its confezione, or a marca and its confezione on one already there.
 * One command, so all of it is there or none, and one «Annulla» takes all of it back. Each row is the
 * one its own verb writes (`new-rows.ts`).
 */
import { sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import * as z from "zod";
import type { Db } from "../db/db";
import { catalogItems, catalogValues } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { call, defineVerb, within } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import {
  addNew,
  brandAsked,
  createFoodVerb,
  foodNamed,
  keepBeside,
  packAsked,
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
} from "./new-rows";

const input = z.object({
  /** The ingrediente to make, or the one it goes on. */
  food: z.union([z.object({ id: z.string() }), newFood]),
  /** None: the ingrediente alone. */
  brand: newBrand.extend({ pack: newPack.nullable() }).nullable(),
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

/** A marca's rows and its confezione's. */
function withPack(foodId: string, id: string, { pack, ...b }: Brand) {
  const made = brandRows(id, foodId, b);
  return [made, ...(pack ? [packRows(crypto.randomUUID(), id, pack)] : [])];
}

/** On an ingrediente there already: the marca is made, or the confezione goes on the one there. */
async function onFood(
  w: Writer,
  foodId: string,
  brand: Brand,
  given: string | null,
): Promise<Made> {
  const b = alias(catalogItems, "b");
  const { pack } = brand;
  const itsBrand = sql`${catalogItems.parentId} = (select "b"."id" from ${catalogItems} as "b"
    where ${ownedBy(b, w.owner)} and ${b.catalog} = 'product' and ${b.parentId} = ${foodId}
      and ${b.deletedAt} is null and lower(${b.name}) = lower(${brand.brand}))`;
  const read = await w.underLock({
    asked: brandAsked(w, foodId, brand),
    ...(pack && { packs: packAsked(w, itsBrand, pack.name) }),
  });
  const [food] = read.asked;
  if (!food) return "gone";
  const had = food.twin;
  if (had === null) {
    const id = given ?? crypto.randomUUID();
    const rows = withPack(foodId, id, brand);
    await addNew(w, rows);
    await keepBeside(w, food.past, rows[0]!);
    return { id: foodId, brand: { id, made: true } };
  }
  if (!pack?.barcode) return "taken";
  const there = read.packs?.[0];
  if (!there) await addNew(w, [packRows(crypto.randomUUID(), had, pack)]);
  else if ((await packTakes(w, there, pack.barcode)) === "taken") return "pack";
  return { id: foodId, brand: { id: had, made: false } };
}

export const makeWithPackVerb = defineVerb({
  name: "makeWithPack",
  input,
  write: async (w, { food, brand }, given): Promise<Made> => {
    if ("id" in food)
      return brand ? onFood(w, food.id, brand, given) : { id: food.id, brand: null };
    const { twin } = await w.underLock({ twin: foodNamed(w, food.name) });
    if (twin.length) return "taken";
    const id = given ?? crypto.randomUUID();
    const brandId = crypto.randomUUID();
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
