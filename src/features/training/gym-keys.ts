/**
 * Palestra's rare verbs (PAT-63; §11: each under 3 % of what he does), after the key that is
 * the clock, by state — a past serie lit («Rifai», «Togli»), a serie running or put back to
 * do («Annulla»), else the esercizio's: the ramp one warm-up more or fewer (Q-112 (a)), do it
 * later, skip it, change it (ACT-15, TR-35), add one. The ramp's length is the foot's tile now
 * (Q-376 (a)). The session's trash is on a held
 * chip's row (asked first, W-129 (17)) and once it is over — never beside the keys of a
 * session with sets in it (VIS-110; found at stop B, 30 Nov). Pure: the taps are
 * `Gym.tsx`'s.
 */
import type { LiveVerb, PlanAction } from "@lifeos/kit";
import { training } from "@/i18n/training";
import type { GymExercise } from "./gym-types";

const W = training.gym;

export function gymVerbs(c: {
  live: boolean;
  /** A serie is running. */
  running: boolean;
  /** A past serie is lit · one is put back «to do». */
  fixed: boolean;
  again: boolean;
  on: {
    redo: () => void;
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
  if (c.fixed)
    return [
      // never while a serie runs: its clock is another serie's
      ...(c.live && !c.running ? [{ key: "redo", label: W.redo, onClick: on.redo }] : []),
      { key: "take", label: W.take, onClick: on.take },
    ];
  if (!c.live) return [remove];
  if (c.running || c.again)
    return [{ key: "cancel", label: W.cancel, onClick: on.cancel }];
  // later, skip, change and add live on the esercizi's row now (Q-364 (a)): `chipVerbs`;
  // the ramp's length and the serie's count are the foot's tiles (Q-376 (a))
  // the sessione's trash is a tile of the held chip's row (`chipVerbs`)
  return [];
}

/**
 * An esercizio's verbs, on its chip held (Q-364 (a), his W-34 «la funzionalità del cambio o
 * aggiunta esercizio… nella riga di selezione degli esercizi»): tiles in the row's place (rule
 * 04; his 6 Dec «i chip devono essere ben tileificati») until one is tapped or the chip is
 * tapped again (no «Chiudi», his 6 Dec) — change before its first serie, «Dopo» when one comes
 * after, then the two that take away: «Togli» the esercizio with its serie (Q-417 (a)) and
 * the sessione's trash (W-129 (17)); neither while a serie runs.
 */
export function chipVerbs(c: {
  x: GymExercise;
  after: GymExercise | undefined;
  /** A serie, or its setup, is running. */
  running: boolean;
  on: {
    later: () => void;
    skip: () => void;
    swap: () => void;
    drop: () => void;
    remove: () => void;
  };
}): LiveVerb[] {
  const { x, on } = c;
  const begun = x.done.length > 0;
  return [
    ...(!begun
      ? [{ key: "swap", label: W.swap, icon: "arrows-exchange", onClick: on.swap }]
      : []),
    // «Salta» is gone (his 6 Dec: «ne bastino due»): an esercizio left with no serie is saltato
    // when the sessione ends (`finishSession`); one already saltato can be put back
    ...(!begun && x.skipped
      ? [{ key: "skip", label: W.back, icon: "eye", onClick: on.skip }]
      : []),
    ...(!begun && c.after
      ? [{ key: "later", label: W.later, icon: "corner-right-down", onClick: on.later }]
      : []),
    ...(c.running
      ? []
      : [{ key: "drop", label: W.drop, icon: "minus", onClick: on.drop, danger: true }]),
    ...(c.running
      ? []
      : [
          {
            key: "remove",
            label: W.removeShort,
            icon: "trash",
            onClick: on.remove,
            danger: true,
          },
        ]),
  ];
}
