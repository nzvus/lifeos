"use client";
/**
 * Gym's verbs on an exercise that change the session (ACT-15, TR-35): «Salta» and
 * «Cambia» (another exercise in its place), each told in the kit's toast with «Annulla»
 * (PAT-74); one not stored says so (`no`). Split from Gym.tsx.
 */
import { useState } from "react";
import { stored } from "@lifeos/kit";
import { training } from "@/i18n/training";
import type { DoneSet, GymActions, GymExercise } from "./Gym";
import { asInput } from "./gym-live";

const W = training.gym;

export function usePoi(p: {
  actions: Pick<GymActions, "swap" | "skip" | "drop" | "untick" | "tick" | "add">;
  catalog: readonly { id: string; name: string }[];
  /** The page's toast (`useToast`). */
  say: (text: string, undo?: () => unknown) => void;
  /** Why a verb was not done, in words. */
  no: (why: string) => void;
}) {
  const [swapping, setSwapping] = useState<GymExercise | null>(null);

  const skip = async (e: GymExercise, on: boolean): Promise<boolean> => {
    if (!(await stored(() => p.actions.skip(e.entryId, on), p.no))) return false;
    if (on) p.say(W.skipped(e.name), () => p.actions.skip(e.entryId, false));
    return true;
  };

  /** While «Cambia» is on, a picked exercise replaces it: true when it did. */
  const swapTo = async (exerciseId: string): Promise<boolean> => {
    if (!swapping) return false;
    const e = swapping;
    setSwapping(null);
    // it answers the exercise there was; none: refused
    const got: { was: string | null } = { was: null };
    const swap = async (id: string) =>
      (got.was = await p.actions.swap(e.entryId, id)) !== null;
    if (await stored(() => swap(exerciseId), p.no)) {
      const was = got.was!;
      const name = p.catalog.find((c) => c.id === exerciseId)?.name ?? "";
      p.say(W.swapped(e.name, name), () => swap(was));
    }
    return true;
  };

  /** «Togli» the exercise with its set (Q-417 (a)): «Annulla» puts it back whole. */
  const drop = async (e: GymExercise): Promise<boolean> => {
    if (!(await stored(() => p.actions.drop(e.entryId, true), p.no))) return false;
    p.say(W.dropped(e.name), () => p.actions.drop(e.entryId, false));
    return true;
  };

  /** «Togli» a set: «Annulla» saves it again in its place, with its numbers and its times. */
  const take = async (e: GymExercise, d: DoneSet): Promise<boolean> => {
    if (!(await stored(() => p.actions.untick(e.entryId, d.position), p.no)))
      return false;
    p.say(W.taken(e.name), () =>
      p.actions.tick(e.entryId, d.position, asInput(d), {
        startedAt: d.startedAt ?? null,
        endedAt: d.endedAt,
        sides: d.sides ?? null,
      }),
    );
    return true;
  };

  /** «+»: another exercise at the session's end. */
  const add = (sessionId: string, exerciseId: string) =>
    stored(() => p.actions.add(sessionId, exerciseId), p.no);

  return { swapping, setSwapping, skip, swapTo, drop, take, add };
}
