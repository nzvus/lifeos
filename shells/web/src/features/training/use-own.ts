"use client";
/**
 * An exercise's own rest and setup as stepped in the gym (TR-07, Q-123 (a); TR-62): drawn at
 * once, the clock that runs on them follows, kept for the exercise; not stored, the number and
 * its clock go back. Split from Gym.tsx.
 */
import { useEffect, useRef, type RefObject } from "react";
import { rememberSet } from "./gym-parts";
import type { GymActions, GymExercise, Phase } from "./gym-types";
import { useShown } from "./use-shown";

export function useOwn(p: {
  sessionId: string;
  phase: Phase;
  setPhase: (phase: Phase) => void;
  /** When the set begins: a setup's end. */
  setStart: RefObject<number | null>;
  actions: Pick<GymActions, "rest" | "setup">;
  failed: (why: string) => void;
}) {
  const [rests, showRest] = useShown<number>();
  const [setups, showSetup] = useShown<number>();
  // the clock as it is when an answer comes, not as it was at the tap
  const clock = useRef(p.phase);
  useEffect(() => {
    clock.current = p.phase;
  });
  const restOf = (e: GymExercise) => rests[e.entryId] ?? e.restS;
  const setupOf = (e: GymExercise) => setups[e.entryId] ?? e.setupS;
  const follow = (x: GymExercise, seconds: number) => {
    const at = clock.current;
    if (at.kind !== "rest" && at.kind !== "setup") return;
    if (at.kind === "setup") {
      const from = at.from + seconds * 1000;
      p.setStart.current = from;
      rememberSet(p.sessionId, { entryId: x.entryId, from });
    }
    clock.current = { ...at, seconds };
    p.setPhase(clock.current);
  };
  const put =
    (kind: "rest" | "setup") => (x: GymExercise | undefined, seconds: number) => {
      if (!x) return;
      const at = clock.current;
      // the pausa that runs follows when it is this exercise's own; a setup always
      const runs = at.kind === kind && (at.kind === "setup" || at.seconds === restOf(x));
      if (runs) follow(x, seconds);
      const id = x.exerciseId;
      void (kind === "rest" ? showRest : showSetup)(
        x.entryId,
        seconds,
        () => (id ? p.actions[kind](id, seconds) : true),
        (why, last) => {
          const now = clock.current;
          if (runs && now.kind === kind && now.seconds === seconds)
            follow(x, last ?? (kind === "rest" ? x.restS : x.setupS));
          p.failed(why);
        },
      );
    };
  return { restOf, setupOf, putRest: put("rest"), putSetup: put("setup") };
}
