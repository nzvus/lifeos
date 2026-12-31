/**
 * core/entries/lines.ts — a composite entry's lines (a meal's foods) changed where they show
 * (his §261: «come nell'elenco»): one more, one taken out, another brand, another quantity; each
 * with its snapshot per 100 (ADR-0007), only this entry changing. Each a verb through the door
 * (PAT-24), its writes through the Writer.
 */
import { and, eq, inArray } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { entryLines, entryLineValues } from "../db/schema";
import { keepDrift } from "../catalog/keep-past";
import { isKept } from "../food/kept-line";
import { ownedBy, type Owner } from "../identity/owner";
import { isEaten } from "../kinds";
import { keepRepeat } from "../plans/stands-for";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import { nextPosition, setAside, takeBack } from "./aside";
import type { CheckedLine } from "./check";
import { checkedLine, type Line } from "./inputs";
import { numberRows } from "./line-sources";
import { lockedRow } from "./values";

const LINE_MAX = 5000;

/** An entry's lines gone, their snapshot first, by name: the cascade would take it unrecorded (no undo). */
export async function dropLines(w: Writer, id: string) {
  const lines = w.db
    .select({ id: entryLines.id })
    .from(entryLines)
    .where(and(ownedBy(entryLines, w.owner), eq(entryLines.entryId, id)));
  await w.drop(entryLineValues, inArray(entryLineValues.lineId, lines));
  await w.drop(entryLines, eq(entryLines.entryId, id));
}

/** A line's numbers to write: one planned is of its food, whatever it kept once eaten. */
const ownRows = (
  l: { itemId: string | null; per100: Record<string, string> },
  eaten: boolean,
) =>
  eaten || l.itemId === null
    ? l.per100
    : Object.fromEntries(Object.entries(l.per100).filter(([f]) => !isKept(f)));

/**
 * Lines with the numbers to write: what each keeps of its food whose marche differ, once eaten
 * (`keep-past.ts`). Reads: before a verb's writes wait.
 */
export async function ownLines<L extends Line>(
  w: Writer,
  lines: readonly L[],
  eaten: boolean,
  /** The entry they go on, when it is there already. */
  entry?: string,
): Promise<L[]> {
  const kept = eaten ? await keepDrift(w, lines, entry ? { entry } : undefined) : [];
  return lines.map((l, i) => ({ ...l, per100: { ...ownRows(l, eaten), ...kept[i] } }));
}

/** Lines as rows of `entry_lines`, from the place `from`. */
const lineRows = (id: string, lines: readonly Line[], from: number) =>
  lines.map((l, i) => ({
    entryId: id,
    position: from + i,
    itemId: l.itemId,
    productId: l.productId,
    formatId: l.formatId ?? null,
    name: l.name,
    quantity: l.quantity,
    unit: l.unit,
  }));

/**
 * An entry's lines (`ownLines`) and their snapshot, sent with the verb's other writes (`addLater`);
 * their ids. `from`, `given`: as `writeLines` has them.
 */
export async function linesLater(
  w: Writer,
  id: string,
  lines: readonly Line[],
  from = 0,
  given: string | null = null,
): Promise<string[]> {
  const rows = lineRows(id, lines, from).map((r) => ({
    ...r,
    id: given ?? crypto.randomUUID(),
  }));
  await w.addLater(entryLines, rows);
  await w.addLater(
    entryLineValues,
    rows.flatMap((r, i) => numberRows(r.id, lines[i]!.per100, lines[i]!.sources)),
  );
  return rows.map((r) => r.id);
}

/** A composite's lines and their snapshot, through the verb's Writer; their ids. */
export async function writeLines(
  w: Writer,
  id: string,
  lines: readonly Line[],
  /** Its entry is done: only then a line keeps what it reads of its food (`keep-past.ts`). */
  eaten: boolean,
  /** Where the first goes: 0 for a whole set, after the last for one more (his §261). */
  from = 0,
  /** The one line's id, when the screen made it (ADR-0070). */
  given: string | null = null,
): Promise<string[]> {
  if (lines.length === 0) return [];
  const own = await ownLines(w, lines, eaten, id);
  const made = await linesLater(w, id, own, from, given);
  await w.send();
  return made;
}

