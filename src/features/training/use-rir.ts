"use client";
/**
 * Palestra's RIR as he steps it (TR-32; W-129 (3)): shown at once, and a serie still being saved
 * takes its changes once it has landed — never the serie before it. Split from Gym.tsx.
 */
import { useRef, useState } from "react";
import type { SetInput } from "@/core/training/write";
import type { CubeData } from "@lifeos/kit";
import { liveCube, withShown, type Shown } from "./gym-control";
import { training } from "@/i18n/training";
import { workDone } from "./gym-parts";
import type { DoneSet, GymActions, GymExercise } from "./gym-types";

type Serie = { e: GymExercise; d: DoneSet };
const keyOf = (entryId: string, position: number) => entryId + ":" + position;

export function useRir(actions: Pick<GymActions, "change">) {
  const [rirBy, setRirBy] = useState<Record<string, number | null>>({});
  const landing = useRef(new Map<string, Promise<unknown>>());
  /** A serie's numbers changed (ACT-13): one still being saved, once it is there. */
  const change = async (e: GymExercise, d: DoneSet, input: SetInput) => {
    await landing.current.get(keyOf(e.entryId, d.position));
    return actions.change(e.entryId, d.position, input);
  };
  return {
    change,
    /** A serie on its way to the server: its changes wait for `sent`. */
    land: (entryId: string, position: number, sent: Promise<unknown>) =>
      void landing.current.set(
        keyOf(entryId, position),
        sent.catch(() => null),
      ),
    changeRir: async (e: GymExercise, d: DoneSet, input: SetInput) => {
      const k = keyOf(e.entryId, d.position);
      setRirBy((b) => ({ ...b, [k]: input.rir === "" ? null : Number(input.rir) }));
      const err = await change(e, d, input);
      if (err) setRirBy(({ [k]: _gone, ...b }) => b);
      return err;
    },
    /** A serie with the RIR he stepped on it, before the page reads it back. */
    withRir: <R extends Serie | null>(r: R): R => {
      const k = r ? keyOf(r.e.entryId, r.d.position) : "";
      return r && k in rirBy ? { ...r, d: { ...r.d, rir: rirBy[k] ?? null } } : r;
    },
  };
}

/**
 * The live cube as he sees it before the server answers (W-54 (1)): the series being saved drawn
 * done on their own esercizio, the warm-ups to do and a serie put back «to do» on the lit one,
 * the next column as the keys set it.
 */
export function shownCube(c: {
  cube: CubeData;
  exercises: readonly GymExercise[];
  flying: (e: GymExercise) => readonly Shown[];
  at: number;
  x: GymExercise | undefined;
  warmToDo: readonly { reps: number; loadKg: string }[];
  redo: number | null;
  keyed: Shown | null;
}): CubeData {
  const saved = c.exercises.reduce(
    (cube, e, i) =>
      c.flying(e).length ? withShown(cube, i, e, c.flying(e), null) : cube,
    c.cube,
  );
  return withShown(
    liveCube(saved, c.at, c.x, c.warmToDo, c.redo),
    c.at,
    c.x,
    [],
    c.keyed,
  );
}

/** A serie tapped done, as the page will read it back: for what is asked of it meanwhile. */
export const flownSet = (
  position: number,
  s: Shown,
  durationS: number | null,
  perDb: boolean,
  endedAt: number,
): DoneSet => ({
  position,
  reps: s.reps,
  loadKg: s.kg === null ? null : String(s.kg),
  rir: null,
  durationS,
  warmup: s.warmup,
  loadEntry: perDb && s.kg !== null ? "per_dumbbell" : "total",
  restBeforeS: null,
  endedAt,
});

/** Which serie a RIR is of (W-129 (3)): its place, and its esercizio when not the lit one. */
export function whoseRir(r: Serie, lit: GymExercise | undefined): string {
  const n = r.e.done.filter((s) => !s.warmup && s.position < r.d.position).length + 1;
  const of = Math.max(r.e.proposed.length, workDone(r.e), n);
  return (r.e === lit ? "" : r.e.name + ", ") + training.gym.set(n, of);
}
