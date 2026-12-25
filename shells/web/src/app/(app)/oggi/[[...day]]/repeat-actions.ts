"use server";
/**
 * «Ripeti» on an entry of the day (PL-44): how it repeats now, made or changed, stopped. Each a
 * public endpoint: the session's owner, the arguments checked, then core's verb (ownedBy); a write
 * answers its undo, sealed (`_server/undo.ts`, PAT-21), which goes back before the ones the screen
 * says it had no answer to (`asked`, ADR-0070).
 */
import { revalidatePath } from "next/cache";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { sealed } from "@/app/_server/undo";
import { logicalDay } from "@lifeos/core/engines/time";
import { recorded } from "@lifeos/core/verbs/undo";
import {
  asked as askedShape,
  readRepeat,
  repeatEntry,
  repeatWhen,
  stopRepeat,
  type Asked,
  type RepeatNow,
  type RepeatWhen,
} from "@lifeos/core/plans/repeat";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** How the entry repeats now; null: it does not. */
export async function readEntryRepeat(id: string): Promise<RepeatNow | null> {
  if (!UUID.test(id)) return null;
  const { clock } = await ownerClock();
  return readRepeat(await getDb(), await requireOwner(), id, clock);
}

/** What both writes need: whose, where, when, and the command's id. */
async function asking(id: string, by: Asked) {
  const asked = askedShape.safeParse(by);
  if (!UUID.test(id) || !asked.success) return null;
  const owner = await requireOwner();
  const { clock } = await ownerClock();
  const now = new Date();
  return {
    owner,
    db: await getDb(),
    p: {
      id,
      today: logicalDay(now, clock),
      clock: { timeZone: clock.timeZone, boundaryMin: clock.boundaryMin },
      at: now,
      asked: asked.data,
    },
  };
}

export async function saveEntryRepeat(
  id: string,
  when: RepeatWhen,
  amounts: boolean,
  by: Asked,
): Promise<{ did: "made" | "changed"; days: number[]; undo: string | null } | null> {
  const days = repeatWhen.safeParse(when);
  const a = await asking(id, by);
  if (!a || !days.success) return null;
  const { value, changes } = await recorded(() =>
    repeatEntry(a.db, a.owner, { ...a.p, when: days.data, amounts: amounts === true }),
  );
  if (!value.ok) return null;
  revalidatePath("/", "layout");
  const { did, days: on } = value;
  return { did, days: on, undo: sealed(a.owner, [...value.before, ...changes]) };
}

/** Stopped: what was done stays; the row still planned goes. */
export async function stopEntryRepeat(
  id: string,
  by: Asked,
): Promise<{ undo: string | null } | null> {
  const a = await asking(id, by);
  if (!a) return null;
  const { value, changes } = await recorded(() => stopRepeat(a.db, a.owner, a.p));
  if (!value) return null;
  revalidatePath("/", "layout");
  return { undo: sealed(a.owner, [...value, ...changes]) };
}
