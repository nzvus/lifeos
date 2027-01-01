/**
 * Gym's control (PAT-63, TR-07; his §16, Q-119…Q-121 (a)), pure: how far the session is
 * for the strip over the cube, what the key that is the clock says, the cube with what is
 * still to do drawn on it (a warm-up proposed, a set put back «to do»), and the score's
 * lowest criterion with what to do about it. The taps and the clock are `Gym.tsx`'s.
 */
import {
  F,
  type CubeData,
  type CubeSet,
  type DockStepTile,
  type LivePart,
} from "@lifeos/kit";
import { rackNext, type Rack } from "@lifeos/core/engines/training/equipment";
import { training } from "@/i18n/training";
import type { GymExercise, Phase } from "./Gym";
import { workDone } from "./gym-live";
import { heightOf } from "./session-cube";

const W = training.gym;

/** An exercise's working sets as the session counts them: the proposed, or more when he did more. */
const planned = (e: GymExercise) => Math.max(e.proposed.length, workDone(e));

/**
 * The session's advancement (his §16: «non si vede l'avanzamento… per tutta la sessione»): the
 * working sets done of all, and one segment per exercise — as wide as its sets, as full as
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

export type Ramp = readonly { reps: number; loadKg: string }[];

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
 * The key that is the clock (TR-07): a set's seconds while it runs; in a pausa the rest
 * left, the key filling as it passes, then «+m:ss» over it; nothing before the first set.
 */
export function keyClock(
  phase: Phase,
  elapsedS: number,
): { clock?: string; share: number } {
  if (phase.kind === "set") return { clock: clock(elapsedS), share: 1 };
  if (phase.kind === "idle") return { share: 1 };
  // the setup counts down to «via» and fills as it goes (TR-62)
  if (phase.kind === "setup")
    return {
      clock: clock(Math.max(0, phase.seconds - elapsedS)),
      share: Math.min(1, elapsedS / Math.max(1, phase.seconds)),
    };
  return elapsedS > phase.seconds
    ? { clock: "+" + clock(elapsedS - phase.seconds), share: 1 }
    : {
        clock: clock(phase.seconds - elapsedS),
        share: Math.min(1, elapsedS / Math.max(1, phase.seconds)),
      };
}

/** The key's colour is the state (PAT-63, his §20): dim while a pausa runs, the session's
 * colour while a set runs, green (none) when a tap starts — before a set, and from the
 * instant the pausa is over. */
export function keyTone(phase: Phase, elapsedS: number): "wait" | "work" | undefined {
  if (phase.kind === "set" || phase.kind === "setup") return "work";
  return phase.kind === "rest" && elapsedS <= phase.seconds ? "wait" : undefined;
}

/** The last time beside the lit set's numbers (his §20: «quanto avevo fatto prima»): that
 * set of his last time, as he types it — one dumbbell's load when so. */
export function withLast(
  steps: readonly DockStepTile[],
  last: { reps: number | null; loadKg: string | null } | undefined,
  perDb: boolean,
): DockStepTile[] {
  if (!last) return [...steps];
  const was: Record<string, string | null> = {
    reps: last.reps === null ? null : String(last.reps),
    kg: last.loadKg === null ? null : F.n(Number(last.loadKg) / (perDb ? 2 : 1), 1),
  };
  return steps.map((s) => (was[s.key] ? { ...s, was: was[s.key]! } : s));
}

/**
 * TR-62 (his W-105, 5 Dec: «quando finisce la pausa premo parti e c'è qualche secondo iniziale
 * per settarmi… che in realtà mi conta anche alla fine della serie»): the setup over, the set
 * runs from its end; the instant it ended, or null while it still counts.
 */
export function setupEnd(phase: Phase, now: number): number | null {
  if (phase.kind !== "setup") return null;
  const end = phase.from + phase.seconds * 1000;
  return now >= end ? end : null;
}

/**
 * One side at a time (TR-13; his W-129 (16), 5 Dec: «faccio una serie per lato alternando»): which
 * side a running set is on — 1, the change between them (0), 2 — by his taps, never by a guess
 * of how long a side takes: «Serie fatta» ends the first side, the change counts down, the second
 * side runs, a second tap ends the set. Null: not a set of two sides, or its first setup.
 */
export function sideStage(
  unilateral: boolean,
  phase: Phase["kind"],
  firstDone: boolean,
): 0 | 1 | 2 | null {
  if (!unilateral || (phase !== "set" && phase !== "setup")) return null;
  if (!firstDone) return phase === "set" ? 1 : null;
  return phase === "setup" ? 0 : 2;
}

