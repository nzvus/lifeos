/**
 * core/entries/trash.ts — an entry to the 30-day trash (`deleted_at`, schema.md) and back, a
 * session's exercises with it. Each a verb through the door (PAT-24), its writes through the
 * Writer; the time it is trashed at is in the input, so a command replays the same rows. One planned
 * by hand over a repeat takes that repeat out of the day with it (PL-44, `plans/stands-for.ts`).
 */
import { and, eq, inArray, isNotNull, isNull, not, or } from "drizzle-orm";
import * as z from "zod";
import type { Db } from "../db/db";
import { entries } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import { nameRepeats } from "../plans/stands-for";
import { call, defineVerb } from "../verbs/door";
import type { Change, Writer } from "../verbs/writer";
import { begun, holdWithParts } from "./begun";
import { time } from "./inputs";

/**
 * A session's exercises go with it, at the same instant, so restoring the
 * parent brings back exactly the children that left with it.
 */
async function trashChildren(w: Writer, parentIds: string[], at: Date) {
  await w.change(
    entries,
    and(inArray(entries.parentId, parentIds), isNull(entries.deletedAt))!,
    { deletedAt: at },
  );
}

/** Moves a live entry to the trash; false if there was none. */
export const trashEntryVerb = defineVerb({
  name: "trashEntry",
  input: z.object({ id: z.string(), at: time }),
  write: async (w, { id, at }) => {
    const rows = await w.change(
      entries,
      and(eq(entries.id, id), isNull(entries.deletedAt))!,
      { deletedAt: at },
    );
    if (rows.length > 0) await trashChildren(w, [id], at);
    await nameRepeats(w, rows);
    return rows.length > 0;
  },
});

export function trashEntry(
  db: Db,
  owner: Owner,
  id: string,
  /** The rows it wrote are added here (`call`'s `into`): a device's «Annulla» (acqua-local slice 8). */
  into?: Change[],
): Promise<boolean> {
  return call(db, owner, trashEntryVerb, { id, at: new Date() }, into);
}

/**
 * «Togli i previsti»: of these entries, those still planned go to the trash; answers which did. A
 * session begun, planned until it is finished, stays with its sets (`begun.ts`).
 */
export const trashPlannedVerb = defineVerb({
  name: "trashPlanned",
  input: z.object({ ids: z.array(z.string()), at: time }),
  write: async (w, { ids, at }) => {
    if (ids.length === 0) return [];
    await holdWithParts(w, inArray(entries.id, ids));
    const rows = await w.change(
      entries,
      and(
        inArray(entries.id, ids),
        eq(entries.status, "planned"),
        not(begun),
        isNull(entries.deletedAt),
      )!,
      { deletedAt: at },
    );
    const gone = rows.map((r) => r.id);
    if (gone.length > 0) await trashChildren(w, gone, at);
    await nameRepeats(w, rows);
    return gone;
  },
});

export async function trashPlanned(
  db: Db,
  owner: Owner,
  ids: readonly string[],
): Promise<string[]> {
  if (ids.length === 0) return [];
  return call(db, owner, trashPlannedVerb, { ids, at: new Date() });
}

/** Brings an entry back from the trash, with the children trashed with it; false if it was not there. */
export const restoreEntryVerb = defineVerb({
  name: "restoreEntry",
  input: z.object({ id: z.string() }),
  write: async (w, { id }) => {
    const [row] = await w.db
      .select({ deletedAt: entries.deletedAt })
      .from(entries)
      .where(
        and(ownedBy(entries, w.owner), eq(entries.id, id), isNotNull(entries.deletedAt)),
      );
    if (!row?.deletedAt) return false;
    await w.change(
      entries,
      and(
        eq(entries.deletedAt, row.deletedAt),
        or(eq(entries.id, id), eq(entries.parentId, id)),
      )!,
      { deletedAt: null },
    );
    return true;
  },
});

export function restoreEntry(db: Db, owner: Owner, id: string): Promise<boolean> {
  return call(db, owner, restoreEntryVerb, { id });
}
