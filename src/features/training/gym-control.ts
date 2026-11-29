/**
 * Palestra's control (PAT-63, TR-07; his §16, Q-119…Q-121 (a)), pure: how far the session is
 * for the strip over the cube, what the key that is the clock says, the cube with what is
 * still to do drawn on it (a warm-up proposed, a serie put back «to do»), and the voto's
 * lowest criterion with what to do about it. The taps and the clock are `Gym.tsx`'s.
 */
import {
  F,
  type CubeData,
  type CubeSet,
  type DockStepTile,
  type LivePart,
} from "@lifeos/kit";
import { training } from "@/i18n/training";
import type { GymExercise, Phase } from "./Gym";
import { workDone } from "./gym-parts";
import { heightOf } from "./session-cube";

const W = training.gym;

/** An exercise's working sets as the session counts them: the proposed, or more when he did more. */
const planned = (e: GymExercise) => Math.max(e.proposed.length, workDone(e));

/**
 * The session's advancement (his §16: «non si vede l'avanzamento… per tutta la sessione»): the
 * working sets done of all, and one segment per esercizio — as wide as its sets, as full as
 * they are done, in its muscle's colour; a skipped one counts for nothing and is drawn faint.
 */
export function advance(
  exercises: readonly GymExercise[],
  at: number,
  hues: readonly (string | undefined)[],
): { made: number; total: number; parts: LivePart[] } {
  const live = exercises.filter((e) => !e.skipped);
  return {
    made: live.reduce((n, e) => n + workDone(e), 0),
    total: live.reduce((n, e) => n + planned(e), 0),
    parts: exercises.map((e, i) => {
      const size = Math.max(planned(e), 1);
      return {
        key: e.entryId,
        ...(hues[i] ? { hue: hues[i] } : {}),
        size,
        done: workDone(e) / size,
        ...(i === at ? { now: true } : {}),
        ...(e.skipped ? { off: true } : {}),
      };
    }),
  };
}

type Ramp = readonly { reps: number; loadKg: string }[];

/**
 * The ramps he can step through (Q-112 (a): one warm-up at a time), shortest first, one per
 * length: none, the engine's by length, and the proposed one in place of its own length.
 */
export function rampChoices(proposed: Ramp, byLength: readonly Ramp[]): Ramp[] {
  const by = new Map<number, Ramp>([[0, []]]);
  for (const r of byLength) if (!by.has(r.length)) by.set(r.length, r);
  by.set(proposed.length, proposed);
  return [...by.values()].sort((a, b) => a.length - b.length);
}

/** One warm-up more (+1) or fewer (−1) than `length`: the ramp's new length, or null at an end —
 * never under the warm-ups already done. */
export function rampStep(
  ramps: readonly Ramp[],
  length: number,
  dir: 1 | -1,
  done: number,
): number | null {
  const lengths = ramps.map((r) => r.length);
  const to =
    dir === 1
      ? lengths.find((n) => n > length)
      : lengths.filter((n) => n < length && n >= done).at(-1);
  return to ?? null;
}

const clock = (s: number) => F.clock(Math.max(0, Math.floor(s)));

/**
 * The key that is the clock (TR-07): a serie's seconds while it runs; in a pausa the rest
 * left, the key filling as it passes, then «+m:ss» over it; nothing before the first set.
 */
export function keyClock(
  phase: Phase,
  elapsedS: number,
): { clock?: string; share: number } {
  if (phase.kind === "set") return { clock: clock(elapsedS), share: 1 };
  if (phase.kind === "idle") return { share: 1 };
  return elapsedS > phase.seconds
    ? { clock: "+" + clock(elapsedS - phase.seconds), share: 1 }
    : {
        clock: clock(phase.seconds - elapsedS),
        share: Math.min(1, elapsedS / Math.max(1, phase.seconds)),
      };
}

/**
 * The session's cube with what is to do on the esercizio of now (PAT-106: proposed dashed): the
 * warm-ups still to do, each a dashed column before the working sets, and a done serie put
 * back «to do» («Rifai», Q-120 (a)) dashed in its own place. The other parts are untouched.
 */
