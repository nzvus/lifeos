/**
 * The add's tap on a routine or an exercise (Q-296 (a), his W-61), one function for the server's
 * action (`actions.ts`) and for the device's Oggi (`/api/palestra`, W-237): a routine starts its
 * session, an exercise a session of that one exercise. The key is the add's («item:<id>»), checked
 * to be the owner's own routine or exercise. The session's id; null: gone, or not his. `made`: the
 * id its screen gives the session: sent again after a lost answer, the one begun is the answer.
 */
import type { Db } from "@lifeos/core/db/db";
import { onceById } from "@lifeos/core/entries/once";
import type { IsoDate } from "@lifeos/core/engines/time";
import type { Owner } from "@lifeos/core/identity/owner";
import { UUID } from "@lifeos/core/shapes";
import { readExercises, readRoutines, startSession } from "@lifeos/core/training";

export async function startByKey(
  db: Db,
  owner: Owner,
  today: IsoDate,
  now: Date,
  key: string,
  made?: unknown,
): Promise<string | null> {
  const id = key.startsWith("item:") ? key.slice(5) : "";
  if (!UUID.test(id)) return null;
  const exercises = await readExercises(db, owner);
  const routine = (await readRoutines(db, owner, today, exercises)).find(
    (r) => r.id === id,
  );
  const exercise = routine ? undefined : exercises.find((x) => x.id === id);
  if (!routine && !exercise) return null;
  const session = {
    day: today,
    startAt: now,
    tappedAt: now,
    routineId: routine?.id ?? null,
    exerciseIds: routine ? routine.exercises.map((e) => e.exerciseId) : [id],
  };
  return onceById(
    db,
    owner,
    typeof made === "string" && UUID.test(made) ? made : undefined,
    (its) => startSession(db, owner, session, undefined, its),
    (its) => its,
  );
}
