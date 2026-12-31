/**
 * core/entries/status.ts — a live entry's state: planned ↔ done or skipped, with the tick's time
 * kept against the planned one (capture.md §4), and «tieni le 20:00» swapping them back. Each a
 * verb through the door (PAT-24), its writes through the Writer.
 */
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import * as z from "zod";
import { isTick, keepStatus, tickOf, type Tick } from "../catalog/keep-past";
import type { Db } from "../db/db";
import { entries, entryValues } from "../db/schema";
import type { IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { isoDay } from "../kinds/recurrence";
import { isEaten, kindRegistry } from "../kinds";
import { hasParts } from "../kinds/traits";
import { lengthToCome } from "../plans/own-length";
import { keepRepeat, manyADay } from "../plans/stands-for";
import { runMoved } from "../training/run";
import { call, defineVerb } from "../verbs/door";
import type { CheckedEntry } from "./check";
import { DAY_PART } from "./day-part";
import { time } from "./inputs";

/** The built-in kinds logged at one instant: «Fatto» moves them to the tick. */
const INSTANT = new Set(
  kindRegistry()
    .all.filter((k) => k.shape === "instant")
    .map((k) => k.key),
);

export type Status = CheckedEntry["status"] | "skipped";

/**
 * The planned time kept when «Fatto» moves an entry to the tick's time (ISO text); while
 * «tieni le 20:00» has put it back on the row, the tick's own is in `tickedStart`.
 */
export const PLANNED_START = "plannedStart";
const TICKED_START = "tickedStart";

const thisEntry = (id: string) => eq(entries.id, id);
const valueOf = (id: string, field: string) =>
  and(eq(entryValues.entryId, id), eq(entryValues.field, field))!;
/**
 * What an earlier plan left on an entry, gone once its page says it done at an hour typed there:
 * that hour is its planned one from then on, so back to planned it stays there (undo-1, PL-44).
 */
export const PAST_PLAN = [PLANNED_START, TICKED_START, DAY_PART];

/** Both times a tick can keep: gone with the tick. */
const keptStart = (id: string) =>
  and(
    eq(entryValues.entryId, id),
    inArray(entryValues.field, [PLANNED_START, TICKED_START]),
  )!;

/**
 * Planned ↔ done, or skipped; returns the status it had, or null if not
 * found. «Ora della spunta» (capture.md §4): with `tick`, a planned instant
 * entry of today ticked done takes the tick's time and keeps the planned one
 * in `plannedStart`; back to planned (Undo, «Ripristina») it gets it back.
 * One planned for a part of the day goes back to no hour (`day-part.ts`), but one given an hour of
 * its own to that: ticked where it is, it is for that hour, no more for the part. A night or a nap
 * for a part of the day, ticked, is just over: its blocco's length, ending at the tick (W-283); so is
 * a percorso. What was eaten keeps what its foods say as it is ticked (`keepStatus`). A run's set comes and goes with its tick (`training/run.ts`).
 * An entry marked `timeMode = fixed` (an appointment) keeps its time.
 */
export const setEntryStatusVerb = defineVerb({
  name: "setEntryStatus",
  input: z.object({
    id: z.string(),
    status: z.enum(["planned", "done", "skipped"]),
    tick: z.object({ at: time, today: isoDay }).optional(),
  }),
  write: async (w, { id, status, tick }): Promise<Status | null> => {
    const [before] = await w.db
      .select({
        status: entries.status,
        kind: entries.kind,
        day: entries.day,
        startAt: entries.startAt,
        endAt: entries.endAt,
        blockId: entries.blockId,
      })
      .from(entries)
      .where(and(ownedBy(entries, w.owner), thisEntry(id), isNull(entries.deletedAt)))
      .for("update");
    if (!before) return null;
    const ticks = isEaten(before.kind) && isTick(before.status, status);
    // a row at least, for what its lines keep
    const vals = await w.db
      .select({
        ...{ field: entryValues.field, text: entryValues.text },
        ...(ticks ? tickOf(w, id, status) : {}),
      })
      .from(sql`(select 1) as "one"`)
      .leftJoin(
        entryValues,
        and(
          ownedBy(entryValues, w.owner),
          eq(entryValues.entryId, id),
          inArray(entryValues.field, [PLANNED_START, "timeMode", DAY_PART]),
        ),
      );
    const kept = vals.find((v) => v.field === PLANNED_START)?.text ?? null;
    const fixed = vals.some((v) => v.field === "timeMode" && v.text === "fixed");
    let startAt: Date | null | undefined;
    let endAt: Date | null | undefined;
    // planned again by its hour or its sheet: the hour it has is the planned one, what an
    // earlier tick kept is past
    const past = before.status === "planned" && kept !== null;
    if (past && status !== "planned") await w.drop(entryValues, keptStart(id));
    if (
      tick &&
      status === "done" &&
      before.status === "planned" &&
      !fixed &&
      before.endAt === null &&
      before.day === tick.today &&
      INSTANT.has(before.kind)
    ) {
      // it stands for its repeat by the hour it leaves
      if (manyADay(before.kind)) await keepRepeat(w, id);
      startAt = tick.at;
      if (before.startAt)
        await w.add(
          entryValues,
          [{ entryId: id, field: PLANNED_START, text: before.startAt.toISOString() }],
          { orNothing: true },
        );
    } else if (
      status === "done" &&
      before.status === "planned" &&
      before.startAt &&
      vals.some((v) => v.field === DAY_PART)
    )
      await w.drop(entryValues, valueOf(id, DAY_PART));
    else if (
      tick &&
      status === "done" &&
      before.status === "planned" &&
      !before.startAt &&
      before.day === tick.today
    ) {
      // a night or a nap for a part of the day, ticked: just over, as long as its blocco says
      const its = await lengthToCome(w.db, w.owner, before);
      if (its)
        [startAt, endAt] = [new Date(tick.at.getTime() - its.minutes * 60_000), tick.at];
    } else if (
      status === "planned" &&
      kept !== null &&
      !past &&
      INSTANT.has(before.kind)
    ) {
      startAt = new Date(kept);
      await w.drop(entryValues, keptStart(id));
    } else if (
      status === "planned" &&
      before.status === "done" &&
      vals.some((v) => v.field === DAY_PART)
    )
      [startAt, endAt] = [null, null];
    if (ticks) await keepStatus(w, id, before.status, status, vals[0] as Tick);
    await w.changeLater(entries, thisEntry(id), {
      status,
      ...(startAt !== undefined ? { startAt } : {}),
      ...(endAt !== undefined ? { endAt } : {}),
    });
    if (
      hasParts(kindRegistry().get(before.kind)) &&
      status !== "skipped" &&
      status !== before.status
    ) {
      await w.send();
      await runMoved(w, id, status);
    }
    return before.status;
  },
});

export function setEntryStatus(
  db: Db,
  owner: Owner,
  id: string,
  status: Status,
  tick?: { at: Date; today: IsoDate },
): Promise<Status | null> {
  return call(db, owner, setEntryStatusVerb, { id, status, ...(tick ? { tick } : {}) });
}

/**
 * An entry ticked done keeps the planned time it moved from (`plannedStart`): this swaps the
 * two, so «tieni le 20:00» puts the planned time back while it stays done, and the same call
 * again undoes it (his 14 Nov: «al momento della conferma… poter decidere se effettivamente
 * sovrascrivere o meno»). Returns the time it now has (ISO), or null with nothing to swap.
 */
export const swapPlannedStartVerb = defineVerb({
  name: "swapPlannedStart",
  input: z.object({ id: z.string() }),
  write: async (w, { id }) => {
    const [row] = await w.db
      .select({ startAt: entries.startAt, status: entries.status })
      .from(entries)
      .where(and(ownedBy(entries, w.owner), thisEntry(id), isNull(entries.deletedAt)))
      .for("update");
    if (!row?.startAt || row.status !== "done") return null;
    const kept = await w.db
      .select({ field: entryValues.field, text: entryValues.text })
      .from(entryValues)
      .where(and(ownedBy(entryValues, w.owner), keptStart(id)));
    const of = (field: string) => kept.find((v) => v.field === field)?.text;
    const [planned, ticked] = [of(PLANNED_START), of(TICKED_START)];
    if (!planned) return null;
    const next = new Date(ticked ?? planned);
    if (ticked) await w.drop(entryValues, valueOf(id, TICKED_START));
    else
      await w.add(entryValues, [
        { entryId: id, field: TICKED_START, text: row.startAt.toISOString() },
      ]);
    await w.change(entries, thisEntry(id), { startAt: next });
    return next.toISOString();
  },
});

export function swapPlannedStart(
  db: Db,
  owner: Owner,
  id: string,
): Promise<string | null> {
  return call(db, owner, swapPlannedStartVerb, { id });
}
