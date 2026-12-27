/**
 * The sets done whose save has not landed (ADR-0070, TR-07, TR-13), pure: each with the id it is
 * stored by however often it is sent, its exercise, its own times and sides. They wait in the
 * order they were done and are drawn done on their own exercise; what is changed on one that may
 * be stored already is sent after it, as a change. No `"use client"` file is
 * imported here: read by the server, it would put the gym in every page with a session (W-237).
 */
import type { SetInput } from "@lifeos/core/training/write";
import { nextPosition } from "@lifeos/core/engines/training/sides";
import type { Shown } from "./gym-control";
import type { DoneSet, GymExercise, Sides } from "./gym-types";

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
  /** Changed and stored: drawn over the page's row until the page is read again. */
  told?: Change;
  /** Taken off since it was asked. */
  off?: boolean;
  /** Put back after its «Togli» was sent: found taken off, it is stored again. */
  back?: boolean;
  /** Stored, and where. */
  place?: number | undefined;
};

type On = Pick<GymExercise, "entryId" | "exerciseId" | "done">;
/** Its own exercise, still there: never another's put in its place («Cambia»). */
export const isOn = (s: Sent, e: On) =>
  s.entryId === e.entryId && s.exerciseId === e.exerciseId;

/** Is this row it: by its id; a row read without one, by its own start or end. */
export const isRow = (s: Sent, d: DoneSet) =>
  d.id !== undefined
    ? d.id === s.id
    : d.endedAt === s.endedAt || (s.startedAt !== null && d.startedAt === s.startedAt);

/** Where the page reads it. */
export const foundAt = (s: Sent, exercises: readonly On[]): number | undefined =>
  exercises.find((e) => isOn(s, e))?.done.find((d) => isRow(s, d))?.position;

/** It waits, and its exercise is no more in the session (another device's «Cambia», «Togli»). */
export const isAstray = (s: Sent, exercises: readonly On[]) =>
  waits(s) && !s.off && !exercises.some((e) => isOn(s, e));

/** What the phone kept, read back: is it a set that can be sent? */
export const isSent = (v: unknown): v is Sent => {
  const s = v as Partial<Sent> | null;
  const n = s?.input as Partial<Record<string, unknown>> | null | undefined;
  return (
    typeof s?.id === "string" &&
    typeof s.entryId === "string" &&
    typeof s.endedAt === "number" &&
    ["reps", "loadKg", "rir", "durationS"].every((k) => typeof n?.[k] === "string")
  );
};

/** Has it something still to send? */
export const waits = (s: Sent) => s.place === undefined || !!s.later || !!s.off;

const both = (a: Change | undefined, b: Change): Change => ({
  ...a,
  ...b,
  ...((a?.input || b.input) && { input: { ...a?.input, ...b.input } }),
});

/** What waited on it is stored. */
export const landed = (s: Sent): Sent =>
  s.later ? { ...whole(s), told: both(s.told, s.later) } : s;

/** What is asked first of what waits: its numbers together, or, one refused among them (`one`),
 * one alone, the load with how it is typed; then a side. */
export const firstOf = ({ input, left, right }: Change, one: boolean): Change => {
  if (!input) return left !== undefined ? { left } : { right: right! };
  const { perDumbbell, ...rest } = input;
  const [n] = Object.entries(rest);
  if (!one || !n) return { input };
  return {
    input: { [n[0]]: n[1], ...(n[0] === "loadKg" && { perDumbbell: !!perDumbbell }) },
  };
};

