/**
 * core/training/disused.ts — which of his exercises and routines are «disusati» today (MOD-20;
 * his W-78: «i disusati e i preferiti deve essere applicato a tutti gli oggetti nell'elenco,
 * anche riguardo il corpo»), from the choices as read. A routine by its own life (its sessions);
 * an exercise by its own, but kept whatever its use while it is in a routine that is not
 * itself disusata (the twin of his W-65: «lascia… gli ingredienti dei pasti»), and what the
 * caller names (his preferiti). Pure; nothing is written.
 */
import { disusedIds, USE_RULE, type UseRule } from "../catalog/disused";
import type { IsoDate } from "../engines/time";
import type { ExerciseChoice, RoutineChoice } from "./read";

/** The ids (an exercise's, a routine's) that are disusati on `today`. */
export function disusedTraining(
  exercises: readonly Pick<ExerciseChoice, "id" | "life">[],
  routines: readonly Pick<RoutineChoice, "id" | "life" | "exercises">[],
  today: IsoDate,
  /** Ids kept whatever their use (his preferiti). */
  keep: readonly string[] = [],
  rule: UseRule = USE_RULE,
): Set<string> {
  const kept = new Set(keep);
  const routineIds = disusedIds(routines, today, kept, rule);
  for (const r of routines)
    if (!routineIds.has(r.id)) for (const x of r.exercises) kept.add(x.exerciseId);
  return new Set([...routineIds, ...disusedIds(exercises, today, kept, rule)]);
}
