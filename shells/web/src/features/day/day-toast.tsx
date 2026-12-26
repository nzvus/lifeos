"use client";
/**
 * The day's one toast (PAT-74, PAT-21): what happened, for 5 s, its «Annulla» and at most one more
 * choice; and the day's saves asked, a refusal and an answer that never came said each in its own
 * words (W-280, ADR-0070): after the second nobody knows if it is stored.
 *
 * It outlives the day (W-280 (3)): a day turned is drawn anew, so what a day left behind says goes
 * to the day on screen, or waits here for the next. Its «Annulla» is still the act's own, by its
 * token: it puts back what it wrote, whatever the day shown.
 */
import { useEffect, useRef, useState } from "react";
import { KeyToast, stored, TOAST_MS, useUndos } from "@lifeos/kit";
import { repeat as W } from "@/i18n/repeat";

export type DayToast = {
  text: string;
  undo?: Undo;
  /** A second choice beside «Annulla» (PAT-74 changed, proposal §23 Q2). */
  alt?: { label: string; run: () => Promise<unknown> };
};
type Say = (t: DayToast) => void;
type Undo = () => unknown;
type Save<T> = () => Promise<T | null> | undefined;

/**
 * A save's answer; null once `no` has why, in words: refused (`refusal`, else the kit's own), or
 * never answered.
 */
async function answered<T>(
  save: Save<T>,
  no: (why: string) => void,
  refusal?: string,
): Promise<T | null> {
  const got: { done: T | null } = { done: null };
  await stored(
    async () => (got.done = (await save()) ?? null) !== null || (refusal ?? false),
    no,
    W.unanswered,
  );
  return got.done;
}

/** A field's save: null once `said`, or why it is not saved, for the field to tell. */
export async function askField<T>(
  save: Save<T>,
  said: (done: T) => void,
  refusal?: string,
): Promise<string | null> {
  let why: string | null = null;
  const done = await answered(save, (w) => void (why = w), refusal);
  if (done !== null) said(done);
  return why;
}

/** The day on screen, which says it; null while another one loads. */
let day: Say | null = null;
/** Said with no day on screen, or on one left while it showed. */
let waiting: { t: DayToast; since: number } | null = null;
/** How long it waits: a day that loads slowly, not a later visit. */
const WAIT_MS = 10_000;

/** Says it on the day on screen, whichever day it is about. */
const say: Say = (t) => {
  if (day) day(t);
  else waiting = { t, since: Date.now() };
};

export function useDayToast() {
  /** What shows, as it was said; `undo`: its «Annulla» made to work once. */
  const [shown, setShown] = useState<{ said: DayToast; undo?: Undo } | null>(null);
  const said = useRef<DayToast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // each «Annulla» is the toast's and Ctrl+Z's, run once (`useUndos`, W-258)
  const keep = useUndos();
  const show = (t: DayToast | null, undo?: Undo) => {
    clearTimeout(timer.current);
    said.current = t;
    setShown(t && { said: t, ...(undo ? { undo } : {}) });
    if (t) timer.current = setTimeout(() => show(null), TOAST_MS);
  };
  // hears `say` while this day is on screen: what it uses is the same at every draw
  const here = useRef<Say>((t) => {
    const run = t.undo;
    let lost = false;
    const undo = keep(
      run &&
        (async () => {
          if (said.current?.undo === run) show(null);
          lost = true;
          const done = await run();
          lost = false;
          return done;
        }),
      (text, again) => {
        const why = lost && run ? { text: W.unanswered, undo: run } : { text };
        // the day left meanwhile took its undos with it: the one on screen keeps this one anew
        if (day === here.current) show(why, again);
        else say(why);
      },
    );
    show(t, undo);
  });
  useEffect(() => {
    const mine = here.current;
    day = mine;
    const left = waiting;
    waiting = null;
    if (left && Date.now() - left.since < WAIT_MS) mine(left.t);
    return () => {
      clearTimeout(timer.current);
      if (day === mine) day = null;
      if (said.current) say(said.current);
    };
  }, []);
  /** A save's answer; null once the toast has said why it is not there. */
  const ask = <T,>(save: Save<T>) => answered(save, (text) => say({ text }));
  const toast = shown?.said;
  const drawn = shown && toast && (
    <KeyToast
      stamp={shown}
      text={toast.text}
      keys={[
        ...(toast.alt
          ? [
              {
                label: toast.alt.label,
                onPress: () => {
                  show(null);
                  void toast.alt!.run();
                },
              },
            ]
          : []),
        ...(shown.undo ? [{ label: "Annulla", onPress: () => void shown.undo!() }] : []),
      ]}
    />
  );
  return { say, ask, keep, toast: drawn };
}
