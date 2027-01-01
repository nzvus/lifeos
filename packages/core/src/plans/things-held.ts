/**
 * core/plans/things-held.ts — what a blocco knows of the things it repeats, read in the statement that
 * reads it (W-286 (2); PL-40, PL-70): whether each is still there, and its place between a pasto and
 * its ricette (MOD-21). So an archived thing's repeat stops by itself, for every kind of thing:
 * nothing is written on the blocco, and with the thing given back it goes on.
 */
import { sql, type SQL } from "drizzle-orm";
import { catalogItems, kinds } from "../db/schema";
import type { Owner } from "../identity/owner";
import { levelOf, madeOf } from "../kinds/traits";

/** What is said of a thing; null, the common one: it is there, with no ricetta and none itself. */
export type HeldThing = {
  /** Archived or deleted: itself, the pasto it is a ricetta of, the marca or confezione it is on. */
  gone: boolean;
  /** The pasto it is a ricetta of. */
  dish: string | null;
  /** A pasto's ricette after its first, which is its own row. */
  ways: string[] | null;
} | null;

/** A row of a ricetta: its catalog is a level under a pasto's. */
const isWay = (row: string) =>
  sql`${sql.raw(row)}.catalog in (${sql.join(
    madeOf("food").flatMap((c) => (levelOf(c) ? [sql`${c}`] : [])),
    sql`, `,
  )})`;

/** The marca and the confezione a part names, in its `defaults`; what is no id, none. */
export const partOn = (defaults: SQL): SQL[] =>
  ["preferredProduct", "preferredFormat"].map(
    (key) => sql`case when ${defaults}->>${sql.raw(`'${key}'`)} ~ '^[0-9a-f-]{36}$'
      then (${defaults}->>${sql.raw(`'${key}'`)})::uuid end`,
  );

/**
 * `HeldThing` of the item of this id: a column no `catalog_items` has, or named with its table. `on`:
 * the marca and the confezione it is on, gone with either (MA-14 of W-286).
 */
export const heldThing = (
  owner: Owner,
  id: SQL,
  on: readonly SQL[] = [],
) => sql<HeldThing>`(
  select json_build_object('gone', x.gone, 'dish', x.dish, 'ways', x.ways) from (
    select i.archived_at is not null or i.deleted_at is not null
        or d.archived_at is not null or d.deleted_at is not null ${
          on.length
            ? sql`or exists (select 1 from ${catalogItems} b
                where b.user_id = ${owner.id} and b.id in (${sql.join([...on], sql`, `)})
                  and (b.archived_at is not null or b.deleted_at is not null))`
            : sql``
        } as gone, d.id as dish,
      (select json_agg(k.id) from ${catalogItems} k
        where k.parent_id = i.id and k.user_id = i.user_id and ${isWay("k")}) as ways
    from ${catalogItems} i left join ${catalogItems} d
      on d.id = i.parent_id and d.user_id = i.user_id and ${isWay("i")}
    where i.id = ${id} and i.user_id = ${owner.id}) x
  where x.gone or x.dish is not null or x.ways is not null)`;

/** The same of a tracker of the user's own: a blocco holds it by its key, as its kind (PL-03). */
export const heldTracker = (owner: Owner, key: SQL) => sql<HeldTracker>`(
  select json_build_object('gone', t.archived_at is not null, 'id', t.id) from ${kinds} t
  where t.key = ${key} and t.user_id = ${owner.id})`;

export type HeldTracker = { gone: boolean; id: string } | null;

/** One thing repeated, with what is known of it. */
type Repeated = {
  id: string;
  is?: HeldThing | undefined;
  /** The marca and the confezione it is on, when it names them. */
  on?: readonly unknown[];
};
/**
 * What is repeated: the saved thing (`of`), else what it holds; `loose`: a line of no food too;
 * `tracker`: the one each of its entries is of.
 */
export type Repeats = {
  tracker?: HeldTracker | undefined;
  of: Repeated | null;
  things: readonly Repeated[];
  loose: boolean;
};

/**
 * Whether nothing is left to repeat: its tracker is gone, or the saved thing, whatever its foods;
 * with none, all it holds is: one of several leaves the rest going on. `less`: as if this one were
 * gone too, a pasto with its ricette, a marca or a confezione with what is on it.
 */
export function nothingLeft(
  { tracker, of, things, loose }: Repeats,
  less?: string,
): boolean {
  const gone = ({ id, is, on }: Repeated) =>
    !!is?.gone || (!!less && (id === less || is?.dish === less || !!on?.includes(less)));
  if (tracker) return tracker.gone || tracker.id === less;
  return of ? gone(of) : things.length > 0 && !loose && things.every(gone);
}

/** The ricette of the pasti repeated, by pasto; nothing when there is no such pasto. */
export function waysOf({ of, things }: Repeats): { ways?: Record<string, string[]> } {
  const ways = [...(of ? [of] : []), ...things].flatMap(({ id, is }) =>
    is?.ways ? [[id, is.ways] as const] : [],
  );
  return ways.length ? { ways: Object.fromEntries(ways) } : {};
}

/**
 * The things gone of a repeat that goes on by the others; nothing when all are there. A day read
 * before one went is not written as it was read (`write-day.ts` `heldAs`).
 */
export function goneOf({ of, things }: Repeats): { gone?: string[] } {
  const gone = [...(of ? [of] : []), ...things].flatMap((x) =>
    x.is?.gone ? [x.id] : [],
  );
  return gone.length ? { gone } : {};
}
