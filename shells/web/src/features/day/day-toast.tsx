"use client";
/**
 * The day's one toast (PAT-74, PAT-21): what happened, for 5 s, its «Annulla» and at most one more
 * choice; and the day's saves asked, a refusal and an answer that never came said each in its own
 * words (W-280, ADR-0070): after the second nobody knows if it is stored.
 */
import { useRef, useState } from "react";
import { KeyToast, stored, TOAST_MS, useUndos } from "@lifeos/kit";
import { repeat as W } from "@/i18n/repeat";

export type DayToast = {
  text: string;
  undo?: () => unknown;
  /** A second choice beside «Annulla» (PAT-74 changed, proposal §23 Q2). */
  alt?: { label: string; run: () => Promise<unknown> };
};
type Say = (t: DayToast) => void;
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

export function useDayToast() {
  const [toast, setToast] = useState<DayToast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // each «Annulla» is the toast's and Ctrl+Z's, run once (`useUndos`, W-258)
  const keep = useUndos();
  const show = (t: DayToast) => {
    clearTimeout(timer.current);
    setToast(t);
    timer.current = setTimeout(() => setToast(null), TOAST_MS);
  };
  const say: Say = ({ undo: run, ...t }) => {
    const undo = keep(
      run &&
        (() => {
          setToast((now) => (now?.undo === undo ? null : now));
          return run();
        }),
      // not done: why; its answer lost, the same «Annulla» again
      (text, again) => show(again ? { text: W.unanswered, undo: again } : { text }),
    );
    show({ ...t, ...(undo ? { undo } : {}) });
  };
  /** A save's answer; null once the toast has said why it is not there. */
  const ask = <T,>(save: Save<T>) => answered(save, (text) => say({ text }));
  const drawn = toast && (
    <KeyToast
      stamp={toast}
      text={toast.text}
      keys={[
        ...(toast.alt
          ? [
              {
                label: toast.alt.label,
                onPress: () => {
                  setToast(null);
                  void toast.alt!.run();
                },
              },
            ]
          : []),
        ...(toast.undo ? [{ label: "Annulla", onPress: () => void toast.undo!() }] : []),
      ]}
    />
  );
  return { say, ask, keep, toast: drawn };
}
