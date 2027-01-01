/**
 * core/verbs/item-reads.ts — what a verb of a catalog thing (`index.ts`) asks before it writes: the
 * thing, with its type's flag, and all its verb looks at, in one statement (W-286, floors.md): what was
 * eaten of it (`past-read.ts`), a name there already, the repeats it stops, what holds it.
 */
import { and, asc, eq, inArray, isNull, not, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { MERGED_INTO } from "../catalog/family";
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
  entryLines,
  priceObservations,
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

/** A marca and a confezione: a line names them beside its food (`entry_lines`). */
const LABELS: readonly string[] = ["product", "format"];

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

/** A blocco out of the plan holds nothing: no screen takes a thing out of it, and given back with
 *  nothing left to repeat it brings nothing (`nothingLeft`). */
const idle = sql`(${catalogItems.catalog} = 'block'
  and (${catalogItems.archivedAt} is not null or ${catalogItems.deletedAt} is not null))`;

/** What holds one of these as a line (a meal its foods, or another meal). */
export const holdersAsked = (w: Writer, ids: string[] | SQL) =>
  w.db
    .select({ id: catalogParts.itemId })
    .from(catalogParts)
    .innerJoin(catalogItems, eq(catalogItems.id, catalogParts.itemId))
    .where(
      and(
        ownedBy(catalogParts, w.owner),
        inArray(catalogParts.partItemId, ids),
        not(idle),
        // one joined into another holds nothing: the kept one does
        sql`not exists (select from ${catalogValues} v where v.user_id = ${w.owner.id}
          and v.item_id = ${catalogItems.id} and v.field = ${MERGED_INTO})`,
      ),
    );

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

/** Whether a day's line is of one of these marche or confezioni, or a price of one of them. */
const namedAsked = ({ db, owner }: Writer, ids: SQL) =>
  db
    .select({
      is: sql<boolean>`exists (select from ${entryLines} l where l.user_id = ${owner.id}
          and (l.product_id in ${ids} or l.format_id in ${ids}))
        or exists (select from ${priceObservations} p where p.user_id = ${owner.id}
          and p.format_id in ${ids})`,
    })
    .from(sql`(select 1) as "one"`);

/**
 * A live thing with the name, beside it, of this deleted one, or of one of its own that comes back with
 * it (`ownParts`: of its very stamp): giving it back would make two (MOD-20).
 */
const takenAsked = ({ db, owner }: Writer, id: string) =>
  db
    .select({ id: catalogItems.id })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        sql`${catalogItems.id} in (
          with recursive back as (
            select i.* from ${catalogItems} i
              where i.id = ${id} and i.user_id = ${owner.id} and i.deleted_at is not null
            union all select k.* from ${catalogItems} k join back on k.parent_id = back.id
              and k.user_id = back.user_id and k.deleted_at = back.deleted_at)
          select y.id from back join ${catalogItems} y on y.user_id = back.user_id
            and y.catalog = back.catalog and y.parent_id is not distinct from back.parent_id
            and lower(y.name) = lower(back.name) and y.deleted_at is null)`,
      ),
    )
    .limit(1);

/**
 * What still holds one of these, by name (MOD-20): a pasto's or a blocco's line, a live repeat that
 * names it, a ciclo's step. A pasto held by another is no matter: that one lets it go; a deleted one
 * cannot, and given back it would come without it, unsaid: it holds what it held.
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
        or(
          and(
            inArray(catalogItems.id, holdersAsked(w, ids)),
            isMeal(its)
              ? not(
                  and(
                    inArray(catalogItems.catalog, mealCatalogs()),
                    isNull(catalogItems.deletedAt),
                  )!,
                )
              : undefined,
          ),
          inArray(catalogItems.id, repeatsNaming(w.owner, ids)),
          and(inArray(catalogItems.id, steps), isNull(catalogItems.deletedAt)),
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
  /** «Modifica»: another live one of the new name, and its rows of the values written;
   *  «Ripristina» of a deleted one: one of its name, or of its parts'. */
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
  /** «Elimina» of a marca or a confezione: a line or a price is of it. */
  named: boolean;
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
    ...(verb === "restore" && { twin: takenAsked(w, id) }),
    ...(gone && LABELS.includes(catalog) && { named: namedAsked(w, withOwn(w, id)) }),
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
    named: !!read.named?.[0]?.is,
    into: read.into?.[0] ?? null,
  };
}
