"use client";
/**
 * What he typed for a set not done yet (its load, its reps or seconds) and the ramps' lengths he
 * chose, kept on the phone too: a phone drops the tab between sets (TR-07, Q-116 (a)). In the
 * session's one record (`gym-parts.ts`), gone with the set or the session. Split from Gym.tsx.
 */
import { useState } from "react";
import { stored } from "@lifeos/kit";
import { toDo, type Typed } from "./gym-live";
import { forgetGym, recallDraft, rememberDraft } from "./gym-parts";
import type { GymExercise } from "./gym-types";

/** Next's redirect to the day: the session finished or deleted, not a sign-in asked again. */
const toTheDay = (e: unknown) =>
  /;\/oggi[/;]/.test(String((e as { digest?: unknown } | null)?.digest));

export function useTyped(sessionId: string) {
  const [typed, setTyped] = useState<Typed>({ key: "" });
  // How many warm-ups he wants on an exercise, when not the proposed ones (Q-112 (a)).
  const [warmN, setWarmN] = useState<Record<string, number>>({});
  return {
    typed,
    setTyped,
    warmN,
    /** Numbers typed for a set to do. */
    type: (t: Typed) => {
      setTyped(t);
      rememberDraft(sessionId, { typed: t });
    },
    warm: (entryId: string, n: number) => {
      const by = { ...warmN, [entryId]: n };
      setWarmN(by);
      rememberDraft(sessionId, { warm: by });
    },
    /** On opening: as he left them; a set done meanwhile on another device takes its own away. */
    back: (exercises: readonly GymExercise[]) => {
      const { typed: t, warm } = recallDraft(sessionId);
      if (warm) setWarmN(warm);
      if (t && toDo(t.key, exercises)) setTyped(t);
      else if (t) rememberDraft(sessionId, { typed: undefined });
    },
    /** The set of `key` is done: its numbers are its own; the next one's stay. */
    done: (key: string) => {
      if (recallDraft(sessionId).typed?.key === key)
        rememberDraft(sessionId, { typed: undefined });
    },
    /** The session finished or deleted by `go`: true when it was, and nothing of it is kept
     * but a set never stored (`all`: nor that). */
    leave: async (go: () => Promise<unknown>, no: (why: string) => void, all = false) => {
      try {
        const over = await stored(go, no);
        if (over) forgetGym(sessionId, all);
        return over;
      } catch (e) {
        if (toTheDay(e)) forgetGym(sessionId, all);
        throw e;
      }
    },
  };
}
