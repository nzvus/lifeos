/**
 * core/entries/values.ts — one value of a live entry changed where it shows (his §311, PAT-13;
 * Q-386 (a)): a number, a yes/no, a choice, each checked against the registry, under a row lock,
 * answering the value it had for «Annulla».
 */
import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "../db/db";
import { entries, entryValues } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { kindRegistry } from "../kinds";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** A live entry's type, its row locked for the change that follows; undefined when not his. */
export async function lockedKind(tx: Tx, owner: Owner, id: string) {
  const [row] = await tx
    .select({ kind: entries.kind })
    .from(entries)
    .where(and(ownedBy(entries, owner), eq(entries.id, id), isNull(entries.deletedAt)))
    .for("update");
  return row?.kind;
}

/**
 * One number of a live entry replaced (null: removed) when its type `fits`, under a row lock.
 * Answers the value it had (null: none), for «Annulla»; undefined when nothing changed.
 */
export async function replaceNum(
  db: Db,
  owner: Owner,
  id: string,
  field: string,
  fits: (kind: string) => boolean,
  num: number | null,
): Promise<string | null | undefined> {
  const was = await replaceValue(
    db,
    owner,
    id,
    field,
    fits,
    num === null ? null : { num: String(num) },
  );
  return was === undefined ? undefined : (was?.num ?? null);
}

/**
 * One value of a live entry replaced (null: removed) when its type `fits`, under a row lock:
 * the stored row it had (null: none), for «Annulla»; undefined when nothing changed.
 */
async function replaceValue(
  db: Db,
  owner: Owner,
  id: string,
  field: string,
  fits: (kind: string) => boolean,
  set: { num: string } | { text: string } | { bool: boolean } | null,
): Promise<
  { num: string | null; text: string | null; bool: boolean | null } | null | undefined
> {
  return db.transaction(async (tx) => {
    const kind = await lockedKind(tx, owner, id);
    if (!kind || !fits(kind)) return undefined;
    const where = and(
      ownedBy(entryValues, owner),
      eq(entryValues.entryId, id),
      eq(entryValues.field, field),
    );
    const [was] = await tx
      .select({ num: entryValues.num, text: entryValues.text, bool: entryValues.bool })
      .from(entryValues)
      .where(where);
    await tx.delete(entryValues).where(where);
    if (set !== null)
      await tx
        .insert(entryValues)
        .values({ userId: owner.id, entryId: id, field, ...set });
    return was ?? null;
  });
}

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
export async function setEntryNum(
  db: Db,
  owner: Owner,
  id: string,
  field: string,
  value: number | null,
): Promise<number | null | undefined> {
  const fits = (kind: string) => {
    const f = fieldOf(kind, field);
    if (!f || (f.type !== "integer" && f.type !== "number" && f.type !== "scale"))
      return false;
    // null takes it away: «Annulla» of a first save (Q-387 (a)), never a field it must have
    if (value === null) return !f.required;
    if (!Number.isFinite(value) || (f.type !== "number" && !Number.isInteger(value)))
      return false;
    // a scale goes from 1 to its top (a come stai's umore, 1…5)
    if (f.type === "scale") return value >= 1 && value <= (f.scale ?? 0);
    return !(
      (f.min !== undefined && value < f.min) ||
      (f.max !== undefined && value > f.max)
    );
  };
  const was = await replaceNum(db, owner, id, field, fits, value);
  return was === undefined ? undefined : was === null ? null : Number(was);
}

/**
 * One yes/no or choice of a live entry changed on its tile (Q-51 (a), PAT-13; Q-386 (a): the old
 * page's doors move into the box): the registry says the field is of that type and the value one
 * of its choices; null takes it away. Answers the value it had (null: none) for «Annulla»,
 * undefined when nothing changed.
 */
export async function setEntryChoice(
  db: Db,
  owner: Owner,
  id: string,
  field: string,
  value: string | boolean | null,
): Promise<string | boolean | null | undefined> {
  const fits = (kind: string) => {
    const f = fieldOf(kind, field);
    if (f?.type === "boolean") return value === null || typeof value === "boolean";
    if (f?.type === "choice")
      return (
        value === null || (typeof value === "string" && !!f.choices?.includes(value))
      );
    return false;
  };
  const was = await replaceValue(
    db,
    owner,
    id,
    field,
    fits,
    value === null
      ? null
      : typeof value === "boolean"
        ? { bool: value }
        : { text: value },
  );
  return was === undefined ? undefined : (was?.bool ?? was?.text ?? null);
}
