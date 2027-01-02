/**
 * core/entries/values.ts — one value of a live entry changed where it shows (his §311, PAT-13;
 * Q-386 (a)): a number, a yes/no, a choice, a meal's servings, each checked against the
 * registry, under a row lock, answering the value it had for «Annulla». Each a verb through the
 * door (PAT-24), its writes through the Writer.
 */
import { and, eq, isNull } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { entries, entryValues } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";
import { saidThen } from "../plans/repeat-kind";
import { call, defineVerb } from "../verbs/door";
import type { Change, Writer } from "../verbs/writer";
import { deviceField, putBeside } from "./beside";
import { time } from "./inputs";
import { saidNow } from "./said";

/**
 * A live entry's own row, locked for the change; none when not his. Asked with other tables only through
 * `underLock`, and first there: a command that wrote this row and not yet its line is waited for, then
 * that line, which the read's picture of the other tables did not see, makes the verb run again (W-287).
 */
export const entryAsked = (db: Pick<Db, "select">, owner: Owner, id: string) =>
  db
    .select({
      kind: entries.kind,
      day: entries.day,
      source: entries.source,
      status: entries.status,
      startAt: entries.startAt,
      endAt: entries.endAt,
      blockId: entries.blockId,
    })
    .from(entries)
    .where(and(ownedBy(entries, owner), eq(entries.id, id), isNull(entries.deletedAt)))
    .for("update");
/** The same by itself; undefined when not his. */
export const lockedRow = async (db: Db, owner: Owner, id: string) =>
  (await entryAsked(db, owner, id))[0];
/** Its type alone. */
export async function lockedKind(db: Db, owner: Owner, id: string) {
  return (await lockedRow(db, owner, id))?.kind;
}

/**
 * One number of a live entry replaced (null: removed) when its type `fits`, under a row lock,
 * through the verb's Writer. Answers the value it had (null: none), for «Annulla»; undefined
 * when nothing changed.
 */
async function replaceNum(
  w: Writer,
  id: string,
  field: string,
  fits: (kind: string, status: string) => boolean,
  num: number | null,
  beside?: Beside,
): Promise<string | null | undefined> {
  const was = await replaceValue(
    w,
    id,
    field,
    fits,
    num === null ? null : { num: String(num) },
    beside,
  );
  return was === undefined ? undefined : (was?.num ?? null);
}

/** What is written in place of a count a device keeps; undefined: it is not taken away. */
type Beside = ((day: string, kind: string) => Promise<void>) | undefined;

/**
 * One value of a live entry replaced (null: removed) when its type `fits`, under a row lock:
 * the stored row it had (null: none), for «Annulla»; undefined when nothing changed.
 */
async function replaceValue(
  w: Writer,
  id: string,
  field: string,
  fits: (kind: string, status: string) => boolean,
  set: { num: string } | { text: string } | { bool: boolean } | null,
  beside?: Beside,
): Promise<
  { num: string | null; text: string | null; bool: boolean | null } | null | undefined
> {
  const row = await lockedRow(w.db, w.owner, id);
  if (!row || !fits(row.kind, row.status)) return undefined;
  const device = deviceField(row) === field;
  if (device && !beside) return undefined;
  const where = and(eq(entryValues.entryId, id), eq(entryValues.field, field))!;
  const [was] = await w.db
    .select({ num: entryValues.num, text: entryValues.text, bool: entryValues.bool })
    .from(entryValues)
    .where(and(ownedBy(entryValues, w.owner), where));
  if (device && beside) {
    await beside(row.day, row.kind);
    return was ?? null;
  }
  await w.drop(entryValues, where);
  if (set !== null) await w.add(entryValues, [{ entryId: id, field, ...set }]);
  return was ?? null;
}

/** Whether only the user can measure or say it: typed on a reminder, it is done (`said.ts`). */
const isAsked = (kind: string) => {
  const reg = kindRegistry();
  return reg.has(kind) && saidThen(reg.get(kind));
};

/** A built-in type's field, from the registry (never a type named here); undefined when none. */
function fieldOf(kind: string, field: string) {
  const reg = kindRegistry();
  return reg.has(kind) ? reg.get(kind).fields.find((x) => x.key === field) : undefined;
}

/**
 * One number of an entry changed where it shows (his 15 Nov «permetti di poter modificare le
 * quantità messe successivamente, e non solo aggiungerle»): a drink's ml from the water's box,
 * any entry's number or scale from its tile in the day (his §311, 29 Nov «la modifica dei valori»).
 * The field must be a number of the entry's built-in type and within its bounds (the registry,
 * never a type named here; his own trackers would pass their kinds). Answers the value it had,
 * for «Annulla» (null: it had none); undefined when nothing changed (not his, not that field, out of bounds).
 * `value` null takes the number away (the «Annulla» of a first save), unless the type requires it.
 */
