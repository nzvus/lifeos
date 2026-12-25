"use server";
/**
 * An exercise's box, read when it opens (his 27 Nov: «tutti i grafici che abbiamo fatto della
 * palestra? dovrebbero apparire qui, da li devi prendere voti e tutto»): the session picked
 * in its row as the gym draws it, cut to it (`readSessionViews`' set; W-129 (24), Q-422 (a)). Its score
 * is the row's (`readExerciseVoti`, one truth). Read on open, never for the whole Library (W-10).
 */
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { readEntryWithDays } from "@lifeos/core/entries";
import { logicalDay } from "@lifeos/core/engines/time";
import { readExerciseLog, readExercises } from "@lifeos/core/training";
import { cubeOfExercise } from "@/features/training/session-cube";
import { readExerciseScores, readSessionViews } from "@/features/training/session-score";
import type { ExerciseView } from "@/features/objects/use-object-verbs";

export async function exerciseView(
  exerciseId: string,
  /** The session picked in its row (his 27 Nov); none: its last one. */
  sessionId?: string,
): Promise<ExerciseView | null> {
  const owner = await requireOwner();
  const db = await getDb();
  const known = await ownerClock();
  let id = sessionId;
  // its whole log: the last session when none is picked
  const log = (await readExerciseLog(db, owner, exerciseId)).get(exerciseId) ?? [];
  if (!id) id = log.find((s) => s.sessionId)?.sessionId ?? undefined;
  if (!id) return null;
  const read = await readEntryWithDays(db, owner, id, { known });
  if (!read) return null;
  const [views, scores] = await Promise.all([
    readSessionViews(db, owner, [read.item], known),
    // the whole catalog, as the row's: its timing is learned from every exercise (one truth)
    readExercises(db, owner).then((all) =>
      readExerciseScores(
        db,
        owner,
        all,
        logicalDay(new Date(), known.clock),
        known.weights,
        known.rack,
      ),
    ),
  ]);
  const v = views.get(read.item.id);
  if (!v) return null;
  const cube = cubeOfExercise(v.cube, exerciseId, log, read.item.day);
  const mine = scores.get(exerciseId) ?? [];
  const score = mine.find((x) => x.sessionId === id)?.score ?? null;
  const key = cube?.parts[0]?.key;
  const part = key ? v.serie[key] : undefined;
  return {
    day: read.item.day,
    voto: score,
    // the same session as the gym draws it (W-129 (24)): its one part's set
    ground:
      cube && key && part ? { cube, serie: { [key]: part }, pauses: v.pauses } : null,
  };
}
