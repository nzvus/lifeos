"use server";
/**
 * An esercizio's box, read when it opens (his 27 Nov: «tutti i grafici che abbiamo fatto della
 * palestra? dovrebbero apparire qui, da li devi prendere voti e tutto»): its last session as
 * the gym draws it — the cube cut to it (PAT-106) and its own voto by the session's criteria
 * (A5, his §141; Q-57 (a)). Read on open, never for the whole Elenco (W-10: it is slow already).
 */
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { readEntryWithDays } from "@/core/entries";
import { readExerciseLog } from "@/core/training";
import { cubeOfExercise } from "@/features/training/session-cube";
import { readSessionViews } from "@/features/training/session-score";
import type { ExerciseView } from "@/features/objects/use-object-verbs";

export async function exerciseView(exerciseId: string): Promise<ExerciseView | null> {
  const owner = await requireOwner();
  const db = await getDb();
  const known = await ownerClock();
  const log = await readExerciseLog(db, owner, exerciseId);
  const last = (log.get(exerciseId) ?? []).find((s) => s.sessionId);
  if (!last?.sessionId) return null;
  const read = await readEntryWithDays(db, owner, last.sessionId, { known });
  if (!read) return null;
  const views = await readSessionViews(db, owner, [read.item], known.weights);
  const v = views.get(read.item.id);
  if (!v) return null;
  const cube = cubeOfExercise(v.cube, exerciseId);
  return {
    day: read.item.day,
    cube,
    score: v.exercises.get(exerciseId) ?? null,
    start: cube?.parts[0]?.key ?? null,
  };
}
