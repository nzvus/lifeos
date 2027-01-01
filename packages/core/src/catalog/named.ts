/**
 * core/catalog/named.ts — what names a marca or a confezione beside its food: a day's line and a price
 * (MOD-20, W-286). One rule for its bin in the food's box (`food/remove.ts`: archived, not deleted) and
 * for «Elimina» on its own (`verbs/item-reads.ts`: refused). Of a marca its confezioni count too, one
 * archived as well: it goes with the marca it is of.
 */
import { sql, type SQL } from "drizzle-orm";
import { catalogItems, entryLines, priceObservations } from "../db/schema";
import type { Owner } from "../identity/owner";

/** Its id and those of its own parts still there, as a select. */
export const withOwn = (owner: Owner, id: string) => sql`(
  with recursive own(id) as (
    select ${id}::uuid union
    select k.id from ${catalogItems} k join own on k.parent_id = own.id
      where k.user_id = ${owner.id} and k.deleted_at is null)
  select id from own)`;

/** Whether a line is of one of these marche or confezioni, or a price of one of them. */
export const loggedOf = (owner: Owner, ids: SQL) =>
  sql<boolean>`(exists (select from ${entryLines} l where l.user_id = ${owner.id}
      and (l.product_id in ${ids} or l.format_id in ${ids}))
    or exists (select from ${priceObservations} p where p.user_id = ${owner.id}
      and p.format_id in ${ids}))`;
