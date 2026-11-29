"use client";
/**
 * Palestra's verbs on an esercizio that change the session (ACT-15, TR-35): «Salta» and
 * «Cambia» (another exercise in its place), each told in the kit's toast with «Annulla»
 * (PAT-74). Split from Gym.tsx.
 */
import { useState } from "react";
import { training } from "@/i18n/training";
import type { GymActions, GymExercise } from "./Gym";

const W = training.gym;

export function usePoi(p: {
  actions: Pick<GymActions, "swap" | "skip">;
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

  return { swapping, setSwapping, skip, swapTo };
}
