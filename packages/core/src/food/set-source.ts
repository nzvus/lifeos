/**
 * core/food/set-source.ts — where one number comes from, said on its own tile (MOD-12, PAT-13; the
 * user's 26 Dec): the label, a table, an estimate. One verb for the two places a number is stored:
 * an item of the Elenco (`catalog_values`) and the one line of a rough food (`entry_line_values`).
 * Only the source is written, never the number nor how sure it is.
 */
import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { catalogItems, catalogValues, entryLineValues } from "../db/schema";
import { mealEstimateOf } from "../entries/estimate";
import { ownedBy, type Owner } from "../identity/owner";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import { keepLater } from "../catalog/keep-past";
import { foodOf, pastOf, type Past } from "../catalog/past-read";
import { lockOwner } from "../sync/list";
import { KIND_FIELDS } from "./kinds";
import { mealCatalogs } from "./recipes";
import { saidAs, SOURCES, type SourceKind } from "./source";

/** Where the number is stored: an item of the Elenco, or a voce of the day. */
export type SourceOf = "item" | "entry";

/** The stored row of a number that is this thing's own, and how to change it; null: it has none. */
async function ownNumber(w: Writer, of: SourceOf, id: string, field: string) {
  if (of === "entry") {
    const l = await mealEstimateOf(w, id);
    if (!l) return null;
    const at = and(eq(entryLineValues.lineId, l.id), eq(entryLineValues.field, field))!;
    const [row] = await w.db
      .select({ source: entryLineValues.source })
      .from(entryLineValues)
      .where(and(ownedBy(entryLineValues, w.owner), at));
    return row
      ? {
          was: row.source,
          say: (source: string) => w.change(entryLineValues, at, { source }),
        }
      : null;
  }
  const at = and(eq(catalogValues.itemId, id), eq(catalogValues.field, field))!;
  // a kind said typed is grams, no more a share of its macro (Q-689 (a)): the past keeps it
  const kind = KIND_FIELDS.includes(field);
  if (kind) await lockOwner(w.db, w.owner);
  const [row] = await w.db
    .select({
      ...{ source: catalogValues.source, num: catalogValues.num },
      past: kind ? pastOf(w, foodOf(w.owner, id)) : sql<Past | null>`null`,
    })
    .from(catalogValues)
    .innerJoin(catalogItems, eq(catalogItems.id, catalogValues.itemId))
    .where(
      and(
        ownedBy(catalogValues, w.owner),
        at,
        isNotNull(catalogValues.num),
        inArray(catalogItems.catalog, ["food", "product", ...mealCatalogs()]),
        isNull(catalogItems.deletedAt),
      ),
    );
  return row
    ? {
        was: row.source,
        say: async (source: string) => {
          await w.changeLater(catalogValues, at, { source });
          const is = { itemId: id, field, num: row.num, source };
          if (row.past)
            await keepLater(w, row.past, [
              { table: "catalog_values", before: [], after: [is] },
            ]);
        },
      }
    : null;
}

/** Answers whether the number was there to say it of; one that says it already is not rewritten. */
export const setSourceVerb = defineVerb({
  name: "setSource",
  input: z.object({
    of: z.enum(["item", "entry"]),
    id: z.string(),
    field: z.string(),
    source: z.enum(SOURCES),
  }),
  write: async (w, { of, id, field, source }): Promise<boolean> => {
    const own = await ownNumber(w, of, id, field);
    if (!own) return false;
    const next = saidAs(field, own.was, source);
    if (next !== null) await own.say(next);
    return true;
  },
});

export function setSource(
  db: Db,
  owner: Owner,
  of: SourceOf,
  id: string,
  field: string,
  source: SourceKind,
): Promise<boolean> {
  return call(db, owner, setSourceVerb, { of, id, field, source });
}
