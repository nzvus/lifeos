/**
 * core/db/together.ts — several selects in one statement: one trip to the database and one
 * instant, each part answered as it would be alone (its columns, its order, its types). A part is
 * a plain Drizzle select, so the readers that ask it by itself and those that ask it with others
 * share it; where a part hangs from another's answer, it names it in SQL (`names`: tables of the
 * statement, read by any part) instead of waiting for it.
 *
 * Each row leaves as its part's number and a JSON list, one a row and not one a part: a row
 * written sends that row again, never its whole part (`conditional.ts`, step 3). A number leaves
 * as the database's text (exact, DT-10); a column comes back through its own `mapFromDriverValue`,
 * as in `read/whole.ts`. An expression comes back as JSON gives it: one that is a number or an
 * instant is asked as text.
 */
import { is, sql, type SQL, type SQLWrapper } from "drizzle-orm";
import { PgColumn, PgNumeric } from "drizzle-orm/pg-core";
import type { Db } from "./db";

/** A select not sent yet, of plain fields. */
export type Asked<T = unknown> = PromiseLike<T[]> & SQLWrapper;
/** Drizzle's own list of what a select answers, which its public types leave out. */
type Fields = { config: { fields: object } };
export type Answers<Q> = {
  [K in keyof Q]: NonNullable<Q[K]> extends PromiseLike<infer R> ? R : never;
};

export async function together<Q extends Record<string, Asked>>(
  db: Pick<Db, "select">,
  parts: Q,
  /** Named tables the parts may read, in order: «name(column, …) as (…)». */
  names: readonly SQL[] = [],
): Promise<Answers<Q>> {
  const asked = Object.entries(parts).map(([key, query]) => ({
    key,
    query,
    fields: Object.entries((query as unknown as Fields).config.fields),
  }));
  const cell = (i: number) => sql.raw(`c${i}`);
  const tables = asked.map(({ query, fields }, p) => {
    const columns = sql.join(
      fields.map((_, i) => cell(i)),
      sql`, `,
    );
    return sql`${sql.raw(`part_${p}`)}(${columns}) as ${query}`;
  });
  const rows = asked.map(({ fields }, p) => {
    const cells = fields.map(([, f], i) =>
      is(f, PgNumeric) ? sql`${cell(i)}::text` : cell(i),
    );
    return sql`select ${sql.raw(String(p))} as p, row_number() over () as n,
      json_build_array(${sql.join(cells, sql`, `)}) as r from ${sql.raw(`part_${p}`)}`;
  });
  const got = await db.select({ p: sql<number>`p`, r: sql<unknown[]>`r` }).from(
    sql`(with recursive ${sql.join([...names, ...tables], sql`, `)}
      ${sql.join(rows, sql` union all `)} order by p, n) as one`,
  );
  const out = asked.map((): unknown[] => []);
  for (const { p, r } of got)
    out[p]!.push(
      Object.fromEntries(
        asked[p]!.fields.map(([key, f], i) => [
          key,
          r[i] !== null && is(f, PgColumn) ? f.mapFromDriverValue(r[i]) : r[i],
        ]),
      ),
    );
  return Object.fromEntries(asked.map(({ key }, p) => [key, out[p]])) as Answers<Q>;
}