/** An instant (epoch ms) as the hour on his clock, «07:12» (W-105: a past set by its hour). */
export function hourOf(ms: number): string {
  const d = new Date(ms);
  return F.time(d.getHours() * 60 + d.getMinutes());
}

/** A set's stored end (TR-62): his tap less the setup's seconds — the time to reach the phone
 * — never before a second after its start. */
export function setEnd(tap: number, setupS: number, startedAt: number | null): number {
  const end = tap - setupS * 1000;
  return startedAt === null ? end : Math.max(startedAt + 1000, end);
}

const SETUP_MAX_S = 60;

/** The setup's length as a step tile while it runs (TR-62): a second a tap, 0 … 60 s. */
export function setupTile(setupS: number, put: (setupS: number) => void): DockStepTile {
  return {
    key: "setup",
    label: W.setup,
    shown: F.num(setupS, "s"),
    ...(setupS > 0
      ? { less: { aria: W.setupLess, onClick: () => put(setupS - 1) } }
      : {}),
    ...(setupS < SETUP_MAX_S
      ? { more: { aria: W.setupMore, onClick: () => put(setupS + 1) } }
      : {}),
    // held, typed as the pausa's (W-251): a hold on it was only its «cos'è»
    typed: {
      value: String(setupS),
      grouped: true,
      time: true,
      least: 0,
      onSet: (s: number) => put(Math.min(SETUP_MAX_S, Math.round(s))),
    },
  };
}

export const REST_STEP_S = 15;
const REST_MAX_S = 600;

/** The pausa's length as a step tile after the key (TR-07, Q-123 (a)): 15 s a tap, onto the
 * next quarter of a minute, from 15 s to 10 min. */
export function restTile(restS: number, put: (restS: number) => void): DockStepTile {
  const less = Math.ceil(restS / REST_STEP_S) * REST_STEP_S - REST_STEP_S;
  const more = Math.floor(restS / REST_STEP_S) * REST_STEP_S + REST_STEP_S;
  return {
    key: "rest",
    label: W.rest,
    shown: F.clock(restS),
    ...(less >= REST_STEP_S
      ? { less: { aria: W.restLess, onClick: () => put(less) } }
      : {}),
    ...(more <= REST_MAX_S
      ? { more: { aria: W.restMore, onClick: () => put(more) } }
      : {}),
    // typed by hand (W-48): «1:30» or «90», within 15 s … 10 min
    typed: {
      value: F.clock(restS),
      grouped: true,
      time: true,
      onSet: (s: number) =>
        put(Math.min(REST_MAX_S, Math.max(REST_STEP_S, Math.round(s)))),
    },
  };
}

/**
 * The seconds left in the session (his §20, the strip «con il tempo»): each working set
 * still to do — its reps at his own seconds a rep (or its seconds) and the pausa after it —
 * and the change of exercise between the ones with work left. Warm-ups are not counted.
 */
export function secondsLeft<
  E extends {
    skipped: boolean;
    proposed: readonly { reps: number | null; durationS: number | null }[];
    done: readonly { warmup: boolean }[];
    restS: number;
  },
>(
  exercises: readonly E[],
  t: { secPerRep: number; transitionS: number },
  restOf: (e: E) => number = (e) => e.restS,
): number {
  let total = 0;
  let open = 0;
  for (const e of exercises) {
    if (e.skipped) continue;
    const todo = e.proposed.slice(workDone(e));
    if (todo.length === 0) continue;
    open++;
    todo.forEach((s, i) => {
      total += s.durationS ?? (s.reps ?? 0) * t.secPerRep;
      if (i < todo.length - 1) total += restOf(e);
    });
  }
  return Math.round(total + Math.max(0, open - 1) * t.transitionS);
}

/**
 * The session's cube with what is to do on the exercise of now (PAT-106: proposed dashed): the
 * warm-ups still to do, each a dashed column before the working sets. The other parts are
 * untouched.
 */
