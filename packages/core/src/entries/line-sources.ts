/**
 * core/entries/line-sources.ts — where a line's own numbers come from (`entry_line_values.source`,
 * W-56): only a line with no food says it, its numbers being its own. One logged from a saved
 * pasto, or written again from a form, has none with it: each number still the one that was there
 * takes that one's source; a number changed is typed by eye, and says none.
 */
import { and, eq, inArray, isNotNull, ne, or } from "drizzle-orm";
import {
  catalogItems,
  catalogParts,
  catalogValues,
  entryLines,
  entryLineValues,
} from "../db/schema";
import { ownedBy } from "../identity/owner";
import type { Writer } from "../verbs/writer";
import type { Line } from "./inputs";

/** A source by field, one line's or one saved pasto's. */
export type Sources = Readonly<Record<string, string>>;
type Known = { name: string; field: string; num: string | null; source: string | null };

/** Pure: the rows that say a source, by field; undefined when none does. */
export function sourcesOf(
  rows: readonly { field: string; source: string | null }[],
): Record<string, string> | undefined {
  const said = rows.flatMap((r) => (r.source === null ? [] : [[r.field, r.source]]));
  return said.length ? Object.fromEntries(said) : undefined;
}

/** One line's own numbers, per 100, and the sources they say. */
export async function ownNumbers(w: Writer, lineId: string) {
  const rows = await w.db
    .select({
      field: entryLineValues.field,
      num: entryLineValues.num,
      source: entryLineValues.source,
    })
    .from(entryLineValues)
    .where(and(ownedBy(entryLineValues, w.owner), eq(entryLineValues.lineId, lineId)));
  return { rows, sources: sourcesOf(rows) };
}

/** A line's numbers as rows to write, each with the source it says. Pure. */
export const numberRows = (
  lineId: string,
  per100: Readonly<Record<string, string>>,
  sources: Sources = {},
) =>
  Object.entries(per100).map(([field, num]) => ({
    lineId,
    field,
    num,
    source: sources[field] ?? null,
  }));

/** What the saved pasto `itemId`, and those it holds, say of their numbers; typed ones say none. */
const ofSaved = (w: Writer, itemId: string): Promise<Known[]> =>
  w.db
    .select({
      name: catalogItems.name,
      field: catalogValues.field,
      num: catalogValues.num,
      source: catalogValues.source,
    })
    .from(catalogValues)
    .innerJoin(catalogItems, eq(catalogItems.id, catalogValues.itemId))
    .where(
      and(
        ownedBy(catalogValues, w.owner),
        isNotNull(catalogValues.num),
        ne(catalogValues.source, "typed"),
        or(
          eq(catalogValues.itemId, itemId),
          inArray(
            catalogValues.itemId,
            w.db
              .select({ id: catalogParts.partItemId })
              .from(catalogParts)
              .where(
                and(ownedBy(catalogParts, w.owner), eq(catalogParts.itemId, itemId)),
              ),
          ),
        ),
      ),
    );

/** What the lines of the entry `id` say now, before they are written again. */
const ofEntry = (w: Writer, id: string): Promise<Known[]> =>
  w.db
    .select({
      name: entryLines.name,
      field: entryLineValues.field,
      num: entryLineValues.num,
      source: entryLineValues.source,
    })
    .from(entryLineValues)
    .innerJoin(entryLines, eq(entryLines.id, entryLineValues.lineId))
    .where(
      and(
        ownedBy(entryLineValues, w.owner),
        eq(entryLines.entryId, id),
        isNotNull(entryLineValues.source),
      ),
    );

/** The lines with the sources their own numbers had, from the saved pasto or the entry itself. */
export async function withSources(
  w: Writer,
  lines: readonly Line[],
  from: { saved?: string | null | undefined; entry?: string },
): Promise<Line[]> {
  const asks = (l: Line) => l.itemId === null && !l.sources;
  if (!lines.some(asks)) return [...lines];
  const known = [
    ...(from.entry ? await ofEntry(w, from.entry) : []),
    ...(from.saved ? await ofSaved(w, from.saved) : []),
  ];
  return lines.map((l) => {
    const sources =
      asks(l) &&
      sourcesOf(
        known.filter(
          (k) =>
            k.name.toLowerCase() === l.name.toLowerCase() &&
            l.per100[k.field] !== undefined &&
            Number(l.per100[k.field]) === Number(k.num),
        ),
      );
    return sources ? { ...l, sources } : l;
  });
}
