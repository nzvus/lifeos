/**
 * core/training/place.ts — an exercise's place in its session (TR-20, Q-638 (a)): how many
 * exercises for the same main muscle come before it. The second one starts tired, so a
 * proposal, a progressione and «l'ultima volta» start from a session where the place was the
 * same. Pure.
 */
import { daysBetween, type IsoDate } from "../engines/time";
import { WINDOW_DAYS } from "../engines/training/trend";

type PlacedSet = {
  warmup: boolean;
  startedAt: Date | number | null;
  endedAt: Date | number | null;
};

/** One exercise of a session: its main muscle, its stored position, its done sets. */
export type InSession = {
  id: string;
  /** Null (a cardio, no muscle known): it comes before nothing, its place is 0. */
  muscle: string | null;
  position: number;
  skipped?: boolean;
  sets: readonly PlacedSet[];
};

/** The muscle an exercise is for: the first of its `muscleGroups`; none for a cardio (TR-50). */
export const mainMuscle = (e: {
  kind: string | null;
  muscles: readonly string[];
}): string | null => (e.kind === "cardio" ? null : (e.muscles[0] ?? null));

/**
 * Each exercise's place by id. Two exercises both begun: by their first working set's clock,
 * else by the stored position — the gym opens any exercise with a tap and leaves the position
 * as planned, so the clock knows the order done. One not begun comes after those begun, and
 * after those planned before it.
 */
export function placesOf(exercises: readonly InSession[]): Map<string, number> {
  const all = exercises.map((e) => {
    const work = e.sets.filter((s) => !s.warmup);
    const clock = work.flatMap((s) => {
      const t = s.startedAt ?? s.endedAt;
      return t === null ? [] : [Number(t)];
    });
    return {
      ...e,
      begun: work.length > 0,
      at: clock.length ? Math.min(...clock) : null,
    };
  });
  type One = (typeof all)[number];
  const before = (o: One, e: One) => {
    if (o.begun !== e.begun) return o.begun;
    if (!o.begun && o.skipped) return false;
    return o.at !== null && e.at !== null && o.at !== e.at
      ? o.at < e.at
      : o.position < e.position;
  };
  return new Map(
    all.map((e) => [
      e.id,
      e.muscle === null
        ? 0
        : all.filter((o) => o !== e && o.muscle === e.muscle && before(o, e)).length,
    ]),
  );
}

/**
 * Each exercise's place if it is the next one begun (W-221): only those begun come before it,
 * whatever the plan says. What the gym proposes on the exercise he has open.
 */
export function openPlacesOf(exercises: readonly InSession[]): Map<string, number> {
  const places = placesOf(exercises);
  const begun = (e: InSession) => e.sets.some((s) => !s.warmup);
  return new Map(
    exercises.map((e) => [
      e.id,
      e.muscle === null || begun(e)
        ? places.get(e.id)!
        : exercises.filter((o) => o !== e && o.muscle === e.muscle && begun(o)).length,
    ]),
  );
}

/**
 * The sessions a new one is compared with (TR-20): those at its place within the trend's six
 * weeks (TR-24), oldest first; none, the whole history, so the last session as it is.
 */
export function comparable<T extends { place: number; day: IsoDate }>(
  history: readonly T[],
  now: { place: number; day: IsoDate },
): readonly T[] {
  const same = history.filter(
    (s) => s.place === now.place && daysBetween(s.day, now.day) <= WINDOW_DAYS,
  );
  return same.length > 0 ? same : history;
}
