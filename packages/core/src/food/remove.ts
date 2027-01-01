/**
 * core/food/remove.ts — the bin on one brand or one confezione of a food (Q-463 (M1), PAT-13;
 * his W-163 «Non si possono eliminare singole marche o singole porzioni»). MOD-20's rule: one
 * no line, no price and no repeat names is deleted; one they use is archived — out
 * of every choice, its row and its name kept for them. A brand takes its packs with it.
 * Each answer says what was done to which rows; the toast's «Annulla» reverts the rows the
 * door wrote (Q-544 (a)). Each a verb through the door (PAT-24); the time it stamps is in its input.
 */
import { and, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import * as z from "zod";
import type { Db } from "../db/db";
import { catalogItems, catalogParts, entryLines, priceObservations } from "../db/schema";
import { together } from "../db/together";
import { ownedBy, type Owner } from "../identity/owner";
import { time } from "../entries/inputs";
import { keepLater } from "../catalog/keep-past";
import { foodOf, pastOf } from "../catalog/past-read";
import { madeOf } from "../kinds/traits";
import { blockParts, repeatsNaming, stopsFrom } from "../plans/blocks";
import { lockOwner } from "../sync/list";
import { call, defineVerb } from "../verbs/door";

/** A pasto or a ricetta whose food is now the plain one; `dish`, the pasto a ricetta is of. */
export type Changed = { id: string; name: string; dish: string | null };
export type Removed = {
  how: "deleted" | "archived";
  ids: string[];
  /** The pasti that named the marca, and those holding one: each changes with it (W-252); none, left out. */
  meals?: Changed[];
  /** A repeat of it stops too (PL-70). */
  stops?: true;
};

const pack = alias(catalogItems, "pack");

/** The packs of a brand still in the lists. */
const packsOf = (owner: Owner, productId: string) =>
  sql`select ${pack.id} from ${catalogItems} as "pack"
    where ${ownedBy(pack, owner)} and ${pack.catalog} = 'format' and ${pack.parentId} = ${productId}
      and ${pack.deletedAt} is null and ${pack.archivedAt} is null`;

/** Whether a line or a repeat names this brand or one of these packs (a select), or a price one of them. */
const used = (owner: Owner, packs: SQL, productId: string | null) =>
  sql`(exists (select 1 from ${entryLines} where ${ownedBy(entryLines, owner)}
      and (${entryLines.formatId} in (${packs}) or ${entryLines.productId} = ${productId}::uuid))
    or exists (select 1 from ${priceObservations} where ${ownedBy(priceObservations, owner)}
      and ${priceObservations.formatId} in (${packs}))
    or exists (select from ${repeatsNaming(
      owner,
      sql`(${packs} union all select ${productId}::uuid)`,
    )} r))`;

/** The live pasti and ricette naming this brand on its own food, or holding one that does, by name. */
const mealsOn = (owner: Owner, productId: string) =>
  sql<Changed[]>`(with recursive held(id) as (
      select p.item_id from ${catalogParts} p
        join ${catalogItems} b on b.id = ${productId} and b.user_id = p.user_id
      where p.user_id = ${owner.id} and p.part_item_id = b.parent_id
        and p.defaults->>'preferredProduct' = ${productId}
      union select p.item_id from ${catalogParts} p join held on p.part_item_id = held.id
      where p.user_id = ${owner.id})
    select coalesce(json_agg(json_build_object('id', m.id, 'name', m.name, 'dish', d.name)
      order by lower(m.name), m.id), '[]')
    from held join ${catalogItems} m on m.id = held.id and m.user_id = ${owner.id}
      left join ${catalogItems} d on d.id = m.parent_id and d.user_id = m.user_id
    where m.catalog in (${sql.join(
      madeOf("food").map((c) => sql`${c}`),
      sql`, `,
    )})
      and m.archived_at is null and m.deleted_at is null
      and d.archived_at is null and d.deleted_at is null)`;

/** One live thing of this catalog, still in the lists. */
const live = (owner: Owner, catalog: "product" | "format", id: string) =>
  and(
    ownedBy(catalogItems, owner),
    eq(catalogItems.catalog, catalog),
    eq(catalogItems.id, id),
    isNull(catalogItems.deletedAt),
    isNull(catalogItems.archivedAt),
  );

const howOf = (isUsed: boolean): Removed["how"] => (isUsed ? "archived" : "deleted");
const stamp = (how: Removed["how"], at: Date) =>
  how === "deleted" ? { deletedAt: at } : { archivedAt: at };

/** The bin on a brand: it and its packs, deleted when nothing names them, else archived. */
export const removeBrandVerb = defineVerb({
  name: "removeBrand",
  input: z.object({ productId: z.string(), at: time }),
  write: async (w, { productId, at }): Promise<Removed | "gone"> => {
    // its ingrediente reads one marca less: what was eaten of it does not (MOD-11, Q-691 (a))
    await lockOwner(w.db, w.owner);
    const packs = packsOf(w.owner, productId);
    const asked = w.db
      .select({
        packs: sql<
          string[]
        >`${sql`(select coalesce(json_agg("id"), '[]') from (${packs}) as "x"("id"))`}`,
        used: sql<boolean>`${used(w.owner, packs, productId)}`,
        meals: mealsOn(w.owner, productId),
        past: pastOf(w, foodOf(w.owner, productId)),
      })
      .from(catalogItems)
      .where(live(w.owner, "product", productId));
    // his repeats too, in one statement: one of it stops with it (MA-14 of W-286)
    const read = await together(w.db, { asked, ...blockParts(w.db, w.owner) });
    const [it] = read.asked;
    if (!it) return "gone";
    const how = howOf(it.used);
    const ids = [productId, ...it.packs];
    const stops = stopsFrom(read, productId);
    await w.changeLater(catalogItems, inArray(catalogItems.id, ids), stamp(how, at));
    const after = [{ id: productId, ...stamp(how, at) }];
    await keepLater(w, it.past, [{ table: "catalog_items", before: after, after }]);
    return {
      ...{ how, ids },
      ...(it.meals.length ? { meals: it.meals } : {}),
      ...(stops ? { stops } : {}),
    };
  },
});

export function removeBrand(
  db: Db,
  owner: Owner,
  productId: string,
): Promise<Removed | "gone"> {
  return call(db, owner, removeBrandVerb, { productId, at: new Date() });
}

/** The bin on a confezione: deleted when no line and no price names it, else archived. */
export const removePackVerb = defineVerb({
  name: "removePack",
  input: z.object({ formatId: z.string(), at: time }),
  write: async (w, { formatId, at }): Promise<Removed | "gone"> => {
    const asked = w.db
      .select({
        used: sql<boolean>`${used(w.owner, sql`select ${formatId}::uuid`, null)}`,
      })
      .from(catalogItems)
      .where(live(w.owner, "format", formatId));
    const read = await together(w.db, { asked, ...blockParts(w.db, w.owner) });
    const [f] = read.asked;
    if (!f) return "gone";
    const how = howOf(f.used);
    const stops = stopsFrom(read, formatId);
    await w.changeLater(catalogItems, eq(catalogItems.id, formatId), stamp(how, at));
    return { how, ids: [formatId], ...(stops ? { stops } : {}) };
  },
});

export function removePack(
  db: Db,
  owner: Owner,
  formatId: string,
): Promise<Removed | "gone"> {
  return call(db, owner, removePackVerb, { formatId, at: new Date() });
}

/**
 * The names of brands and packs by id, whatever their life: a day's line keeps the name of
 * one he archived or deleted since (MOD-20 «the days keep it», ADR-0007).
 */
export async function keptNames(
  db: Db,
  owner: Owner,
  ids: readonly string[],
): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await db
    .select({ id: catalogItems.id, name: catalogItems.name })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        inArray(catalogItems.id, [...ids]),
        inArray(catalogItems.catalog, ["product", "format"]),
      ),
    );
  return new Map(rows.map((r) => [r.id, r.name]));
}
