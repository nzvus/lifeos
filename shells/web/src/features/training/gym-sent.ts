/**
 * The sets done whose save has not landed (ADR-0070, TR-07, TR-13), pure: each with the id it is
 * stored by however often it is sent, its exercise, its own times and sides. They wait in the
 * order they were done and are drawn done on their own exercise; what is changed on one that may
 * be stored already is sent after it, as a change.
 */
import type { SetInput } from "@lifeos/core/training/write";
import { nextPosition } from "@lifeos/core/engines/training/sides";
import type { Shown } from "./gym-control";
import type { DoneSet, GymExercise, Sides } from "./gym-types";
import { flownSet } from "./use-rir";

/** What is changed of a set: its numbers, or one side's count (TR-13). */
export type Change = { input?: Partial<SetInput>; left?: number; right?: number };
export type Sent = {
  id: string;
  entryId: string;
  exerciseId: string | null;
  input: SetInput;
  startedAt: number | null;
  endedAt: number;
  sides: Sides | null;
  /** Asked, and not refused: it may be stored. */
  asked?: boolean;
  /** Changed since it was asked. */
  later?: Change | undefined;
  /** Taken off since it was asked. */
  off?: boolean;
  /** Stored, and where. */
  place?: number | undefined;
};

type On = Pick<GymExercise, "entryId" | "exerciseId" | "done">;
/** Its own exercise, still there: never another's put in its place («Cambia»). */
export const isOn = (s: Sent, e: On) =>
  s.entryId === e.entryId && s.exerciseId === e.exerciseId;

/** Where the page reads it, by its own start or end: another screen's set has others. */
export const readAt = (s: Sent, exercises: readonly On[]): number | undefined =>
  exercises
    .find((e) => isOn(s, e))
    ?.done.find(
      (d) =>
        d.endedAt === s.endedAt || (s.startedAt !== null && d.startedAt === s.startedAt),
    )?.position;

/** Has it something still to send? */
export const waits = (s: Sent) => s.place === undefined || !!s.later || !!s.off;

const both = (a: Change | undefined, b: Change): Change => ({
  ...a,
  ...b,
  ...((a?.input || b.input) && { input: { ...a?.input, ...b.input } }),
});

/** Its numbers with what was changed since. */
export function whole(s: Sent): Sent {
  const { later: c, ...rest } = s;
  if (!c) return s;
  const { left, right } = c;
  const sides = s.sides && {
    ...s.sides,
    ...(left !== undefined && { left }),
    ...(right !== undefined && { right }),
  };
  return { ...rest, input: { ...s.input, ...c.input }, sides };
}

/** Changed: at once while it was never asked, else sent after it. */
export const changedSent = (s: Sent, c: Change): Sent => {
  const next = { ...s, later: both(s.later, c) };
  return s.asked || s.place !== undefined ? next : whole(next);
};

const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));

/** As the page will read it back. */
export function asDone(sent: Sent, position: number): DoneSet {
  const { input, startedAt, endedAt, sides, id } = whole(sent);
  const [kg, reps, dur] = [input.loadKg, input.reps, input.durationS].map(num);
  const { warmup, perDumbbell } = input;
  const shown = {
    reps: reps!,
    kg: kg === null ? null : kg! * (perDumbbell ? 2 : 1),
    warmup,
  };
  const count = reps ?? dur ?? null;
  return {
    ...flownSet(position, shown, dur!, !!perDumbbell, endedAt, num(input.rir)),
    startedAt,
    sides: sides && {
      ...sides,
      left: sides.left ?? count,
      right: sides.right ?? count,
    },
    flown: { id, waits: waits(sent) },
  };
}

/** The exercises with the sets sent and not read back, each after the ones there. */
export const withSent = <E extends On>(
  exercises: readonly E[],
  sent: readonly Sent[],
): E[] =>
  exercises.map((e) => {
    const mine = sent.filter(
      (s) =>
        isOn(s, e) &&
        !s.off &&
        readAt(s, [e]) === undefined &&
        !e.done.some((d) => d.position === s.place),
    );
    if (mine.length === 0) return e;
    const done = [...e.done];
    for (const s of mine) done.push(asDone(s, s.place ?? nextPosition(done)));
    return { ...e, done };
  });

/** A set done as the cube draws it before the page reads it back (W-54 (1)). */
export const shownOf = (d: DoneSet): Shown => ({
  reps: d.reps,
  kg: d.loadKg === null ? null : Number(d.loadKg),
  warmup: d.warmup,
  ...(d.sides ? { sidesDone: 2 as const, sx: d.sides.left ?? null } : {}),
});