export function liveCube(
  cube: CubeData,
  part: number,
  x: GymExercise | undefined,
  warmToDo: readonly { reps: number; loadKg: string }[],
): CubeData {
  const p = cube.parts[part];
  if (!p || !x || warmToDo.length === 0) return cube;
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
  const sets = p.sets;
  const n = p.sets.length;
  // the last time behind each column of its own kind: a warm-up against a warm-up, never
  // against the first working set
  const lastWarm = p.last.filter((s) => s.warmup);
  const lastWork = p.last.filter((s) => !s.warmup);
  const none: CubeSet = { work: 0, label: "", pct: null };
  // an empty place keeps its kind, for a reader that matches by kind again (`columns`)
  const last = [...sets, ...warm].map((s) =>
    s.warmup
      ? (lastWarm.shift() ?? { ...none, warmup: true })
      : (lastWork.shift() ?? none),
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
 * The score's lowest criterion — the one that lost most points — and what to do about it
 * (his §16: «il voto più basso e quindi tipo consigli»; Q-121 (a)); a volume short of a muscle
 * names the exercise to add (TR-34). Null with no score yet; nothing lost says so.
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
      : { title: W.adviceScore, text: W.adviceNone };
  const text = W.advice[worst.key as keyof typeof W.advice] ?? "";
  return {
    title: (worst.short ?? worst.name) + " −" + F.n(lost(worst), 0),
    text: worst.key === "volume" && toAdd[0] ? text + " · " + toAdd[0] : text,
  };
}

/**
 * The one advice of now on the live screen (W-129 (30): «non vengono più dati consigli… dato il
 * contesto live»; MOD-52: never more than one). Before the session's first set, what came
 * before it (TR-26: beside, no number changed); then the score's lowest criterion and what to do,
 * or what to add (`lowestAdvice`). None while a set runs (TR-34: never during sets), and none
 * with nothing to say — nothing lost, nothing to add: the bars keep their room (PAT-102).
 */
export function liveAdvice(s: {
  running: boolean;
  fresh: boolean;
  before: readonly { label: string; shown: string; doubt?: boolean }[];
  parts: Parameters<typeof lowestAdvice>[0] | null;
  toAdd: readonly string[];
}): { title: string; text: string } | null {
  if (s.running) return null;
  if (s.fresh && s.before.length > 0)
    return {
      title: W.adviceBefore,
      // the low ones first: a line too long is cut at its end (VIS-10)
      text: [...s.before.filter((f) => f.doubt), ...s.before.filter((f) => !f.doubt)]
        .map((f) => f.label + " " + f.shown)
        .join(" · "),
    };
  if (s.parts) {
    const a = lowestAdvice(s.parts, s.toAdd);
    return a?.text === W.adviceNone ? null : a;
  }
  return s.toAdd[0] ? { title: W.adviceAdd, text: s.toAdd[0] } : null;
}

/**
 * The lit set's two numbers as step tiles (− n +): its reps (or its seconds, five at a tap)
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
  /** His dumbbells, kg each: the load's taps land on them (W-222). */
  rack?: Rack | null | undefined;
  put: (key: "reps" | "dur" | "kg", value: number) => void;
}): DockStepTile[] {
  // on his rack, the next pair from the load shown (a total: the pair's); past its ends, a step
  const pairs = s.rack?.map((x) => (s.perDb ? x : x * 2)) ?? null;
  const nextKg = (v: number, by: number) =>
    (pairs && rackNext(pairs, v, by > 0)) ?? v + by;
  const tile = (
    key: "reps" | "dur" | "kg",
    label: string,
    value: number | null,
    shown: (v: number) => string,
    step: number,
    least: number,
    /** A typed number's grain: the tap's step, or finer where he types what he lifted. */
    grain = step,
    /** Where a tap lands: one step away, or the load's next pair (`nextKg`). */
    next = (v: number, by: number) => v + by,
  ): DockStepTile => ({
    key,
    label,
    shown: value === null ? "—" : shown(value),
    ...(value !== null && next(value, -step) >= least
      ? { less: { aria: W.less(label), onClick: () => s.put(key, next(value, -step)) } }
      : {}),
    more: { aria: W.more(label), onClick: () => s.put(key, next(value ?? 0, step)) },
    // typed by hand (W-48): never under its least, on its grain
    typed: {
      value: value === null ? "" : F.input(value, 2),
      // a count, never a load (`groupedField`)
      ...(key !== "kg" ? { grouped: true } : { unit: "kg" }),
      time: key === "dur",
      least,
      onSet: (n: number) =>
        s.put(
          key,
          Math.max(least, Math.round(Math.round(n / grain) * grain * 100) / 100),
        ),
    },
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
      // TR-02 «typed as lifted»: a tap moves one step, a typed load stays what he typed
      // (W-222: on a 2,5 kg step his 8 kg became 7,5)
      0.01,
      nextKg,
    ),
  ];
}

