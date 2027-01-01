/**
 * core/entries/lines.ts — a composite entry's lines (a meal's foods) changed where they show
 * (his §261: «come nell'elenco»): one more, one taken out, another brand, another quantity; each
 * with its snapshot per 100 (ADR-0007), only this entry changing. Each a verb through the door
 * (PAT-24), its writes through the Writer.
 */
import { and, eq, ne, sql, type SQL } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { entryLines, entryLineValues } from "../db/schema";
import { driftAsked, keepDrift, type OnEntry } from "../catalog/keep-past";
import { isKept } from "../food/kept-line";
import { ownedBy, type Owner } from "../identity/owner";
import { isEaten } from "../kinds";
import { keepRepeat, repeatAsked } from "../plans/stands-for";
import { call, defineVerb } from "../verbs/door";
import type { Writer } from "../verbs/writer";
import {
  ASIDE_FIELD,
  lastAsked,
  nextPosition,
  roughAsked,
  setAside,
  takeBack,
} from "./aside";
import type { CheckedLine } from "./check";
import { checkedLine, type Line } from "./inputs";
import { numberRows } from "./line-sources";
import { entryAsked } from "./values";

const LINE_MAX = 5000;

/** These lines gone, their snapshot by name: the cascade would take it unrecorded (no undo). */
async function goneLater(w: Writer, which: SQL) {
  const its = and(ownedBy(entryLines, w.owner), which);
  await w.dropLater(
    entryLineValues,
    sql`${entryLineValues.lineId} in (select ${entryLines.id} from ${entryLines} where ${its})`,
  );
  await w.dropLater(entryLines, which);
}

/** An entry's lines gone, with the verb's other writes. */
export const dropLines = (w: Writer, id: string) =>
  goneLater(w, eq(entryLines.entryId, id));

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
 * (`keep-past.ts`). `read`: what the verb read of them (`driftAsked`), else read here, before its writes wait.
 */
export async function ownLines<L extends Line>(
  w: Writer,
  lines: readonly L[],
  eaten: boolean,
  on?: OnEntry,
  read?: Parameters<typeof keepDrift>[3],
): Promise<L[]> {
  const kept = eaten ? await keepDrift(w, lines, on, read) : [];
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
 * their ids. `from`: where the first goes, 0 for a whole set, after the last for one more (his §261);
 * `given`: the one line's id, when the screen made it (ADR-0070).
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
    const on = { entry: id };
    const read = await w.underLock({
      entry: entryAsked(w.db, w.owner, id),
      ...(given && { there: lineAsked(w, id, given) }),
      repeat: repeatAsked(w, id),
      rough: roughAsked(w, id),
      last: lastAsked(w, id),
      ...driftAsked(w, [line], on),
    });
    const [row] = read.entry;
    if (!row || !isEaten(row.kind)) return undefined;
    if (given && read.there?.length) return given;
    await keepRepeat(w, id, undefined, read.repeat);
    const own = await ownLines(w, [line], row.status === "done", on, read);
    // the line set aside leaves its place
    const aside = line.itemId !== null && read.rough.some((r) => r.field !== ASIDE_FIELD);
    if (aside) await setAside(w, id);
    const at = await nextPosition(w, id, aside ? undefined : read.last);
    const [made] = await linesLater(w, id, own, at, given);
    return made;
  },
});

/** A line of an entry. */
const thisLine = (id: string, lineId: string) =>
  and(eq(entryLines.entryId, id), eq(entryLines.id, lineId))!;
const lineAsked = (w: Writer, id: string, lineId: string) =>
  w.db
    .select()
    .from(entryLines)
    .where(and(ownedBy(entryLines, w.owner), thisLine(id, lineId)));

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

/** A line of an entry, its entry locked, with its snapshot per 100 (ADR-0007): asked. */
const snapshotAsked = (w: Writer, id: string, lineId: string) => ({
  entry: entryAsked(w.db, w.owner, id),
  line: lineAsked(w, id, lineId),
  values: w.db
    .select({ field: entryLineValues.field, num: entryLineValues.num })
    .from(entryLineValues)
    .where(and(ownedBy(entryLineValues, w.owner), eq(entryLineValues.lineId, lineId))),
});
type Found<F extends (...of: never[]) => Record<string, PromiseLike<unknown>>> = {
  [K in keyof ReturnType<F>]: Awaited<ReturnType<F>[K]>;
};

/** What `snapshotAsked` found; undefined when not his or not eaten. Pure. */
function snapshotOf({ entry: [row], line: [l], values }: Found<typeof snapshotAsked>) {
  if (!row || !isEaten(row.kind) || !l) return undefined;
  const per100 = Object.fromEntries(
    values.map((v) => [v.field, String(Number(v.num))] as const),
  );
  return { l, eaten: row.status === "done", per100 };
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
    const read = await w.underLock({
      ...snapshotAsked(w, id, lineId),
      repeat: repeatAsked(w, id),
      others: w.db
        .select({ id: entryLines.id })
        .from(entryLines)
        .where(
          and(
            ownedBy(entryLines, w.owner),
            eq(entryLines.entryId, id),
            ne(entryLines.id, lineId),
          ),
        )
        .limit(1),
      rough: roughAsked(w, id),
    });
    const got = snapshotOf(read);
    if (!got) return undefined;
    const { l, per100 } = got;
    await keepRepeat(w, id, undefined, read.repeat);
    await goneLater(w, thisLine(id, lineId));
    if (!read.others.length && read.rough.some((r) => r.field === ASIDE_FIELD)) {
      await w.send();
      await takeBack(w, id);
    }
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
    const read = await w.underLock({
      ...snapshotAsked(w, id, lineId),
      ...driftAsked(w, [to], { entry: id }),
    });
    const got = snapshotOf(read);
    if (!got || got.l.itemId !== to.itemId) return undefined;
    const { l, per100 } = got;
    const { productId, formatId, name, unit } = to;
    const on = { entry: id, off: l };
    const [kept] = got.eaten ? await keepDrift(w, [to], on, read) : [];
    await w.dropLater(entryLineValues, eq(entryLineValues.lineId, lineId));
    const set = { productId, formatId, name, unit };
    await w.changeLater(entryLines, thisLine(id, lineId), set);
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
    const {
      entry: [row],
      line: [was],
    } = await w.underLock({
      entry: entryAsked(w.db, w.owner, id),
      line: lineAsked(w, id, lineId),
    });
    if (!row || !isEaten(row.kind) || !was) return undefined;
    const to = { quantity: String(+quantity.toFixed(2)) };
    await w.changeLater(entryLines, thisLine(id, lineId), to);
    return String(Number(was.quantity));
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
