/**
 * core/verbs/item-reads.ts — what a verb of a catalog thing (`index.ts`) asks before it writes: the
 * thing, with its type's flag, and all its verb looks at, in one statement (W-286, floors.md): what was
 * eaten of it (`past-read.ts`), a name there already, the repeats it stops, what holds it.
 */
import {
  and,
  asc,
  eq,
  inArray,
  isNull,
  notInArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { isRead, isReadFrom } from "../catalog/keep-past";
import { twinAsked } from "../catalog/live";
import { usesAsked } from "../catalog/merge";
import { asPast, foodOf, pastAsked, pastOf, type Past } from "../catalog/past-read";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  cycleStepItems,
  cycleSteps,
} from "../db/schema";
import { together } from "../db/together";
import { mealCatalogs } from "../food/recipes";
import { ownedBy, type Owner } from "../identity/owner";
import type { CatalogType, Verb } from "../kinds/catalog";
import { blockParts, repeatsNaming, stopsFrom } from "../plans/blocks";
import { lockOwner } from "../sync/list";
import type { Writer } from "./writer";

export type Item = typeof catalogItems.$inferSelect;
export type Value = typeof catalogValues.$inferSelect;

/** A pasto or a ricetta: made of foods, and let go by a pasto that holds it. */
export const isMeal = (i: { catalog: string }) => mealCatalogs().includes(i.catalog);

/** One thing of this stored catalog, whatever its life, its flag true where its type has one; asked. */
const itemAsked = (
  db: Pick<Db, "select">,
  owner: Owner,
  { catalog, flag }: { catalog: string; flag?: string | undefined },
  id: string,
) =>
  db
    .select()
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.id, id),
        eq(catalogItems.catalog, catalog),
        flag
          ? sql`exists (select from ${catalogValues} v where v.user_id = ${owner.id}
              and v.item_id = ${id} and v.field = ${flag} and v.bool)`
          : undefined,
      ),
    );

export async function readItem(
  db: Db,
  owner: Owner,
  { storage }: CatalogType,
  id: string,
): Promise<Item | null> {
  if (storage.table !== "catalog_items") return null;
  return (await itemAsked(db, owner, storage, id))[0] ?? null;
}

/** What holds one of these as a line (a meal its foods, or another meal). */
export const holdersAsked = (w: Writer, ids: string[] | SQL) =>
  w.db
    .select({ id: catalogParts.itemId })
    .from(catalogParts)
    .where(and(ownedBy(catalogParts, w.owner), inArray(catalogParts.partItemId, ids)));

const kid = alias(catalogItems, "kid");
/** What stands under it, whatever its life, two levels down: brands and their packs, ricette. */
function underAsked(w: Writer, id: string) {
  const kids = w.db
    .select({ id: kid.id })
    .from(kid)
    .where(and(ownedBy(kid, w.owner), eq(kid.parentId, id)));
  const { parentId, archivedAt, deletedAt } = catalogItems;
  return w.db
    .select({ id: catalogItems.id, parentId, archivedAt, deletedAt })
    .from(catalogItems)
    .where(
      and(ownedBy(catalogItems, w.owner), or(eq(parentId, id), inArray(parentId, kids))),
    );
}

/** Its id and those of its own parts still there, as a select. */
const withOwn = (w: Writer, id: string) => sql`(
  with recursive own(id) as (
    select ${id}::uuid union
    select k.id from ${catalogItems} k join own on k.parent_id = own.id
      where k.user_id = ${w.owner.id} and k.deleted_at is null)
  select id from own)`;

/**
 * What still holds one of these, by name (MOD-20): a pasto's or a blocco's line, a live repeat that
 * names it, a ciclo's step. A pasto held by another is no matter: that one lets it go.
 */
function holderAsked(w: Writer, its: { catalog: string }, ids: SQL) {
  const steps = w.db
    .select({ id: cycleSteps.cycleId })
    .from(cycleSteps)
    .innerJoin(cycleStepItems, eq(cycleStepItems.stepId, cycleSteps.id))
    .where(and(ownedBy(cycleSteps, w.owner), inArray(cycleStepItems.itemId, ids)));
  return w.db
    .select({ name: catalogItems.name })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, w.owner),
        isNull(catalogItems.deletedAt),
        or(
          and(
            inArray(catalogItems.id, holdersAsked(w, ids)),
            isMeal(its) ? notInArray(catalogItems.catalog, mealCatalogs()) : undefined,
          ),
          inArray(catalogItems.id, repeatsNaming(w.owner, ids)),
          inArray(catalogItems.id, steps),
        ),
      ),
    )
    .orderBy(asc(catalogItems.name))
    .limit(1);
}

