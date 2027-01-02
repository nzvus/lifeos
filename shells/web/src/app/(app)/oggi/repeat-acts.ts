/**
 * «Ripeti» on an entry of the day (PL-44): how it repeats now, made or changed, stopped; run by
 * whoever holds the database, as Oggi's other writes (`day-acts.ts`): the server's actions
 * (`[[...day]]/repeat-actions.ts`) and the device's worker. The arguments are checked here, then
 * core's verb (`ownedBy`); a write's undo goes back before the ones the screen says it had no
 * answer to (`asked`, ADR-0070).
 */
import { logicalDay } from "@lifeos/core/engines/time";
import { skipDay } from "@lifeos/core/plans/repeat-day";
import {
  readRepeat,
  repeatEntry,
  repeatWhen,
  stopRepeat,
  type RepeatNow,
  type RepeatWhen,
} from "@lifeos/core/plans/repeat";
import { asked as askedShape, type Asked } from "@lifeos/core/sync/asked";
import { NAMES } from "@/features/day/words";
import type { Place } from "./day-acts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** How the entry repeats now; null: it does not. */
export async function entryRepeat(at: Place, id: string): Promise<RepeatNow | null> {
  if (!UUID.test(id)) return null;
  return readRepeat(at.db, at.owner, id);
}

/** What each write needs: when, and the command's id. The user's clock is read by core, with the entry. */
function asking(at: Place, id: string, by: Asked) {
  const asked = askedShape.safeParse(by);
  if (!UUID.test(id) || !asked.success) return null;
  return { id, at: at.now, asked: asked.data };
}

export type RepeatSaved = {
  did: "made" | "changed";
  days: number[];
  undo: string | null;
};

export async function saveEntryRepeat(
  at: Place,
  id: string,
  when: RepeatWhen,
  amounts: boolean,
  by: Asked,
): Promise<RepeatSaved | null> {
  const days = repeatWhen.safeParse(when);
  const p = asking(at, id, by);
  if (!p || !days.success) return null;
  const { value, undo } = await at.keep(
    () =>
      repeatEntry(at.db, at.owner, {
        ...{ ...p, when: days.data, amounts: amounts === true },
        // an acqua, a pesata: its blocco has the name the day calls it by
        names: NAMES,
      }),
    (r) => (r.ok ? r.before : []),
  );
  if (!value.ok) return null;
  at.landed();
  return { did: value.did, days: value.days, undo };
}

/** Stopped: what was done stays; the row still planned goes. */
export async function stopEntryRepeat(
  at: Place,
  id: string,
  by: Asked,
): Promise<{ undo: string | null } | null> {
  const p = asking(at, id, by);
  if (!p) return null;
  const { value, undo } = await at.keep(
    () => stopRepeat(at.db, at.owner, p),
    (before) => before || [],
  );
  if (!value) return null;
  at.landed();
  return { undo };
}

/**
 * One day a repeat fills, with no entry yet, taken out of it: that day alone (PL-44, PL-40). The
 * day after still repeats.
 */
export async function skipRepeat(
  at: Place,
  blockId: string,
  day: string,
  by: Asked,
): Promise<{ undo: string | null } | null> {
  const p = asking(at, blockId, by);
  if (!p || !ISO.test(day)) return null;
  const { id, ...rest } = p;
  const { timeZone, boundaryMin } = await at.clock();
  const clock = { timeZone, boundaryMin };
  const when = { ...rest, clock, today: logicalDay(at.now, clock) };
  const { value, undo } = await at.keep(
    () => skipDay(at.db, at.owner, { ...when, blockId: id, day }),
    (r) => (r.ok ? r.before : []),
  );
  if (!value.ok) return null;
  at.landed();
  return { undo };
}

/** The four, by the names a device's worker is asked them (`DAY_ACTS`). */
export const REPEAT_ACTS = {
  readEntryRepeat: entryRepeat,
  saveEntryRepeat,
  stopEntryRepeat,
  skipRepeat,
};