/**
 * One more line on a live eaten entry, where it shows (his §261: «come nell'elenco»), with the
 * values its food has now (a new line's snapshot, ADR-0007); only this entry changes. Answers the
 * new line's id; undefined when not his or not eaten. A food added to a rough food takes its place:
 * the typed line is set aside (`aside.ts`, W-56). Asked again with the id it was given (its answer
 * lost on the way, ADR-0070), the line is there already: stored once.
 */
export const addEntryLineVerb = defineVerb({
  name: "addEntryLine",
  input: z.object({ id: z.string(), line: checkedLine }),
  write: async (w, { id, line }, given) => {
    if (!(Number(line.quantity) > 0) || Number(line.quantity) > LINE_MAX)
      return undefined;
    const row = await lockedRow(w.db, w.owner, id);
    if (!row || !isEaten(row.kind)) return undefined;
    if (given && (await lineOn(w, id, given))) return given;
    await keepRepeat(w, id);
    if (line.itemId !== null) await setAside(w, id);
    const at = await nextPosition(w, id);
    const [made] = await writeLines(w, id, [line], row.status === "done", at, given);
    return made;
  },
});

/** Whether an entry has this line. */
async function lineOn(w: Writer, id: string, lineId: string): Promise<boolean> {
  const rows = await w.db
    .select({ id: entryLines.id })
    .from(entryLines)
    .where(
      and(
        ownedBy(entryLines, w.owner),
        eq(entryLines.entryId, id),
        eq(entryLines.id, lineId),
      ),
    );
  return rows.length > 0;
}

export function addEntryLine(
  db: Db,
  owner: Owner,
  id: string,
  line: CheckedLine,
  /** The new line's id, when the screen made it (ADR-0070). */
  given?: string,
): Promise<string | undefined> {
  return call(db, owner, addEntryLineVerb, { id, line }, undefined, given);
}

/** One line of a live eaten entry, its entry locked: the line's filter and the status, or undefined. */
async function lockedLine(db: Db, owner: Owner, id: string, lineId: string) {
  const row = await lockedRow(db, owner, id);
  if (!row || !isEaten(row.kind)) return undefined;
  const where = and(
    ownedBy(entryLines, owner),
    eq(entryLines.entryId, id),
    eq(entryLines.id, lineId),
  )!;
  return { where, eaten: row.status === "done" };
}

/**
 * A line of a live eaten entry, its entry locked, with its snapshot per 100 (ADR-0007), and the
 * filters to take both away; undefined when not his or not eaten. Reads only.
 */
async function lineAndSnapshot(db: Db, owner: Owner, id: string, lineId: string) {
  const at = await lockedLine(db, owner, id, lineId);
  if (!at) return undefined;
  const { where } = at;
  const [l] = await db.select().from(entryLines).where(where);
  if (!l) return undefined;
  const values = and(
    ownedBy(entryLineValues, owner),
    eq(entryLineValues.lineId, lineId),
  )!;
  const rows = await db
    .select({ field: entryLineValues.field, num: entryLineValues.num })
    .from(entryLineValues)
    .where(values);
  const per100 = Object.fromEntries(
    rows.flatMap((v) => (v.num === null ? [] : [[v.field, String(Number(v.num))]])),
  );
  return { l, ...at, values, per100 };
}

/**
 * A line taken out of a live eaten entry (his §261). Answers the line as it was, its own snapshot
 * included; undefined when nothing changed. The last food gone, the typed line it took the place of
 * is back (`aside.ts`).
 */
export const removeEntryLineVerb = defineVerb({
  name: "removeEntryLine",
  input: z.object({ id: z.string(), lineId: z.string() }),
  write: async (w, { id, lineId }): Promise<CheckedLine | undefined> => {
    const got = await lineAndSnapshot(w.db, w.owner, id, lineId);
    if (!got) return undefined;
    const { l, per100 } = got;
    await keepRepeat(w, id);
    await w.drop(entryLineValues, got.values);
    await w.drop(entryLines, got.where);
    const [left] = await w.db
      .select({ id: entryLines.id })
      .from(entryLines)
      .where(and(ownedBy(entryLines, w.owner), eq(entryLines.entryId, id)))
      .limit(1);
    if (!left) await takeBack(w, id);
    return {
      itemId: l.itemId,
      productId: l.productId,
      ...(l.formatId ? { formatId: l.formatId } : {}),
      name: l.name,
      quantity: String(Number(l.quantity)),
      unit: l.unit,
      per100,
    };
  },
});

