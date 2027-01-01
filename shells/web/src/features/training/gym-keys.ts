/**
 * Gym's rare verbs (PAT-63; §11: each under 3 % of what he does), after the key that is
 * the clock, by state — a past set lit («Togli»; no «Rifai», his W-129 (5)), a set running
 * («Annulla»), else the exercise's: the ramp one warm-up more or fewer (Q-112 (a)),
 * skip it, change it (ACT-15, TR-35), add one. The ramp's length is the foot's tile now
 * (Q-376 (a)). The session's trash is on its own held name, in the head (`headVerbs`, Q-581
 * (a); asked first, W-129 (17)) and at the foot once it is over — never beside the keys of a
 * session with sets in it (VIS-110; found at stop B, 30 Nov). Pure: the taps are
 * `Gym.tsx`'s.
 */
import type { LiveVerb, PlanAction } from "@lifeos/kit";
import { training } from "@/i18n/training";
import type { GymExercise } from "./gym-types";

const W = training.gym;

export function gymVerbs(c: {
  live: boolean;
  /** A set is running. */
  running: boolean;
  /** A past set is lit. */
  fixed: boolean;
  on: {
    take: () => void;
    cancel: () => void;
    remove: () => void;
  };
}): PlanAction[] {
  const { on } = c;
  const remove: PlanAction = {
    key: "remove",
    label: W.remove,
    danger: "delete",
    onClick: on.remove,
  };
  if (c.fixed) return [{ key: "take", label: W.take, onClick: on.take }];
  if (!c.live) return [remove];
  if (c.running) return [{ key: "cancel", label: W.cancel, onClick: on.cancel }];
  // later, skip, change and add live on the exercises's row now (Q-364 (a)): `chipVerbs`;
  // the ramp's length and the set's count are the foot's tiles (Q-376 (a))
  // the session's trash is on the head's held name (`headVerbs`)
  return [];
}

/**
 * An exercise's verbs, on its chip held (Q-364 (a), his W-34 «la funzionalità del cambio o
 * aggiunta esercizio… nella riga di selezione degli esercizi»): tiles in the part it grows into, under the row (PAT-13, rule
 * 04; his 6 Dec «i chip devono essere ben tileificati») until one is tapped or the chip is
 * tapped again (no «Chiudi», his 6 Dec) — change before its first set (no «Dopo», his 9 Dec,
 * W-129 (32): another exercise's chip tapped does it), then «Togli», the exercise with its set
 * (Q-417 (a)), never while a set runs. Nothing on a row deletes more than the row (Q-581 (a)).
 */
export function chipVerbs(c: {
  x: GymExercise;
  /** A set, or its setup, is running. */
  running: boolean;
  on: {
    skip: () => void;
    swap: () => void;
    drop: () => void;
  };
}): LiveVerb[] {
  const { x, on } = c;
  const begun = x.done.length > 0;
  return [
    ...(!begun
      ? [{ key: "swap", label: W.swap, icon: "arrows-exchange", onClick: on.swap }]
      : []),
    // «Salta» is gone (his 6 Dec: «ne bastino due»): an exercise left with no set is skipped
    // when the session ends (`finishSession`); one already skipped can be put back
    ...(!begun && x.skipped
      ? [{ key: "skip", label: W.back, icon: "eye", onClick: on.skip }]
      : []),
    ...(c.running
      ? []
      : [{ key: "drop", label: W.drop, icon: "minus", onClick: on.drop, danger: true }]),
  ];
}

/**
 * The session's verbs, on its name held in the head (Q-581 (a), PAT-24): «Elimina la sessione»,
 * named whole — it goes to the bin, asked first; none while a set runs.
 */
export function headVerbs(c: { running: boolean; remove: () => void }): LiveVerb[] {
  if (c.running) return [];
  return [
    { key: "remove", label: W.remove, icon: "trash", onClick: c.remove, danger: true },
  ];
}
