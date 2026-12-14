"use server";
/**
 * A routine's box, read when it opens (W-129 (24); his 7 Dec: «Uniformare le visualizzazioni delle
 * voci delle sessioni e esercizi nell elenco»): its finished sessions, and the picked one — its
 * last at first, or «la prossima»: what it will ask next time (Q-435 (a)) — as the gym draws it (`readSessionViews`: one truth with the day's box). Read on
 * open, never for the whole Library (W-10).
 */
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { readEntryWithDays } from "@lifeos/core/entries";
import type { Db } from "@lifeos/core/db/db";
import { logicalDay, type IsoDate } from "@lifeos/core/engines/time";
import type { Owner } from "@lifeos/core/identity/owner";
import { readExercises, readRoutines, readRoutineSessions } from "@lifeos/core/training";
import { NEXT, nextSession } from "@/features/training/routine-next";
import { readSessionViews } from "@/features/training/session-score";
import type { RoutineView } from "@/features/objects/use-object-verbs";

export async function routineView(
  routineId: string,
  /** The session picked in its row; none: its last one. */
  sessionId?: string,
): Promise<RoutineView | null> {
  const owner = await requireOwner();
  const db = await getDb();
  const known = await ownerClock();
  const sessions = await readRoutineSessions(db, owner, routineId);
  // only one of its own sessions is ever read; «la prossima» when asked, or with none done
  const on =
    sessionId === NEXT
      ? NEXT
      : (sessions.find((s) => s.id === sessionId)?.id ?? sessions[0]?.id ?? NEXT);
  const item =
    on === NEXT
      ? await nextOf(db, owner, routineId, logicalDay(new Date(), known.clock))
      : ((await readEntryWithDays(db, owner, on, { known }))?.item ?? null);
  if (!item) return null;
  const v = (await readSessionViews(db, owner, [item], known)).get(item.id);
  return {
    sessions,
    on,
    ground: v ? { cube: v.cube, serie: v.serie, pauses: v.pauses } : null,
    voto: v?.score ?? null,
  };
}

/** The session the routine would start today (`nextSession`); null when it is not his. */
async function nextOf(db: Db, owner: Owner, routineId: string, today: IsoDate) {
  const routine = (
    await readRoutines(db, owner, today, await readExercises(db, owner))
  ).find((r) => r.id === routineId);
  return routine && routine.exercises.length > 0 ? nextSession(routine, today) : null;
}
