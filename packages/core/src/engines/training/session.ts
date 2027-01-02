/**
 * E6 Training — the week's volume (engines.md E6): weekly sets per muscle (direct 1, indirect ½;
 * concepts §6), in a band of 10–20, since each further set adds less (Pelland 2024: diminishing
 * returns).
 */

/** At least 10 a week (ACSM 2026); 20 is where more gives little, not a proven top. */
export const VOLUME_BAND = { low: 10, high: 20 } as const;
/** What a set counts for the muscles its exercise trains indirectly (TR-25). */
export const INDIRECT = 0.5;

export type ExerciseMuscles = { direct: readonly string[]; indirect: readonly string[] };

/** Weekly sets per muscle: each working set counts 1 for its direct muscles, ½ for the indirect ones. */
export function weeklySets(
  sets: readonly { exercise: string; warmup?: boolean | undefined }[],
  muscles: ReadonlyMap<string, ExerciseMuscles>,
): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of sets) {
    if (s.warmup) continue;
    const m = muscles.get(s.exercise);
    if (!m) continue;
    for (const d of m.direct) out.set(d, (out.get(d) ?? 0) + 1);
    for (const i of m.indirect) out.set(i, (out.get(i) ?? 0) + INDIRECT);
  }
  return out;
}

/**
 * The week's sets of each muscle, by exercise as they are read (`readWeekWork`): an exercise's
 * first muscle is its direct one, the others indirect. The one count of TR-25: the gym's card, the
 * end of the session and «da aggiungere» all say it.
 */
export function weekVolume(
  week: readonly { exerciseId: string; sets: number }[],
  muscles: ReadonlyMap<string, readonly string[]>,
): Map<string, number> {
  return weeklySets(
    week.flatMap((w) =>
      Array.from({ length: w.sets }, () => ({ exercise: w.exerciseId })),
    ),
    new Map(
      week.map((w) => {
        const all = muscles.get(w.exerciseId) ?? [];
        return [w.exerciseId, { direct: all.slice(0, 1), indirect: all.slice(1) }];
      }),
    ),
  );
}

/**
 * What to add (session.md §5.4): the muscles the person trains (the primary
 * group of an exercise they used) whose weekly sets are under the band,
 * most missing first, each with one of their own exercises for it — never a
 * catalog they do not use. All of them: the screen shows the first (PAT-40).
 */
export function missingVolume(
  week: ReadonlyMap<string, number>,
  used: readonly { id: string; name: string; muscles: readonly string[] }[],
): { muscle: string; sets: number; exercise: { id: string; name: string } }[] {
  const byMuscle = new Map<string, { id: string; name: string }>();
  for (const e of used) {
    const m = e.muscles[0];
    if (m && !byMuscle.has(m)) byMuscle.set(m, { id: e.id, name: e.name });
  }
  return [...byMuscle]
    .map(([muscle, exercise]) => ({ muscle, sets: week.get(muscle) ?? 0, exercise }))
    .filter((x) => x.sets < VOLUME_BAND.low)
    .sort((a, b) => a.sets - b.sets || a.muscle.localeCompare(b.muscle));
}
