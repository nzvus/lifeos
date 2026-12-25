/**
 * core/food/typed-doubt.ts — a typed pasto's and a rough food's kinds over their macro (FD-08, W-56):
 * their boxes mark no doubt, so the save says it. Every kind of theirs is typed by hand. Read after
 * the save of a macro or of a kind, only the doubt of that macro.
 */
import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "../db/db";
import { catalogValues, entryLines, entryLineValues, entryValues } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { KIND_FIELDS, MACROS } from "./kinds";
import { kindDoubts, type KindDoubt } from "./plausible";
import { ESTIMATE_MARK } from "./recipes";

const READ = new Set([...MACROS, ...KIND_FIELDS]);

/** The doubt a field just typed is in, among some values, each `times` over. Pure. */
const doubtOf = (
  field: string,
  rows: readonly { field: string; num: string | null }[],
  times = 1,
): KindDoubt[] =>
  kindDoubts(
    Object.fromEntries(
      rows.flatMap((r) => (r.num === null ? [] : [[r.field, Number(r.num) * times]])),
    ),
    KIND_FIELDS,
  ).filter((d) => field.startsWith(d.macro));

/** A typed pasto of the Elenco; none for an ingrediente or a marca, whose box marks its own. */
export async function mealKindDoubts(
  db: Db,
  owner: Owner,
  id: string,
  field: string,
): Promise<KindDoubt[]> {
  if (!READ.has(field)) return [];
  const rows = await db
    .select({ field: catalogValues.field, num: catalogValues.num })
    .from(catalogValues)
    .where(and(ownedBy(catalogValues, owner), eq(catalogValues.itemId, id)));
  return rows.some((r) => r.field === ESTIMATE_MARK) ? doubtOf(field, rows) : [];
}

/** A rough food on its day: the totals its box shows, all its porzioni. */
export async function entryKindDoubts(
  db: Db,
  owner: Owner,
  entryId: string,
  field: string,
): Promise<KindDoubt[]> {
  if (!READ.has(field)) return [];
  const rows = await db
    .select({
      field: entryLineValues.field,
      num: entryLineValues.num,
      quantity: entryLines.quantity,
      servings: entryValues.num,
    })
    .from(entryLines)
    .innerJoin(
      entryLineValues,
      and(ownedBy(entryLineValues, owner), eq(entryLineValues.lineId, entryLines.id)),
    )
    .leftJoin(
      entryValues,
      and(
        ownedBy(entryValues, owner),
        eq(entryValues.entryId, entryLines.entryId),
        eq(entryValues.field, "servings"),
      ),
    )
    .where(
      and(
        ownedBy(entryLines, owner),
        eq(entryLines.entryId, entryId),
        isNull(entryLines.itemId),
      ),
    );
  const [r] = rows;
  // none stored is one (FOOD-38)
  return r
    ? doubtOf(field, rows, (Number(r.quantity) / 100) * (Number(r.servings) || 1))
    : [];
}
