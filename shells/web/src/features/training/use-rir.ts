"use client";
/**
 * Gym's RIR as he steps it (TR-32; W-129 (3)): shown at once, and a set still being saved
 * takes its changes once it has landed — never the set before it. Split from Gym.tsx.
 */
import { useRef } from "react";
import type { SetInput } from "@lifeos/core/training/write";
import type { CubeData } from "@lifeos/kit";
import { liveCube, withShown, type Shown } from "./gym-control";
import { training } from "@/i18n/training";
import { useShown } from "./use-shown";
import { workDone } from "./gym-parts";
import type { DoneSet, GymActions, GymExercise } from "./gym-types";

type RepSet = { e: GymExercise; d: DoneSet };
const keyOf = (entryId: string, position: number) => entryId + ":" + position;

/**
 * The RIR a new working set starts on (Q-423 (a), his W-129 (28), (31)): the one he gave the
 * working set before it on the same exercise — a tap only when it changed. None on an
 * exercise's first working set; a warm-up has none and gives none.
 */
export function carriedRir(
  entryId: string,
  sets: readonly DoneSet[],
  stepped: Readonly<Record<string, number | null>> = {},
): number | null {
  const last = sets
    .filter((d) => !d.warmup)
    .reduce<DoneSet | null>((a, d) => (a && a.position > d.position ? a : d), null);
  if (!last) return null;
  const k = keyOf(entryId, last.position);
  return k in stepped ? (stepped[k] ?? null) : last.rir;
}

export function useRir(actions: Pick<GymActions, "change">) {
  const [rirBy, put] = useShown<number | null>();
  const landing = useRef(new Map<string, Promise<number>>());
  /** A set's numbers changed (ACT-13): one still being saved, once it is there. */
  const change = async (e: GymExercise, d: DoneSet, input: Partial<SetInput>) => {
    const at = await landing.current.get(keyOf(e.entryId, d.position));
    return actions.change(e.entryId, at ?? d.position, input);
  };
  return {
    change,
    /** What a new working set's RIR starts on, with what he stepped meanwhile (Q-423 (a)). */
    carried: (entryId: string, sets: readonly DoneSet[]) =>
      carriedRir(entryId, sets, rirBy),
    /** A set on its way to the server: its changes wait for `sent`, its place there. */
    land: (entryId: string, position: number, sent: Promise<number>) => {
      const k = keyOf(entryId, position);
      const at = sent.catch(() => position);
      landing.current.set(k, at);
      // landed: that place is the page's to say
      void at.then(() => landing.current.get(k) === at && landing.current.delete(k));
    },
    changeRir: async (e: GymExercise, d: DoneSet, input: Partial<SetInput>) => {
      const k = keyOf(e.entryId, d.position);
      let no: string | null = null;
      const rir = input.rir ? Number(input.rir) : null;
      await put(
        k,
        rir,
        () => change(e, d, input),
        (why) => (no = why),
      );
      return no;
    },
    /** A set with the RIR he stepped on it, before the page reads it back. */
    withRir: <R extends RepSet | null>(r: R): R => {
      const k = r ? keyOf(r.e.entryId, r.d.position) : "";
      return r && k in rirBy ? { ...r, d: { ...r.d, rir: rirBy[k] ?? null } } : r;
    },
  };
}

/**
 * The live cube as he sees it before the server answers (W-54 (1)): the series being saved drawn
 * done on their own exercise, the warm-ups to do and a set put back «to do» on the lit one,
 * the next column as the keys set it.
 */
export function shownCube(c: {
  cube: CubeData;
  exercises: readonly GymExercise[];
  flying: (e: GymExercise) => readonly Shown[];
  at: number;
  x: GymExercise | undefined;
  warmToDo: readonly { reps: number; loadKg: string }[];
  keyed: Shown | null;
}): CubeData {
  const saved = c.exercises.reduce(
    (cube, e, i) =>
      c.flying(e).length ? withShown(cube, i, e, c.flying(e), null) : cube,
    c.cube,
  );
  return withShown(liveCube(saved, c.at, c.x, c.warmToDo), c.at, c.x, [], c.keyed);
}

/** A set tapped done, as the page will read it back: for what is asked of it meanwhile. */
export const flownSet = (
  position: number,
  s: Shown,
  durationS: number | null,
  perDb: boolean,
  endedAt: number,
  rir: number | null = null,
): DoneSet => ({
  position,
  reps: s.reps,
  loadKg: s.kg === null ? null : String(s.kg),
  rir: s.warmup ? null : rir,
  durationS,
  warmup: s.warmup,
  loadEntry: perDb && s.kg !== null ? "per_dumbbell" : "total",
  restBeforeS: null,
  endedAt,
});

/** Which set a RIR is of (W-129 (3)): its place, and its exercise when not the lit one. */
export function whoseRir(r: RepSet, lit: GymExercise | undefined): string {
  const n = r.e.done.filter((s) => !s.warmup && s.position < r.d.position).length + 1;
  const of = Math.max(r.e.proposed.length, workDone(r.e), n);
  return (r.e === lit ? "" : r.e.name + ", ") + training.gym.set(n, of);
}
