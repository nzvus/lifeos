"use server";
/**
 * A routine's box, read when it opens (W-129 (24); his 7 Dec: «Uniformare le visualizzazioni delle
 * voci delle sessioni e esercizi nell elenco»): the session of the day opened in it, its last at
 * first, or «la prossima»: what it will ask next time (Q-435 (a)), as the gym draws it
 * (`readSessionViews`: one truth with the day's box). Its days are `thing-days.ts`'. Read on open,
 * never for the whole Library (W-10). And what its add offers, read when that opens.
 */
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { readEntryWithDays } from "@lifeos/core/entries";
import type { Db } from "@lifeos/core/db/db";
import { logicalDay, type IsoDate } from "@lifeos/core/engines/time";
import type { Owner } from "@lifeos/core/identity/owner";
import { UUID } from "@lifeos/core/shapes";
import {
  disusedTraining,
  readExercises,
  readRoutines,
  readRoutineSession,
} from "@lifeos/core/training";
import type { RoutineOffer } from "@/features/library/RoutineExercises";
import { exerciseEntry } from "@/features/library/exercise-rows";
import { NEXT, nextSession } from "@/features/training/routine-next";
import { readExerciseJudged, readSessionViews } from "@/features/training/session-score";
import type { RoutineView } from "@/features/objects/use-object-verbs";

export async function routineView(
  routineId: string,
  /** The session of the day opened, or «la prossima»; none: its last one. */
  sessionId?: string,
): Promise<RoutineView | null> {
  const owner = await requireOwner();
  const db = await getDb();
  const known = await ownerClock();
  const picked = sessionId && UUID.test(sessionId) ? sessionId : undefined;
  // only one of its own sessions is ever read; «la prossima» when asked, or with none done
  const on =
    sessionId === NEXT
      ? NEXT
      : ((await readRoutineSession(db, owner, routineId, picked)) ?? NEXT);
  const item =
    on === NEXT
      ? await nextOf(db, owner, routineId, logicalDay(new Date(), known.clock))
      : ((await readEntryWithDays(db, owner, on, { known }))?.item ?? null);
  // one with no exercise has no «la prossima» to draw (W-42)
  if (!item) return { on, ground: null, voto: null };
  const v = (await readSessionViews(db, owner, [item], known)).get(item.id);
  return {
    on,
    ground: v ? { cube: v.cube, serie: v.serie, pauses: v.pauses } : null,
    voto: v?.score ?? null,
  };
}

/** His exercises for a routine's add (W-42), the most trained first, each its shut row with its last
 *  session's score, as Oggi's add and the gym's draw it (PAT-109). */
export async function routineOffers(): Promise<RoutineOffer[]> {
  const owner = await requireOwner();
  const db = await getDb();
  const { clock, weights, rack, use } = await ownerClock();
  const today = logicalDay(new Date(), clock);
  const exercises = await readExercises(db, owner);
  const [routines, judged] = await Promise.all([
    readRoutines(db, owner, today, exercises),
    readExerciseJudged(db, owner, exercises, today, weights, rack),
  ]);
  const away = disusedTraining(exercises, routines, today, [], use);
  return [...exercises]
    .sort((a, b) => b.life.uses - a.life.uses)
    .map((x) => ({
      id: x.id,
      name: x.name,
      aliases: x.aliases,
      ...(away.has(x.id) ? { disused: true as const } : {}),
      entry: exerciseEntry(x, judged.voti.get(x.id)?.[0]?.score),
    }));
}

/** The session the routine would start today (`nextSession`); null when it is not his. */
async function nextOf(db: Db, owner: Owner, routineId: string, today: IsoDate) {
  const routine = (
    await readRoutines(db, owner, today, await readExercises(db, owner))
  ).find((r) => r.id === routineId);
  return routine && routine.exercises.length > 0 ? nextSession(routine, today) : null;
}
