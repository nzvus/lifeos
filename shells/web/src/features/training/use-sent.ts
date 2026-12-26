"use client";
/**
 * The clock the phone kept (TR-07, TR-13) and the sets sent whose save has not landed (ADR-0070):
 * one refused, or whose answer never came, is on the key again with its own start, end, sides and
 * numbers until «Serie fatta» saves it; then what ran goes on. Split from Gym.tsx.
 */
import { useEffect, useRef, useState, type RefObject } from "react";
import type { Typed } from "./gym-live";
import {
  forgetGym,
  forgetSent,
  isRead,
  recallSent,
  recallSet,
  rememberSent,
  rememberSet,
  restAfterLast,
  resumed,
  type FirstSide,
  type Sent,
} from "./gym-parts";
import type { GymExercise, Phase } from "./gym-types";
import type { useTyped } from "./use-typed";

export function useSent(p: {
  session: { id: string; warmupRestS: number; transitionS: number };
  live: boolean;
  exercises: GymExercise[];
  /** The seconds between «Parti», or sx's end, and the clock. */
  placing: (e: GymExercise) => number;
  setAt: (at: number) => void;
  setPhase: (phase: Phase) => void;
  setStart: RefObject<number | null>;
  first: RefObject<FirstSide | null>;
  draft: ReturnType<typeof useTyped>;
}) {
  const { exercises, setStart, first } = p;
  const { id } = p.session;
  const [again, setAgain] = useState<Sent | null>(null);
  // the ones whose answer may still come
  const flying = useRef(new Set<string>());

  const clear = () => {
    setAgain(null);
    first.current = null;
    setStart.current = null;
  };
  const waiting = () =>
    recallSent(id).filter(
      (s) =>
        !flying.current.has(s.id) &&
        !isRead(s, exercises) &&
        exercises.some((e) => e.entryId === s.entryId),
    );
  /** `s` on the key again: a tap saves it as it was done. */
  const bring = (s: Sent) => {
    setAgain(s);
    setStart.current = s.from;
    first.current = s.first ?? null;
    p.setAt(exercises.findIndex((e) => e.entryId === s.entryId));
    p.setPhase({ kind: "set", from: s.from });
  };
  /** The set begun goes on, on its own exercise; none: false. */
  const clockOn = (): boolean => {
    const begun = resumed(recallSet(id), exercises);
    if (!begun) return false;
    const { at, from, setup } = begun;
    first.current = begun.first ?? null;
    p.setAt(at);
    setStart.current = from;
    // still in its setup (TR-62)
    const seconds = p.placing(exercises[at]!);
    if (setup) p.setPhase({ kind: "setup", from: from - seconds * 1000, seconds });
    else p.setPhase({ kind: "set", from });
    return true;
  };
  /** What comes first: a set not saved, else the one begun; neither: false. */
  const goOn = (): boolean => {
    clear();
    const [s] = waiting();
    if (!s) return clockOn();
    bring(s);
    return true;
  };
  const toRest = () => {
    const rest = restAfterLast(exercises, p.session);
    p.setPhase(rest ? { kind: "rest", ...rest } : { kind: "idle" });
  };

  // On opening: a set not saved, or begun, before a reload; else the rest after the last saved one.
  useEffect(() => {
    if (!p.live) return forgetGym(id);
    p.draft.back(exercises);
    for (const s of recallSent(id)) if (isRead(s, exercises)) forgetSent(id, s.id);
    if (goOn()) return;
    rememberSet(id, null);
    toRest();
    // Once, on opening: later phases come from his taps.
  }, []);

  // the page read it back: it had landed, only its answer was lost; or its exercise was taken off
  const landed = !!again && isRead(again, exercises);
  const gone = !!again && !exercises.some((e) => e.entryId === again.entryId);
  useEffect(() => {
    if (!again || (!landed && !gone)) return;
    if (landed) {
      forgetSent(id, again.id);
      p.draft.landed(again.typed.key);
    }
    if (!goOn()) toRest();
    // only these two matter
  }, [landed, gone]);

  return {
    again,
    goOn,
    send: (s: Sent) => {
      flying.current.add(s.id);
      rememberSent(id, s);
    },
    saved: (s: Sent) => {
      flying.current.delete(s.id);
      forgetSent(id, s.id);
      p.draft.landed(s.typed.key);
    },
    failed: (s: Sent) => {
      flying.current.delete(s.id);
      bring(s);
    },
    /** Its numbers changed before it is sent again. */
    retype: (s: Sent, typed: Typed) => {
      setAgain({ ...s, typed });
      rememberSent(id, { ...s, typed });
    },
    /** «Annulla»: the set on the key is thrown away. */
    cancel: () => {
      if (again) forgetSent(id, again.id);
      else rememberSet(id, null);
      if (!goOn()) toRest();
    },
    /** Another exercise picked: a set not saved waits on its own. */
    pick: (at: number) => {
      const to = exercises[at]?.entryId;
      if (again && again.entryId !== to) {
        clear();
        if (!clockOn()) toRest();
      }
      const s = setStart.current === null && waiting().find((w) => w.entryId === to);
      if (s) bring(s);
      p.setAt(at);
    },
  };
}