export function removeEntryLine(
  db: Db,
  owner: Owner,
  id: string,
  lineId: string,
): Promise<CheckedLine | undefined> {
  return call(db, owner, removeEntryLineVerb, { id, lineId });
}

/** What a line is on its brand: its ids, name, unit and snapshot per 100 (ADR-0007). */
type LineBrand = {
  itemId: string;
  productId: string | null;
  formatId: string | null;
  name: string;
  unit: string;
  per100: Record<string, string>;
};

/**
 * A line of a live eaten entry moved to another brand and pack of the same food (Q-238 (a)): its
 * ids, name, unit and its whole snapshot replaced by `to`'s, its quantity and place kept; only
 * this entry changes. Answers what it was, for «Annulla» (the same call with it); undefined when
 * not his, not eaten, or `to` is another food.
 */
export const setEntryLineBrandVerb = defineVerb({
  name: "setEntryLineBrand",
  input: z.object({
    id: z.string(),
    lineId: z.string(),
    to: z.object({
      itemId: z.string(),
      productId: z.string().nullable(),
      formatId: z.string().nullable(),
      name: z.string(),
      unit: z.string(),
      per100: z.record(z.string(), z.string()),
    }),
  }),
  write: async (w, { id, lineId, to }): Promise<LineBrand | undefined> => {
    const got = await lineAndSnapshot(w.db, w.owner, id, lineId);
    if (!got || got.l.itemId !== to.itemId) return undefined;
    const { l, per100 } = got;
    const { productId, formatId, name, unit } = to;
    const [kept] = got.eaten ? await keepDrift(w, [to], { entry: id, off: l }) : [];
    await w.drop(entryLineValues, got.values);
    await w.changeLater(entryLines, got.where, { productId, formatId, name, unit });
    await w.addLater(
      entryLineValues,
      Object.entries({ ...ownRows(to, got.eaten), ...kept }).map(([field, num]) => ({
        lineId,
        field,
        num,
      })),
    );
    return {
      itemId: to.itemId,
      productId: l.productId,
      formatId: l.formatId,
      name: l.name,
      unit: l.unit,
      per100,
    };
  },
});

export function setEntryLineBrand(
  db: Db,
  owner: Owner,
  id: string,
  lineId: string,
  to: LineBrand,
): Promise<LineBrand | undefined> {
  return call(db, owner, setEntryLineBrandVerb, { id, lineId, to });
}

/**
 * One line's quantity of a live eaten entry changed where it shows (his §261: «modificare le
 * quantità degli ingredienti anche nella timeline… come nell'elenco»): only this entry, its
 * snapshot kept (ADR-0007, FD-93) — the meal it came from does not change. 0 < quantity ≤ 5000.
 * Answers the quantity it had, for «Annulla»; undefined when nothing changed.
 */
export const setEntryLineQuantityVerb = defineVerb({
  name: "setEntryLineQuantity",
  input: z.object({ id: z.string(), lineId: z.string(), quantity: z.number() }),
  write: async (w, { id, lineId, quantity }) => {
    if (!(quantity > 0) || quantity > LINE_MAX) return undefined;
    const where = (await lockedLine(w.db, w.owner, id, lineId))?.where;
    if (!where) return undefined;
    const [was] = await w.db
      .select({ q: entryLines.quantity })
      .from(entryLines)
      .where(where);
    if (!was) return undefined;
    await w.change(entryLines, where, { quantity: String(+quantity.toFixed(2)) });
    return String(Number(was.q));
  },
});

export async function setEntryLineQuantity(
  db: Db,
  owner: Owner,
  id: string,
  lineId: string,
  quantity: number,
): Promise<string | undefined> {
  // not a number: nothing changes, as before the door (the verb refuses it)
  if (!(quantity > 0) || quantity > LINE_MAX) return undefined;
  return call(db, owner, setEntryLineQuantityVerb, { id, lineId, quantity });
}
