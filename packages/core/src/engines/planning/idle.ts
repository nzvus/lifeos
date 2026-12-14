/**
 * E3 Planning — a ciclo's step he no longer does (PL-52; his 29 Nov: «ho saltato completamente
 * le legs… e continuano a propormelo di continuo»). By occurrence a step due and never done
 * holds the ciclo on itself for good (`cycle.ts`: it «stays due», the others are done ahead),
 * so it is found here and offered for removal — once, by the caller.
 *
 * A turn of a step is one round of the others: the occurrences of the ciclo's other steps
 * since its own last one (or the start), divided by how many other steps do something.
 * Rests are never offered; a ciclo by date has no step that waits, so none is.
 */
import type { IsoDate } from "../time/date";
import { isRest, type Cycle, type Occurrence, type Step } from "./cycle";

/** PL-52: not done in its last 4 turns. */
export const IDLE_TURNS = 4;

export type IdleStep = {
  step: Step;
  /** Occurrences of the ciclo's other steps since this one's last («0 delle ultime 19»). */
  others: number;
  /** Its last day done from the start on; null when never. */
  last: IsoDate | null;
};

const counts = (s: Step, o: Occurrence) => s.keys.some((k) => o.keys.includes(k));

export function idleSteps(
  cycle: Pick<Cycle, "steps" | "start" | "advance">,
  done: readonly Occurrence[],
): IdleStep[] {
  if (cycle.advance !== "occurrence") return [];
  const work = cycle.steps.filter((s) => !isRest(s));
  const from = done.filter((o) => o.day >= cycle.start);
  return work.flatMap((step) => {
    // a step that shares a key with this one is done by the same entry: not «another»
    const rest = work.filter((s) => !s.keys.some((k) => step.keys.includes(k)));
    const kinds = new Set(rest.map((s) => [...s.keys].sort().join("+"))).size;
    if (kinds === 0) return [];
    const last =
      from
        .filter((o) => counts(step, o))
        .map((o) => o.day)
        .sort()
        .at(-1) ?? null;
    const others = from.filter(
      (o) => (last === null || o.day > last) && rest.some((s) => counts(s, o)),
    ).length;
    return Math.floor(others / kinds) >= IDLE_TURNS ? [{ step, others, last }] : [];
  });
}