export function liveCube(
  cube: CubeData,
  part: number,
  x: GymExercise | undefined,
  warmToDo: readonly { reps: number; loadKg: string }[],
  redo: number | null,
): CubeData {
  const p = cube.parts[part];
  if (!p || !x || (warmToDo.length === 0 && redo === null)) return cube;
  // a column's height is its e1RM against the part's record: read back from a proposed set
  const q = x.proposed[0];
  const shown = p.plan.find((s) => !s.warmup && s.pct != null && s.pct > 0);
  const top = heightOf(q?.reps ?? null, q?.loadKg != null ? Number(q.loadKg) : null);
  const ref = top !== null && shown?.pct ? top / shown.pct : null;
  const warm: CubeSet[] = warmToDo.map((w) => {
    const e = heightOf(w.reps, Number(w.loadKg));
    return {
      work: 0,
      label: w.reps + " × " + F.num(Number(w.loadKg), "kg"),
      load: F.n(Number(w.loadKg), 1),
      pct: ref !== null && e !== null ? e / ref : 0.3,
      reps: w.reps,
      warmup: true,
      planned: true,
    };
  });
  const sets = p.sets.map((s, i) => {
    if (i !== redo) return s;
    const { record: _record, rir: _rir, ...rest } = s;
    return { ...rest, planned: true };
  });
  const n = p.sets.length;
  // the last time behind each column of its own kind: a warm-up against a warm-up, never
  // against the first working set
  const lastWarm = p.last.filter((s) => s.warmup);
  const lastWork = p.last.filter((s) => !s.warmup);
  const none: CubeSet = { work: 0, label: "", pct: null };
  const last = [...sets, ...warm].map(
    (s) => (s.warmup ? lastWarm.shift() : lastWork.shift()) ?? none,
  );
  return {
    ...cube,
    parts: cube.parts.map((o, i) =>
      i !== part
        ? o
        : {
            ...o,
            sets: [...sets, ...warm],
            last: [...last, ...lastWork],
            // the plan keeps step with the sets: a warm-up has none beside it
            plan: [
              ...o.plan.slice(0, n),
              ...warm.map(() => ({ work: 0, label: "", warmup: true })),
              ...o.plan.slice(n),
            ],
          },
    ),
  };
}

/**
 * The voto's lowest criterion — the one that lost most points — and what to do about it
 * (his §16: «il voto più basso e quindi tipo consigli»; Q-121 (a)); a volume short of a muscle
 * names the exercise to add (TR-34). Null with no voto yet; nothing lost says so.
 */
export function lowestAdvice(
  parts: readonly {
    key?: string;
    name: string;
    short?: string;
    score: number;
    weight: number;
  }[],
  toAdd: readonly string[],
): { title: string; text: string } | null {
  if (parts.length === 0) return null;
  const lost = (p: { score: number; weight: number }) => p.weight * (1 - p.score) * 100;
  const worst = parts.reduce((m, p) => (lost(p) > lost(m) ? p : m));
  if (lost(worst) < 0.5)
    return toAdd[0]
      ? { title: W.adviceAdd, text: toAdd[0] }
      : { title: W.adviceVoto, text: W.adviceNone };
  const text = W.advice[worst.key as keyof typeof W.advice] ?? "";
  return {
    title: (worst.short ?? worst.name) + " −" + F.n(lost(worst), 0),
    text: worst.key === "volume" && toAdd[0] ? text + " · " + toAdd[0] : text,
  };
}

/**
 * The lit serie's two numbers as step tiles (− n +): its reps (or its seconds, five at a tap)
 * and its load, one load step at a tap — per dumbbell when so. A number at its least has no
 * «−»; a load not set starts from one step.
 */
export function stepTiles(s: {
  timed: boolean;
  reps: number | null;
  dur: number | null;
  /** As he types it: one dumbbell's when `perDb`. */
  kg: number | null;
  perDb: boolean;
  stepKg: number;
  put: (key: "reps" | "dur" | "kg", value: number) => void;
}): DockStepTile[] {
  const tile = (
    key: "reps" | "dur" | "kg",
    label: string,
    value: number | null,
    shown: (v: number) => string,
    step: number,
    least: number,
  ): DockStepTile => ({
    key,
    label,
    shown: value === null ? "—" : shown(value),
    ...(value !== null && value - step >= least
      ? { less: { aria: W.less(label), onClick: () => s.put(key, value - step) } }
      : {}),
    more: { aria: W.more(label), onClick: () => s.put(key, (value ?? 0) + step) },
  });
  return [
    s.timed
      ? tile("dur", W.seconds, s.dur, (v) => F.num(v, "s"), 5, 5)
      : tile("reps", W.reps, s.reps, String, 1, 1),
    tile(
      "kg",
      s.perDb ? W.perDumbbell : W.load,
      s.kg,
      (v) => F.num(v, "kg"),
      s.stepKg,
      0,
    ),
  ];
}
