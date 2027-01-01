/**
 * core/entries/aside.ts — a rough food's typed line set aside (W-56, FD-92): a food added to it takes
 * its place, so its numbers go off the entry's lines, kept as one value of it (`aside`), counted
 * nowhere. It comes back as the line it was: beside the foods, when asked; alone, when the last food
 * is taken out. The saved meal it named and its confidence go and come with it.
 */
import { and, desc, eq, exists, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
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
import type { Answers } from "../db/together";
import { sourcesOf } from "../food/source";
import { ownedBy, type Owner } from "../identity/owner";
import { madeOf } from "../kinds/traits";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import { checkedLine } from "./inputs";
import { numberRows, ownNumbers } from "./line-sources";
import { entryAsked } from "./values";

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
/** The two an entry has in turn: typed by eye, or its line set aside. */
const roughValues = (id: string) =>
  and(
    eq(entryValues.entryId, id),
    inArray(entryValues.field, ["estimated", ASIDE_FIELD]),
  )!;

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

/** The name an entry was given by hand, joined to a row of it. */
const label = alias(entryValues, "label");
const itsLabel = (owner: Owner, id: string) =>
  and(ownedBy(label, owner), eq(label.entryId, id), eq(label.field, "label"));

/**
 * What `setAside` looks at, to be asked with a verb's own read: the typed line of a rough food, the one
 * line, with no food, of an entry typed by eye, and its numbers. Most entries have none.
 */
export function roughAsked({ db, owner }: Writer, id: string) {
  const its = and(ownedBy(entryLines, owner), eq(entryLines.entryId, id));
  const byEye = db
    .select({ one: sql`1` })
    .from(entryValues)
    .where(
      and(
        ownedBy(entryValues, owner),
        valueAt(id, "estimated"),
        eq(entryValues.bool, true),
      ),
    );
  const many = db
    .select({ n: sql`count(*)` })
    .from(entryLines)
    .where(its);
  const typed = and(its, isNull(entryLines.itemId), exists(byEye), eq(sql`(${many})`, 1));
  return {
    rough: db
      .select({
        id: entryLines.id,
        name: entryLines.name,
        quantity: entryLines.quantity,
        unit: entryLines.unit,
        itemId: entries.itemId,
        confidence: entries.confidence,
        label: label.text,
      })
      .from(entryLines)
      .innerJoin(entries, eq(entries.id, entryLines.entryId))
      .leftJoin(label, itsLabel(owner, id))
      .where(typed),
    numbers: ownNumbers({ db, owner }, typed),
  };
}

/**
 * The typed line of a rough food set aside, before a food is written, with the verb's other writes;
 * `read`: what it read of it (`roughAsked`). The entry keeps its name; it is of no saved meal any more,
 * and its foods are weighed. False when there is none: anything else is left as it is.
 */
export async function setAside(
  w: Writer,
  id: string,
  read: Partial<Answers<ReturnType<typeof roughAsked>>>,
): Promise<boolean> {
  const [l] = read.rough ?? [];
  if (!l) return false;
  const nums = read.numbers ?? [];
  const sources = sourcesOf(nums);
  const aside: Aside = {
    name: l.name,
    quantity: l.quantity,
    unit: l.unit,
    per100: Object.fromEntries(
      nums.flatMap((v) => (v.num === null ? [] : [[v.field, String(Number(v.num))]])),
    ),
    ...(sources ? { sources } : {}),
    itemId: l.itemId,
    confidence: l.confidence,
  };
  await w.dropLater(entryLineValues, eq(entryLineValues.lineId, l.id));
  await w.dropLater(entryLines, eq(entryLines.id, l.id));
  await w.dropLater(entryValues, roughValues(id));
  await w.addLater(entryValues, [
    { entryId: id, field: ASIDE_FIELD, text: JSON.stringify(aside) },
    ...(l.label || !l.name ? [] : [{ entryId: id, field: "label", text: l.name }]),
  ]);
  await w.changeLater(entries, eq(entries.id, id), { itemId: null, confidence: "1" });
  return true;
}

/** The saved meal a stored `aside` names, as its text has it: read by SQL, a text that is not one is none. */
const namedMeal = sql`substring(${entryValues.text} from ${'"itemId":"([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})"'})::uuid`;

/**
 * What `takeBack` looks at, to be asked with a verb's own read: the line set aside, the entry's name,
 * and the saved meal it came from, if that is still there; joined into another since, the kept one
 * (PA-36 of W-286): a later join of that one moved the mark on with it. Most entries have none.
 */
export function asideAsked({ db, owner }: Writer, id: string) {
  const into = db
    .select({ id: catalogValues.refItemId })
    .from(catalogValues)
    .innerJoin(catalogItems, eq(catalogItems.id, catalogValues.itemId))
    .where(
      and(
        ownedBy(catalogValues, owner),
        eq(catalogValues.itemId, namedMeal),
        eq(catalogValues.field, MERGED_INTO),
        isNotNull(catalogItems.archivedAt),
      ),
    );
  return db
    .select({ text: entryValues.text, label: label.text, meal: catalogItems.id })
    .from(entryValues)
    .leftJoin(label, itsLabel(owner, id))
    .leftJoin(
      catalogItems,
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.id, sql`coalesce((${into}), ${namedMeal})`),
        // an ingrediente since (`food/turn.ts`): no pasto names it
        inArray(catalogItems.catalog, madeOf("food")),
      ),
    )
    .where(and(ownedBy(entryValues, owner), valueAt(id, ASIDE_FIELD)));
}

/**
 * The line set aside back on its entry, at the place `at`, with the verb's other writes; `read`: what
 * it read of it (`asideAsked`). False when none is.
 */
export async function takeBack(
  w: Writer,
  id: string,
  at: number,
  [read]: Awaited<ReturnType<typeof asideAsked>>,
): Promise<boolean> {
  const a = asideOf(read?.text);
  if (!read || !a) return false;
  const line = {
    id: crypto.randomUUID(),
    entryId: id,
    position: at,
    // renamed since: it is that name's
    name: (at === 0 && read.label) || a.name,
    quantity: a.quantity,
    unit: a.unit,
  };
  await w.addLater(entryLines, [line]);
  await w.addLater(entryLineValues, numberRows(line.id, a.per100, a.sources));
  await w.dropLater(entryValues, roughValues(id));
  await w.addLater(entryValues, [{ entryId: id, field: "estimated", bool: true }]);
  // alone again, it is the saved meal's it came from
  await w.changeLater(entries, eq(entries.id, id), {
    confidence: a.confidence,
    ...(at === 0 && read.meal ? { itemId: read.meal } : {}),
  });
  return true;
}

/** The numbers set aside put back as a line beside the foods, by hand; undefined when none is. */
export const putBackAsideVerb = defineVerb({
  name: "putBackAside",
  input: z.object({ id: z.string() }),
  write: async (w, { id }): Promise<true | undefined> => {
    const read = await w.underLock({
      entry: entryAsked(w.db, w.owner, id),
      aside: asideAsked(w, id),
      last: lastAsked(w, id),
    });
    if (!read.entry.length) return undefined;
    const at = await nextPosition(w, id, read.last);
    return (await takeBack(w, id, at, read.aside)) || undefined;
  },
});

export const putBackAside = (db: Db, owner: Owner, id: string) =>
  call(db, owner, putBackAsideVerb, { id });