/** A set as he set it on the keys: reps (or null), the whole load in kg (or null). */
export type Shown = {
  reps: number | null;
  kg: number | null;
  warmup: boolean;
  /** One side at a time (TR-13): how many of its two sides are done — 1 between his two taps. */
  sidesDone?: 1 | 2;
  /** What sx reached, when the keys moved after its tap: `reps` is then dx's. */
  sx?: number | null;
};

/** A column's height read back from the part's proposed sets (e1RM against its record). */
function refOf(p: CubeData["parts"][number], x: GymExercise): number | null {
  const q = x.proposed[0];
  const shown = p.plan.find((s) => !s.warmup && s.pct != null && s.pct > 0);
  const top = heightOf(q?.reps ?? null, q?.loadKg != null ? Number(q.loadKg) : null);
  return top !== null && shown?.pct ? top / shown.pct : null;
}

/** With no load, a column stands by its reps (TR-21, `session-cube.ts` `bareOf`): read back
 * from a set of the part already drawn with reps and a height. */
function bareRefOf(p: CubeData["parts"][number]): number | null {
  const seen = [...p.sets, ...p.plan].find(
    (s) => !s.warmup && !s.load && s.reps && s.pct != null && s.pct > 0,
  );
  return seen ? seen.reps! / seen.pct! : null;
}

const asSet = (
  s: Shown,
  ref: number | null,
  planned: boolean,
  bare: number | null = null,
): CubeSet => {
  const e = s.kg === null ? null : heightOf(s.reps, s.kg);
  return {
    work: s.kg !== null && s.reps !== null ? s.kg * s.reps : (s.reps ?? 0),
    label:
      s.kg !== null ? (s.reps ?? "") + " × " + F.num(s.kg, "kg") : String(s.reps ?? ""),
    ...(s.kg !== null ? { load: F.n(s.kg, 1) } : {}),
    pct:
      e !== null
        ? ref !== null
          ? e / ref
          : null
        : bare !== null && s.reps !== null
          ? s.reps / bare
          : null,
    // a pair done reads as what both sides reached (TR-13, `pairSides`)
    reps:
      s.sidesDone === 2 && s.reps !== null && s.sx != null
        ? Math.min(s.reps, s.sx)
        : s.reps,
    ...(s.warmup ? { warmup: true } : {}),
    ...(planned ? { planned: true } : {}),
    ...(s.sidesDone
      ? { sides: [s.sx ?? s.reps, s.sidesDone === 2 ? s.reps : null] as const }
      : {}),
  };
};

/**
 * What he sees before the server answers (W-54 (1), his 2 Dec «i grafici devono essere dinamici
 * e modificarsi istantaneamente… c'è un caricamento… rallenta tutto»): the series tapped done,
 * drawn done at once while they are saved behind; and the next column as the keys set it now.
 * Pure: the cube, the part, its exercise, those series, the next one as set (or null).
 */
export function withShown(
  cube: CubeData,
  part: number,
  x: GymExercise | undefined,
  done: readonly Shown[],
  next: Shown | null,
): CubeData {
  const p = cube.parts[part];
  if (!p || !x || (done.length === 0 && next === null)) return cube;
  const ref = refOf(p, x);
  const bare = bareRefOf(p);
  const sets = [...p.sets, ...done.map((s) => asSet(s, ref, false, bare))];
  let plan = p.plan;
  let shownSets = sets;
  if (next) {
    // the first column still to do: a warm-up to do among the sets, else the plan's next
    const w = sets.findIndex((s) => s.planned && s.warmup);
    if (w >= 0)
      shownSets = sets.map((s, i) =>
        i === w ? asSet({ ...next, warmup: true }, ref, true, bare) : s,
      );
    else if (plan[sets.length])
      plan = plan.map((s, i) => (i === sets.length ? asSet(next, ref, false, bare) : s));
  }
  return {
    ...cube,
    parts: cube.parts.map((o, i) => (i !== part ? o : { ...o, sets: shownSets, plan })),
  };
}

/** The last set that ended, across the exercises: after a reload the rest is rebuilt from it. */
export function lastEndedOf(exercises: readonly GymExercise[]) {
  return exercises
    .flatMap((e) => e.done.map((d) => ({ e, d })))
    .reduce<{ e: GymExercise; d: GymExercise["done"][number] } | null>(
      (m, s) => (s.d.endedAt !== null && s.d.endedAt > (m?.d.endedAt ?? 0) ? s : m),
      null,
    );
}

/** The next working set's place among his last time's (§20); −1: a warm-up, or none. */
export const lastIndex = (
  next: { warmup: boolean; n: number } | null | undefined,
): number => (next && !next.warmup ? next.n - 1 : -1);