export const setEntryNumVerb = defineVerb({
  name: "setEntryNum",
  input: z.object({
    id: z.string(),
    field: z.string(),
    value: z.number().nullable(),
    /** When it was typed: a count a device keeps is corrected at that moment (`beside.ts`). */
    now: time.optional(),
  }),
  write: async (w, { id, field, value, now }, given) => {
    let asked = false;
    const fits = (kind: string, status: string) => {
      asked = status === "planned" && isAsked(kind);
      const f = fieldOf(kind, field);
      if (!f || (f.type !== "integer" && f.type !== "number" && f.type !== "scale"))
        return false;
      // null takes it away: «Annulla» of a first save (Q-387 (a)), never a field it must have
      if (value === null) return !f.required;
      if (f.type !== "number" && !Number.isInteger(value)) return false;
      // a scale goes from 1 to its top (a come stai's umore, 1…5)
      if (f.type === "scale") return value >= 1 && value <= (f.scale ?? 0);
      return !(
        (f.min !== undefined && value < f.min) ||
        (f.max !== undefined && value > f.max)
      );
    };
    // the device's own count is not taken away: its row goes to the bin, or a count beside it
    const beside =
      value === null
        ? undefined
        : (day: string, kind: string) =>
            putBeside(w, { kind, day, field }, value, now ?? new Date(), given);
    const was = await replaceNum(w, id, field, fits, value, beside);
    if (was === null && value !== null && asked && now) await saidNow(w, id, now, field);
    return was === undefined ? undefined : was === null ? null : Number(was);
  },
});

export async function setEntryNum(
  db: Db,
  owner: Owner,
  id: string,
  field: string,
  value: number | null,
  /** The rows it wrote are added here (`call`'s `into`). */
  into?: Change[],
  now: Date = new Date(),
): Promise<number | null | undefined> {
  // not a number (NaN, ∞): nothing changes, as before the door (the verb refuses it)
  if (value !== null && !Number.isFinite(value)) return undefined;
  return call(db, owner, setEntryNumVerb, { id, field, value, now }, into);
}

/**
 * One yes/no or choice of a live entry changed on its tile (Q-51 (a), PAT-13; Q-386 (a): the old
 * page's doors move into the box): the registry says the field is of that type and the value one
 * of its choices; null takes it away. Answers the value it had (null: none) for «Annulla»,
 * undefined when nothing changed.
 */
export const setEntryChoiceVerb = defineVerb({
  name: "setEntryChoice",
  input: z.object({
    id: z.string(),
    field: z.string(),
    value: z.union([z.string(), z.boolean()]).nullable(),
    now: time.optional(),
  }),
  write: async (w, { id, field, value, now }) => {
    let asked = false;
    const fits = (kind: string, status: string) => {
      asked = status === "planned" && isAsked(kind);
      const f = fieldOf(kind, field);
      if (f?.type === "boolean") return value === null || typeof value === "boolean";
      if (f?.type === "choice")
        return (
          value === null || (typeof value === "string" && !!f.choices?.includes(value))
        );
      return false;
    };
    const was = await replaceValue(
      w,
      id,
      field,
      fits,
      value === null
        ? null
        : typeof value === "boolean"
          ? { bool: value }
          : { text: value },
    );
    if (was === null && value !== null && asked && now) await saidNow(w, id, now, field);
    return was === undefined ? undefined : (was?.bool ?? was?.text ?? null);
  },
});

export function setEntryChoice(
  db: Db,
  owner: Owner,
  id: string,
  field: string,
  value: string | boolean | null,
  now: Date = new Date(),
): Promise<string | boolean | null | undefined> {
  return call(db, owner, setEntryChoiceVerb, { id, field, value, now });
}

/** The kinds whose servings multiply their lines (builtins: meal, intake). */
const SERVED = new Set(["meal", "intake"]);
const SERVINGS_MAX = 20;

/**
 * The multiplier of a live meal or intake, as the day's −/+ sets it (ledger
 * FOOD-38, FOOD-47; v1's S-T10): 1 is stored as nothing. Answers the servings
 * it had before (null for 1), for Undo; undefined when there is no such live
 * meal or intake, or the number is not one (> 0, ≤ 20, the column's 4 decimals: grams on the
 * plate over the dish's, W-159).
 */
export const setEntryServingsVerb = defineVerb({
  name: "setEntryServings",
  input: z.object({ id: z.string(), servings: z.string() }),
  write: async (w, { id, servings }) => {
    if (!/^\d{1,2}(\.\d{1,4})?$/.test(servings)) return undefined;
    const n = Number(servings);
    if (!(n > 0) || n > SERVINGS_MAX) return undefined;
    const was = await replaceNum(
      w,
      id,
      "servings",
      (k) => SERVED.has(k),
      n === 1 ? null : n,
    );
    if (was === undefined) return undefined;
    return was != null && Number(was) !== 1 ? String(Number(was)) : null;
  },
});

export function setEntryServings(
  db: Db,
  owner: Owner,
  id: string,
  servings: string,
): Promise<string | null | undefined> {
  return call(db, owner, setEntryServingsVerb, { id, servings });
}
