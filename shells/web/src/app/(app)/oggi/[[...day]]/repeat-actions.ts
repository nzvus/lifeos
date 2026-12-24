"use server";
/**
 * «Ripeti» on an entry of the day (PL-44): how it repeats now, made or changed, stopped. Each a
 * public endpoint: the session's owner, the arguments checked, then core's verb (ownedBy); a write
 * answers its undo, sealed (`_server/undo.ts`, PAT-21).
 */
import { revalidatePath } from "next/cache";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { withUndo } from "@/app/_server/undo";
import { logicalDay } from "@lifeos/core/engines/time";
import {
  readRepeat,
  repeatEntry,
  repeatWhen,
  stopRepeat,
  type RepeatNow,
  type RepeatWhen,
} from "@lifeos/core/plans/repeat";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** How the entry repeats now; null: it does not. */
export async function readEntryRepeat(id: string): Promise<RepeatNow | null> {
  if (!UUID.test(id)) return null;
  return readRepeat(await getDb(), await requireOwner(), id);
}

export async function saveEntryRepeat(
  id: string,
  when: RepeatWhen,
  amounts: boolean,
): Promise<{ did: "made" | "changed"; undo: string | null } | null> {
  const asked = repeatWhen.safeParse(when);
  if (!UUID.test(id) || !asked.success) return null;
  const owner = await requireOwner();
  const db = await getDb();
  const { clock } = await ownerClock();
  const { value, undo } = await withUndo(owner, () =>
    repeatEntry(db, owner, {
      id,
      when: asked.data,
      amounts: amounts === true,
      today: logicalDay(new Date(), clock),
      clock: { timeZone: clock.timeZone, boundaryMin: clock.boundaryMin },
    }),
  );
  if (!value.ok) return null;
  revalidatePath("/", "layout");
  return { did: value.did, undo };
}

/** Stopped: what was done stays; the row still planned goes. */
export async function stopEntryRepeat(
  id: string,
): Promise<{ undo: string | null } | null> {
  if (!UUID.test(id)) return null;
  const owner = await requireOwner();
  const db = await getDb();
  const { clock } = await ownerClock();
  const { value, undo } = await withUndo(owner, () =>
    stopRepeat(db, owner, id, logicalDay(new Date(), clock)),
  );
  if (!value) return null;
  revalidatePath("/", "layout");
  return { undo };
}
