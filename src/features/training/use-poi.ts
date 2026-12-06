"use client";
/**
 * Palestra's verbs on an esercizio that change the session (ACT-15, TR-35): «Salta» and
 * «Cambia» (another exercise in its place), each told in the kit's toast with «Annulla»
 * (PAT-74). Split from Gym.tsx.
 */
import { useState } from "react";
import { training } from "@/i18n/training";
import type { DoneSet, GymActions, GymExercise } from "./Gym";
import { asInput } from "./gym-live";

const W = training.gym;

export function usePoi(p: {
  actions: Pick<GymActions, "swap" | "skip" | "drop" | "untick" | "tick">;
  catalog: readonly { id: string; name: string }[];
  /** The page's toast (`useToast`). */
  say: (text: string, undo?: () => unknown) => void;
}) {
  const [swapping, setSwapping] = useState<GymExercise | null>(null);

  const skip = async (e: GymExercise, on: boolean): Promise<boolean> => {
    if (!(await p.actions.skip(e.entryId, on))) return false;
    if (on) p.say(W.skipped(e.name), () => p.actions.skip(e.entryId, false));
    return true;
  };

  /** While «Cambia» is on, a picked exercise replaces it: true when it did. */
  const swapTo = async (exerciseId: string): Promise<boolean> => {
    if (!swapping) return false;
    const e = swapping;
    setSwapping(null);
    const was = await p.actions.swap(e.entryId, exerciseId);
    if (was) {
      const name = p.catalog.find((c) => c.id === exerciseId)?.name ?? "";
      p.say(W.swapped(e.name, name), () => p.actions.swap(e.entryId, was));
    }
    return true;
  };

  /** «Togli» the esercizio with its serie (Q-417 (a)): «Annulla» puts it back whole. */
  const drop = async (e: GymExercise): Promise<boolean> => {
    if (!(await p.actions.drop(e.entryId, true))) return false;
    p.say(W.dropped(e.name), () => p.actions.drop(e.entryId, false));
    return true;
  };

  /** «Togli» a serie: «Annulla» saves it again in its place, with its numbers and its times. */
  const take = async (e: GymExercise, d: DoneSet): Promise<boolean> => {
    if (!(await p.actions.untick(e.entryId, d.position))) return false;
    p.say(W.taken(e.name), () =>
      p.actions.tick(e.entryId, d.position, asInput(d), {
        startedAt: d.startedAt ?? null,
        endedAt: d.endedAt,
        sides: d.sides ?? null,
      }),
    );
    return true;
  };

  return { swapping, setSwapping, skip, swapTo, drop, take };
}