/** That much answered, stored or refused; a number tapped again since waits still. */
export const settled = (s: Sent, c: Change, stored: boolean): Sent => {
  const { input = {}, ...sides } = s.later ?? {};
  const { input: said = {}, ...side } = c;
  // the load and how it is typed are one number
  const load = (i: Partial<SetInput>) => i.loadKg + (i.perDumbbell ? "×2" : "");
  const less = <T extends object>(now: T, was: Partial<T>, same = false) =>
    Object.fromEntries(
      Object.entries(now).filter(([key, v]) => {
        const k = key as keyof T;
        const its = k === "loadKg" || k === "perDumbbell";
        return !(k in was) || (its ? !same : v !== was[k]);
      }),
    );
  const still = less(input, said, load(input) === load(said));
  const later: Change = {
    ...less(sides, side),
    ...(Object.keys(still).length > 0 && { input: still }),
  };
  return {
    ...(stored ? landed({ ...s, later: c }) : s),
    later: Object.keys(later).length > 0 ? later : undefined,
  };
};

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

/** Stored again, a new set: one taken off never comes back under its id. */
export const afresh = (s: Sent): Sent => {
  const { asked: _a, off: _o, back: _b, place: _p, ...rest } = whole(s);
  return { ...rest, id: crypto.randomUUID() };
};

/** Changed: at once while it was never asked, else sent after it. */
export const changedSent = (s: Sent, c: Change): Sent => {
  const next = { ...s, later: both(s.later, c) };
  return s.asked || s.place !== undefined ? next : whole(next);
};

/** A set tapped done, as the page will read it back: for what is asked of it meanwhile. */
export const flownSet = (
  position: number,
  s: Shown,
  durationS: number | null,
  perDb: boolean,
  endedAt: number,
  rir: number | null = null,
): DoneSet => ({
  position,
  reps: s.reps,
  loadKg: s.kg === null ? null : String(s.kg),
  rir: s.warmup ? null : rir,
  durationS,
  warmup: s.warmup,
  loadEntry: perDb && s.kg !== null ? "per_dumbbell" : "total",
  restBeforeS: null,
  endedAt,
});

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
    id,
    ...flownSet(position, shown, dur!, !!perDumbbell, endedAt, num(input.rir)),
    startedAt,
    sides: sides && {
      ...sides,
      left: sides.left ?? count,
      right: sides.right ?? count,
    },
    flown: true,
  };
}

/** The page's row, what is changed on it and not read back drawn over it: only that. */
function under(d: DoneSet, s: Sent): DoneSet {
  if (!s.later && !s.told) return d;
  const { input = {}, ...side } = both(s.told, s.later ?? {});
  const now = asDone({ ...s, input: { ...s.input, ...input } }, d.position);
  return {
    ...d,
    id: s.id,
    ...(input.reps !== undefined && { reps: now.reps }),
    ...(input.durationS !== undefined && { durationS: now.durationS }),
    ...(input.rir !== undefined && { rir: now.rir }),
    ...(input.loadKg !== undefined && { loadKg: now.loadKg, loadEntry: now.loadEntry }),
    ...(d.sides && { sides: { ...d.sides, ...side } }),
  };
}

/** The exercises with the sets sent and not read back, each after the ones there; one read back is
 * the page's row, less what waits on it: its changes, its «Togli». */
export const withSent = <E extends On>(
  exercises: readonly E[],
  sent: readonly Sent[],
): E[] =>
  exercises.map((e) => {
    const mine = sent.filter((s) => isOn(s, e));
    if (mine.length === 0) return e;
    const done = e.done.flatMap((d) => {
      const s = mine.find((o) => isRow(o, d));
      if (s?.off) return [];
      return [s ? under(d, s) : d];
    });
    for (const s of mine)
      if (!s.off && !e.done.some((d) => isRow(s, d) || d.position === s.place))
        done.push(asDone(s, s.place ?? nextPosition(done)));
    return { ...e, done };
  });

/** A set done as the cube draws it before the page reads it back (W-54 (1)). */
export const shownOf = (d: DoneSet): Shown => ({
  reps: d.reps,
  kg: d.loadKg === null ? null : Number(d.loadKg),
  warmup: d.warmup,
  ...(d.sides ? { sidesDone: 2 as const, sx: d.sides.left ?? null } : {}),
});