/** A thing with what its verb asked; what it did not ask is as nothing found. */
export type Its = {
  item: Item;
  /** What was eaten of it, or of its ingrediente, when the verb may move it. */
  past: Past | null;
  /** «Modifica»: another live one of the new name, and its rows of the values written. */
  twin: { id: string }[];
  had: Value[];
  /** «Archivia»: whether a repeat stops with it. */
  stops: boolean;
  /** What holds it as a line; «Elimina»: or one of its own parts. */
  holders: { id: string }[];
  /** «Elimina»: what will not let it go, by name. */
  holder: string | undefined;
  under: Pick<Item, "id" | "parentId" | "archivedAt" | "deletedAt">[];
  uses: { entries: number; lines: number; plans: number } | undefined;
  /** «Unisci»: the one that stays. */
  into: Item | null;
};
type Asks = { name?: unknown; values?: object; into?: string };

/** Whether the verb may move what was eaten of it; a join and a copy keep theirs by themselves. */
function moves(catalog: string, verb: Verb, { name, values }: Asks): boolean {
  if (verb === "merge" || verb === "startFrom" || !isReadFrom(catalog)) return false;
  // its name too: a study's factors for its stati go by it (Q-449 (a))
  return verb !== "edit" || name !== undefined || isRead(Object.keys(values ?? {}));
}

/**
 * The thing and what `verb` looks at, in one statement; null: not the user's, or not of the type. The
 * owner's lock first where what is read must still be so at the write: what was eaten, its values.
 */
export async function readFor(
  w: Writer,
  { storage }: CatalogType,
  id: string,
  verb: Verb,
  payload: unknown,
): Promise<Its | null> {
  if (storage.table !== "catalog_items") return null;
  const { catalog } = storage;
  const p = (payload ?? {}) as Asks;
  const edits = verb === "edit";
  const fields = edits ? Object.keys(p.values ?? {}) : [];
  const name = edits && typeof p.name === "string" ? p.name.trim() : "";
  const gone = verb === "delete";
  const past = moves(catalog, verb, p);
  if (past || fields.length) await lockOwner(w.db, w.owner);
  const { db, owner } = w;
  const beside = sql`${catalogItems.parentId} is not distinct from
    (select i.parent_id from ${catalogItems} i where i.id = ${id} and i.user_id = ${owner.id})`;
  const read = await together(db, {
    item: itemAsked(db, owner, storage, id),
    ...(past && { past: pastAsked(w, pastOf(w, foodOf(owner, id))) }),
    ...(name && { twin: twinAsked(db, owner, catalog, name, beside, id) }),
    ...(fields.length && {
      had: db
        .select()
        .from(catalogValues)
        .where(
          and(
            ownedBy(catalogValues, owner),
            eq(catalogValues.itemId, id),
            inArray(catalogValues.field, fields),
          ),
        ),
    }),
    ...(verb === "archive" && {
      ...blockParts(db, owner),
      holders: holdersAsked(w, [id]),
    }),
    ...((gone || verb === "restore") && { under: underAsked(w, id) }),
    ...(gone && {
      uses: usesAsked(db, owner, id),
      holders: holdersAsked(w, withOwn(w, id)),
      holder: holderAsked(w, { catalog }, withOwn(w, id)),
    }),
    ...(verb === "merge" && p.into && { into: itemAsked(db, owner, storage, p.into) }),
  });
  const [item] = read.item;
  if (!item) return null;
  const { blocks, blockValues = [], blockHolds = [] } = read;
  return {
    item,
    past: read.past ? asPast(read.past[0]!.past) : null,
    twin: read.twin ?? [],
    had: read.had ?? [],
    stops: !!blocks && stopsFrom({ blocks, blockValues, blockHolds }, id),
    holders: read.holders ?? [],
    holder: read.holder?.[0]?.name,
    under: read.under ?? [],
    uses: read.uses?.[0],
    into: read.into?.[0] ?? null,
  };
}
