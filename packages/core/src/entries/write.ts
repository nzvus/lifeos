/**
 * core/entries/write.ts — the entries repository's writes. An entry and its
 * values go in one transaction, owned by the owner (ADR-0057): a half-made
 * entry never shows on a day. Every change is `ownedBy` the owner: another
 * person's id changes nothing and reads as "not found" (null / false).
 * Removing moves to the 30-day trash (`deleted_at`, schema.md); restoring
 * brings it back as it was.
 *
 * Each write is a verb through the door (PAT-24, ADR-0070), in a file by its job — the state
 * (`status.ts`), the times (`times.ts`), the trash (`trash.ts`), the lines (`lines.ts`), one
 * value (`values.ts`) — re-exported here; the entry itself, whole, is here.
 */
import { and, eq, inArray, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { DEVICE } from "../band/said";
import type { Db } from "../db/db";
import { entries, entryLines, entryLineValues, entryValues } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import type { IsoDate } from "../engines/time";
import { call, defineVerb } from "../verbs/door";
import type { Change } from "../verbs/writer";
import { NOTE_MAX, type CheckedEntry } from "./check";
import { readTiming } from "../account/timing";
import { deviceCount, putBeside } from "./beside";
import { checkedEntry, time } from "./inputs";
import { writeLines } from "./lines";
import { stateAt, TIMING_DEFAULTS } from "./timing";

export { lockedKind, setEntryChoice, setEntryNum, setEntryServings } from "./values";
export { setEntryStatus, swapPlannedStart, type Status } from "./status";
export { moveEntry, setEntryEnd, setEntryTime } from "./times";
export { restoreEntry, trashEntry, trashPlanned } from "./trash";
export {
  addEntryLine,
  removeEntryLine,
  setEntryLineBrand,
  setEntryLineQuantity,
  type LineBrand,
} from "./lines";

/**
 * The time decides the state (MOD-15 as amended, reframe §11; his 15 and 20 Nov): after now + the
 * slack an entry is planned, at now or before it is done, whatever the form said. Skipped is kept.
 */
export function statusAt<S extends "planned" | "done" | "skipped">(
  status: S,
  startAt: Date | null | undefined,
  now: Date = new Date(),
  slackMin: number = TIMING_DEFAULTS.slackMin,
): "planned" | "done" | "skipped" {
  return stateAt(status, startAt, slackMin, now);
}

/** An entry's values as rows of `entry_values`. */
const valueRows = (id: string, values: z.infer<typeof checkedEntry>["values"]) =>
  values.map((v) => ({
    entryId: id,
    field: v.field,
    num: v.num ?? null,
    text: v.text ?? null,
    bool: v.bool ?? null,
  }));

/**
 * Writes an entry as it is given — its state already judged by the time (`createEntry`) — with
 * its values, lines and their snapshot; its id (the one it was given, ADR-0070, else a new one).
 */
export const createEntryVerb = defineVerb({
  name: "createEntry",
  input: checkedEntry,
  write: async (w, e, given) => {
    const [row] = await w.add(entries, [
      {
        ...(given ? { id: given } : {}),
        kind: e.kind,
        day: e.day,
        status: e.status,
        startAt: e.startAt,
        endAt: e.endAt,
        note: e.note,
        itemId: e.itemId ?? null,
        confidence: e.confidence ?? "1",
        blockId: e.blockId ?? null,
        source: e.blockId ? "template" : "typed",
      },
    ]);
    const id = row!.id;
    await w.add(entryValues, valueRows(id, e.values));
    await writeLines(w, id, e.lines ?? []);
    return id;
  },
});

/** Writes a checked entry with its lines and their snapshot, its state judged at `now`; its id. */
export async function createEntry(
  db: Db,
  owner: Owner,
  e: CheckedEntry,
  now: Date = new Date(),
  /** The rows it wrote are added here (`call`'s `into`). */
  into?: Change[],
): Promise<string> {
  // An entry a ritmo writes (blockId) keeps its planned: only what he typed takes its state from
  // the time.
  const status = e.blockId
    ? e.status
    : statusAt(e.status, e.startAt, now, (await readTiming(db, owner)).slackMin);
  return call(db, owner, createEntryVerb, { ...e, status }, into);
}

/**
 * An entry with no object gets one (a meal of foods saved as a meal, as «Salva anche come
 * pasto» does on the composer): only when it has none; false when not his or already held.
 */
export const linkEntryItemVerb = defineVerb({
  name: "linkEntryItem",
  input: z.object({ id: z.string(), itemId: z.string() }),
  write: async (w, { id, itemId }) => {
    const rows = await w.change(
      entries,
      and(eq(entries.id, id), isNull(entries.itemId), isNull(entries.deletedAt))!,
      { itemId },
    );
    return rows.length === 1;
  },
});

export function linkEntryItem(
  db: Db,
  owner: Owner,
  id: string,
  itemId: string,
): Promise<boolean> {
  return call(db, owner, linkEntryItemVerb, { id, itemId });
}

/**
 * The day's reading of a running total (steps, BD-40) at `at`, if any: its live done entry at
 * that very minute, or — `at` null — the closing one, with no hour. A reading is the count at
 * its minute: a new count for the same minute replaces it (two taps in one minute would be
 * two readings with no order between them); a count at another minute is a reading of its
 * own, never a replacement (ACT-19).
 */
export async function readingOf(
  db: Db,
  owner: Owner,
  kind: string,
  day: IsoDate,
  at: Date | null,
): Promise<string | null> {
  const [row] = await db
    .select({ id: entries.id })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.kind, kind),
        eq(entries.day, day),
        eq(entries.status, "done"),
        at ? eq(entries.startAt, at) : isNull(entries.startAt),
        isNull(entries.deletedAt),
        // a device's day is not a reading of the user's: a typed count goes beside it (BD-40)
        ne(entries.source, DEVICE),
      ),
    )
    .limit(1);
  return row?.id ?? null;
}

