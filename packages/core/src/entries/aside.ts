/**
 * core/entries/aside.ts — a rough food's typed line set aside (W-56, FD-92): a food added to it takes
 * its place, so its numbers go off the entry's lines, kept as one value of it (`aside`), counted
 * nowhere. It comes back as the line it was: beside the foods, when asked; alone, when the last food
 * is taken out. The saved meal it named and its confidence go and come with it.
 */
import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import * as z from "zod";
import { MERGED_INTO } from "../catalog/family";
import type { Db } from "../db/db";
import {
  catalogItems,
  catalogValues,
  entries,
  entryLines,
  entryLineValues,
  entryValues,
} from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { madeOf } from "../kinds/traits";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import { checkedLine } from "./inputs";
import { numberRows, ownNumbers } from "./line-sources";
import { lockedKind } from "./values";

export const ASIDE_FIELD = "aside";

const kept = checkedLine
  .omit({ productId: true, formatId: true })
  .extend({ confidence: z.string() });
type Aside = z.infer<typeof kept>;

/** The line a stored `aside` holds; null for none, or a text that is not one. Pure. */
export function asideOf(text: unknown): Aside | null {
  if (typeof text !== "string") return null;
  try {
    const r = kept.safeParse(JSON.parse(text));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

/** One typed number of it, for one serving; null while not known. Pure. */
export const asideNum = (a: Aside, field: string): number | null =>
  a.per100[field] === undefined
    ? null
    : (Number(a.per100[field]) * Number(a.quantity)) / 100;

const valueAt = (id: string, field: string) =>
  and(eq(entryValues.entryId, id), eq(entryValues.field, field))!;

/** An entry's last line, asked. */
export const lastAsked = (w: Writer, id: string) =>
  w.db
    .select({ p: entryLines.position })
    .from(entryLines)
    .where(and(ownedBy(entryLines, w.owner), eq(entryLines.entryId, id)))
    .orderBy(desc(entryLines.position))
    .limit(1);
/** Where one more line of an entry goes: after its last, 0 with none. */
export async function nextPosition(
  w: Writer,
  id: string,
  read?: Awaited<ReturnType<typeof lastAsked>>,
): Promise<number> {
  const [last] = read ?? (await lastAsked(w, id));
  return (last?.p ?? -1) + 1;
}

/** Whether a line may be set aside on this entry, or one is, asked: most have neither. */
export const roughAsked = (w: Writer, id: string) =>
  w.db
    .select({ field: entryValues.field })
    .from(entryValues)
    .where(
      and(
        ownedBy(entryValues, w.owner),
        eq(entryValues.entryId, id),
        inArray(entryValues.field, ["estimated", ASIDE_FIELD]),
      ),
    );

async function valuesOf(w: Writer, id: string) {
  const rows = await w.db
    .select({ field: entryValues.field, text: entryValues.text, bool: entryValues.bool })
    .from(entryValues)
    .where(and(ownedBy(entryValues, w.owner), eq(entryValues.entryId, id)));
  return new Map(rows.map((r) => [r.field, r]));
}

/**
 * The typed line of a rough food set aside, before a food is written: its one line, with no food, of
 * an entry typed by eye. The entry keeps its name; it is of no saved meal any more, and its foods are
 * weighed. Anything else is left as it is.
 */
export async function setAside(w: Writer, id: string): Promise<void> {
  const values = await valuesOf(w, id);
  if (values.get("estimated")?.bool !== true) return;
  const lines = await w.db
    .select()
    .from(entryLines)
    .where(and(ownedBy(entryLines, w.owner), eq(entryLines.entryId, id)));
  const [l] = lines;
  if (lines.length !== 1 || !l || l.itemId !== null) return;
  const [e] = await w.db
    .select({ itemId: entries.itemId, confidence: entries.confidence })
    .from(entries)
    .where(and(ownedBy(entries, w.owner), eq(entries.id, id)));
  const { rows: nums, sources } = await ownNumbers(w, l.id);
  const aside: Aside = {
    name: l.name,
    quantity: l.quantity,
    unit: l.unit,
    per100: Object.fromEntries(
      nums.flatMap((v) => (v.num === null ? [] : [[v.field, String(Number(v.num))]])),
    ),
    ...(sources ? { sources } : {}),
    itemId: e!.itemId,
    confidence: e!.confidence,
  };
  await w.drop(entryLineValues, eq(entryLineValues.lineId, l.id));
  await w.drop(entryLines, eq(entryLines.id, l.id));
  await w.drop(entryValues, valueAt(id, "estimated"));
  await w.drop(entryValues, valueAt(id, ASIDE_FIELD));
  await w.add(entryValues, [
    { entryId: id, field: ASIDE_FIELD, text: JSON.stringify(aside) },
    ...(values.get("label")?.text || !l.name
      ? []
      : [{ entryId: id, field: "label", text: l.name }]),
  ]);
  await w.change(entries, eq(entries.id, id), { itemId: null, confidence: "1" });
}

/** The line set aside back on its entry, after the lines there; false when none is. */
export async function takeBack(w: Writer, id: string): Promise<boolean> {
  const values = await valuesOf(w, id);
  const a = asideOf(values.get(ASIDE_FIELD)?.text);
  if (!a) return false;
  const at = await nextPosition(w, id);
  const [made] = await w.add(entryLines, [
    {
      entryId: id,
      position: at,
      // renamed since: it is that name's
      name: (at === 0 && values.get("label")?.text) || a.name,
      quantity: a.quantity,
      unit: a.unit,
    },
  ]);
  await w.add(entryLineValues, numberRows(made!.id, a.per100, a.sources));
  await w.drop(entryValues, valueAt(id, ASIDE_FIELD));
  await w.drop(entryValues, valueAt(id, "estimated"));
  await w.add(entryValues, [{ entryId: id, field: "estimated", bool: true }]);
  // alone again, it is the saved meal's it came from, if that is still there; joined into another
  // since, the kept one's (PA-36 of W-286): a later join of that one moved the mark on with it
  const into = w.db
    .select({ id: catalogValues.refItemId })
    .from(catalogValues)
    .innerJoin(catalogItems, eq(catalogItems.id, catalogValues.itemId))
    .where(
      and(
        ownedBy(catalogValues, w.owner),
        eq(catalogValues.itemId, a.itemId ?? id),
        eq(catalogValues.field, MERGED_INTO),
        isNotNull(catalogItems.archivedAt),
      ),
    );
  const [item] =
    a.itemId && at === 0
      ? await w.db
          .select({ id: catalogItems.id })
          .from(catalogItems)
          .where(
            and(
              ownedBy(catalogItems, w.owner),
              eq(catalogItems.id, sql`coalesce((${into}), ${a.itemId}::uuid)`),
              // an ingrediente since (`food/turn.ts`): no pasto names it
              inArray(catalogItems.catalog, madeOf("food")),
            ),
          )
      : [];
  await w.change(entries, eq(entries.id, id), {
    confidence: a.confidence,
    ...(item ? { itemId: item.id } : {}),
  });
  return true;
}

/** The numbers set aside put back as a line beside the foods, by hand; undefined when none is. */
export const putBackAsideVerb = defineVerb({
  name: "putBackAside",
  input: z.object({ id: z.string() }),
  write: async (w, { id }): Promise<true | undefined> => {
    if (!(await lockedKind(w.db, w.owner, id))) return undefined;
    return (await takeBack(w, id)) || undefined;
  },
});

export const putBackAside = (db: Db, owner: Owner, id: string) =>
  call(db, owner, putBackAsideVerb, { id });
