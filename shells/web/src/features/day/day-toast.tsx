"use client";
/**
 * The day's one toast (PAT-74, PAT-21): what happened, for 5 s, its «Annulla» and at most one more
 * choice; and the day's saves asked, a refusal and an answer that never came said each in its own
 * words (W-280, ADR-0070): after the second nobody knows if it is stored.
 *
 * It outlives the day (W-280 (3)): a day turned is drawn anew, so what the day left still says is
 * told to the one on screen, or waits for the next. There it names its own day first, and its
 * «Annulla» is still the act's, by its token: it puts back what it wrote, whatever day is shown.
 */
import { useEffect, useRef, useState } from "react";
import { F, KeyToast, stored, TOAST_MS, useUndos } from "@lifeos/kit";
import { oneAdd } from "@/features/add/one-add";
import { repeat as W } from "@/i18n/repeat";

type Undo = () => unknown;
export type DayToast = {
  text: string;
  undo?: Undo | undefined;
  /** A second choice beside «Annulla» (PAT-74 changed, proposal §23 Q2). */
  alt?: { label: string; run: () => Promise<unknown> };
};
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

/** `oneAdd`, whose null is both a no and no answer: here no answer throws, as any save's does. */
export async function addOnce<T>(
  what: Parameters<typeof oneAdd>[0],
  send: (id: string) => Promise<T>,
): Promise<T | null> {
  let lost: { why: unknown } | null = null as { why: unknown } | null;
  const done = await oneAdd(what, (id) =>
    send(id).catch((why: unknown) => {
      lost = { why };
      throw why;
    }),
  );
  if (lost) throw lost.why;
  return done;
}

/** A toast, the day it is about, and how long it still shows. */
type Told = { t: DayToast; day: string | undefined; left: number };
/** The pieces on screen that can draw it, in order: the first does, and hands it on as it goes. */
const hosts: ((x: Told) => void)[] = [];
/** Told with no day on screen: the next one says it. */
let waiting: { x: Told; since: number } | null = null;
/** How long it waits: a day that loads slowly, not a later visit. */
const WAIT_MS = 10_000;

function tell(x: Told) {
  if (hosts[0]) hosts[0](x);
  else waiting = { x, since: Date.now() };
}

/** Says a thing of this day, on the day on screen when it is said. */
export const sayOf = (day: string | undefined) => (t: DayToast) =>
  tell({ t, day, left: TOAST_MS });

/** A day's `say` and `ask`, and the `toast` to draw once: by every piece that says something. */
export function useDayToast(day: string | undefined) {
  /** What shows, as it was told; `undo`: its «Annulla» made to work once. */
  const [shown, setShown] = useState<{ x: Told; undo: Undo | undefined } | null>(null);
  const now = useRef<{ x: Told; until: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // each «Annulla» is the toast's and Ctrl+Z's, run once (`useUndos`, W-258)
  const keep = useUndos();
  const show = (x: Told | null, undo?: Undo) => {
    clearTimeout(timer.current);
    now.current = x && { x, until: Date.now() + x.left };
    setShown(x && { x, undo });
    if (x) timer.current = setTimeout(() => show(null), x.left);
  };
  // the same at every draw: it reads only refs, `keep` and the state's setter
  const host = useRef((x: Told) => {
    const run = x.t.undo;
    let lost = false;
    const undo = keep(
      run &&
        (async () => {
          if (now.current?.x.t.undo === run) show(null);
          lost = true;
          const done = await run();
          lost = false;
          return done;
        }),
      // not done: why; its answer lost, the same «Annulla» again
      (text, again) => {
        const t = lost ? { text: W.unanswered, undo: run } : { text };
        const why = { t, day: x.day, left: TOAST_MS };
        // left meanwhile, its undos went with it: the day on screen keeps this one anew
        if (hosts.includes(host.current)) show(why, again);
        else tell(why);
      },
    );
    show(x, undo);
  });
  useEffect(() => {
    const mine = host.current;
    hosts.push(mine);
    if (waiting && hosts[0] === mine) {
      const { x, since } = waiting;
      waiting = null;
      if (Date.now() - since < WAIT_MS) mine(x);
    }
    return () => {
      hosts.splice(hosts.indexOf(mine), 1);
      const last = now.current;
      show(null);
      if (last) tell({ ...last.x, left: last.until - Date.now() });
    };
  }, []);
  const say = sayOf(day);
  /** A save's answer; null once the toast has said why it is not there. */
  const ask = <T,>(save: Save<T>) => answered(save, (text) => say({ text }));
  const { t: toast, day: of } = shown?.x ?? {};
  const drawn = shown && toast && (
    <KeyToast
      stamp={shown}
      // «questo giorno», «previsti tolti»: said on another day, of which one
      text={(of && of !== day ? F.dayShort(of) + " · " : "") + toast.text}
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