/**
 * A live entry's note typed in its band (PAT-13; Q-387 (a): the old page's last doors move into the
 * box). Trimmed; "" takes it away; longer than `NOTE_MAX` refused. Answers the note it had ("" for
 * none), for «Annulla»; undefined when nothing changed (not his, no such entry, too long).
 */
export const setEntryNoteVerb = defineVerb({
  name: "setEntryNote",
  input: z.object({ id: z.string(), note: z.string() }),
  write: async (w, { id, note }) => {
    const text = note.trim();
    if (text.length > NOTE_MAX) return undefined;
    const [row] = await w.db
      .select({ note: entries.note })
      .from(entries)
      .where(
        and(ownedBy(entries, w.owner), eq(entries.id, id), isNull(entries.deletedAt)),
      )
      .for("update");
    if (!row) return undefined;
    await w.change(entries, eq(entries.id, id), { note: text });
    return row.note;
  },
});

export async function setEntryNote(
  db: Db,
  owner: Owner,
  id: string,
  note: string,
): Promise<string | undefined> {
  if (note.trim().length > NOTE_MAX) return undefined;
  return call(db, owner, setEntryNoteVerb, { id, note });
}

/**
 * Changes a live entry from its sheet or its composer, its state already judged by the time
 * (`updateEntry`): the entry's own columns; the values of `managed` fields only (a field the
 * form does not show keeps its value); and, when `e.lines` is given, its lines, written again
 * with the snapshot they carry (an old line keeps its own, ADR-0007). False when there is no
 * such live entry for this owner.
 */
export const updateEntryVerb = defineVerb({
  name: "updateEntry",
  input: z.object({
    id: z.string(),
    e: checkedEntry,
    managed: z.array(z.string()),
    /** When it was typed (`beside.ts`). */
    now: time.optional(),
  }),
  write: async (w, { id, e, managed: all, now }, given) => {
    // a day a device counts keeps its count, its day and its hours: a count typed on its sheet
    // is a reading beside it; the sheet's other values are the user's, on the row
    const device = await deviceCount(w, id);
    const managed = device ? all.filter((f) => f !== device.field) : all;
    if (device && all.includes(device.field)) {
      const typed = e.values.find((v) => v.field === device.field)?.num;
      if (typed !== undefined && Number(typed) !== device.num)
        await putBeside(w, device, Number(typed), now ?? new Date(), given);
    }
    const done = await w.change(
      entries,
      and(eq(entries.id, id), isNull(entries.deletedAt))!,
      device
        ? { note: e.note }
        : {
            day: e.day,
            status: e.status,
            startAt: e.startAt,
            endAt: e.endAt,
            note: e.note,
            ...(e.itemId !== undefined ? { itemId: e.itemId } : {}),
            ...(e.confidence !== undefined ? { confidence: e.confidence } : {}),
          },
    );
    if (done.length === 0) return false;
    if (managed.length > 0)
      await w.drop(
        entryValues,
        and(eq(entryValues.entryId, id), inArray(entryValues.field, managed))!,
      );
    await w.add(
      entryValues,
      valueRows(
        id,
        e.values.filter((v) => managed.includes(v.field)),
      ),
    );
    if (e.lines !== undefined) {
      // the snapshot first, by name: the lines' cascade would take it unrecorded (no undo)
      const lines = w.db
        .select({ id: entryLines.id })
        .from(entryLines)
        .where(and(ownedBy(entryLines, w.owner), eq(entryLines.entryId, id)));
      await w.drop(entryLineValues, inArray(entryLineValues.lineId, lines));
      await w.drop(entryLines, eq(entryLines.entryId, id));
      await writeLines(w, id, e.lines);
    }
    return true;
  },
});

export async function updateEntry(
  db: Db,
  owner: Owner,
  id: string,
  e: CheckedEntry,
  managed: readonly string[],
): Promise<boolean> {
  const { slackMin } = await readTiming(db, owner);
  const status = statusAt(e.status, e.startAt, undefined, slackMin);
  return call(db, owner, updateEntryVerb, {
    id,
    e: { ...e, status },
    managed: [...managed],
    now: new Date(),
  });
}
