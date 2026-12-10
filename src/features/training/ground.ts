"use client";
/**
 * A sessione as the gym draws it, read only (W-129 (24): «Andrebbe tutto conformato sia nella
 * sessione live, sia nella timeline, sia nell elenco. Sia per esercizi che per sessioni»; Q-422 (a)):
 * the gym's own chips and card (`liveChips`, `gymCard`, `restPlan`) for the Elenco's boxes — an
 * esercizio's picked sessione (one part, no chips), a scheda's (every esercizio a chip). No serie
 * is changed here: that is the day's (`serie-fix.ts`).
 */
import { useState } from "react";
import type { CubeData, LiveGround } from "@lifeos/kit";
import { training } from "@/i18n/training";
import type { SeriePart } from "./done-set";
import { gymCard } from "./GymK";
import { liveChips, restPlan } from "./gym-k";

const W = training.gym;

/** What a box needs of a sessione to draw the gym's ground (`readSessionViews`). */
export type GroundView = {
  cube: CubeData;
  serie: Record<string, SeriePart>;
  pauses: { warmupRestS: number; transitionS: number };
};

/** The esercizi's chips of a ground: the one shown lit, a tap shows another (the day's too). */
export function groundChips(
  cube: CubeData,
  all: readonly SeriePart[],
  at: number,
  pick: (at: number) => void,
): NonNullable<LiveGround["chips"]> {
  return {
    label: W.chips,
    chips: liveChips(cube, all),
    lit: cube.parts[at]?.key ?? null,
    pick: (k) =>
      pick(
        Math.max(
          0,
          cube.parts.findIndex((p) => p.key === k),
        ),
      ),
  };
}

/** The ground of a read sessione: `at` the esercizio shown, `pick` another by its chip. */
export function readGround(
  v: GroundView,
  title: string,
  at: number,
  pick: (at: number) => void,
): LiveGround | null {
  const parts = v.cube.parts.map((p) => v.serie[p.key]);
  if (parts.length === 0 || parts.some((p) => !p)) return null;
  const all = parts as SeriePart[];
  const i = Math.min(at, all.length - 1);
  const x = all[i]!;
  return {
    ...(all.length > 1 ? { chips: groundChips(v.cube, all, i, pick) } : {}),
    card: gymCard({
      cube: v.cube,
      at: i,
      x,
      exercises: all,
      title,
      lit: -1,
      // an esercizio alone (its own box): no change of esercizio before its first serie —
      // that wait is the sessione's, said where its other esercizi are (Q-435 (a))
      rest:
        all.length > 1
          ? restPlan({ done: x.sets }, x.restS, v.pauses, undefined)
          : { work: x.restS, warm: v.pauses.warmupRestS },
      // read only: a bar tapped changes nothing here
      onPick: () => {},
    }),
  };
}

/** The same, keeping which esercizio is shown. */
export function useReadGround(
  v: GroundView | null | undefined,
  title: string,
): LiveGround | null {
  const [at, setAt] = useState(0);
  return v ? readGround(v, title, at, setAt) : null;
}
