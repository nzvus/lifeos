/**
 * Palestra, the sessione's box live (PAT-63, TR-07; Q-101 (a)): what the row of tiles says in
 * each state — the set of now, the serie just done against the last time and the record
 * (ACT-14, TR-22, TR-23), what comes next. Pure: the clock and the taps are `Gym.tsx`'s.
 */
import { F, type Fact } from "@lifeos/kit";
import { training } from "@/i18n/training";
import type { SetInput } from "@/core/training/write";
import type { DoneSet, GymExercise } from "./Gym";
import { setText } from "./present";

const W = training.gym;

export type NextSet = {
  warmup: boolean;
  /** Its place among its kind (1 = first) and how many are planned. */
  n: number;
  of: number;
  reps: number | null;
  loadKg: string | null;
  durationS: number | null;
};

/**
 * The set that comes now on an exercise: a proposed warm-up while no work set is done (unless
 * the ramp was skipped), else the next proposed work set — past the proposal, his last one again.
 */
export function nextSet(x: GymExercise, skipWarm = false): NextSet {
  const work = x.done.filter((d) => !d.warmup);
  const warm = x.done.filter((d) => d.warmup);
  const w = x.warmups[warm.length];
  if (work.length === 0 && !skipWarm && w)
    return {
      warmup: true,
      n: warm.length + 1,
      of: x.warmups.length,
      reps: w.reps,
      loadKg: w.loadKg,
      durationS: null,
    };
  const p = x.proposed[work.length] ?? work.at(-1) ?? x.proposed[0] ?? null;
  return {
    warmup: false,
    n: work.length + 1,
    of: Math.max(x.proposed.length, work.length + 1),
    reps: p?.reps ?? null,
    loadKg: p?.loadKg ?? null,
    durationS: p?.durationS ?? null,
  };
}

const signed = (n: number, text: string) => (n > 0 ? "+" : "−") + text;

/**
 * A serie against the same serie of the last time, in words, never a % (TR-22): «+1
 * ripetizione», «stesse ripetizioni», «+2,5 kg, −1 ripetizione»; "" with nothing to compare.
 */
export function versusLast(
  done: { reps: number | null; loadKg: string | null },
  last: { reps: number | null; loadKg: string | null } | undefined,
): string {
  if (!last || done.reps === null || last.reps === null) return "";
  const kg = Number(done.loadKg ?? 0) - Number(last.loadKg ?? 0);
  const r = done.reps - last.reps;
  const reps = r === 0 ? W.sameReps : signed(r, Math.abs(r) + " " + W.rep(Math.abs(r)));
  return kg === 0 ? reps : signed(kg, F.num(Math.abs(kg), "kg")) + ", " + reps;
}

/** The load as a record's key: «30», «62.5». */
export const loadKey = (kg: string | null) => String(Number(kg ?? 0));

/**
 * The serie just done as tiles (ACT-14): what it was, against the same serie of the last time,
 * and the most reps he ever did at that load (TR-23) — «nuovo» when this one passed it. A
 * warm-up says only what it was (TR-04).
 */
export function doneFacts(x: GymExercise, d: DoneSet): Fact[] {
  const said: Fact = { key: "just", label: W.justDone, shown: setText(d) };
  if (d.warmup) return [said];
  const k = x.done.filter((s) => !s.warmup && s.position < d.position).length;
  const vs = versusLast(d, x.lastSets[k]);
  const best = d.loadKg !== null ? x.records[loadKey(d.loadKg)] : undefined;
  return [
    said,
    ...(vs ? [{ key: "vs", label: W.vsLast, shown: vs }] : []),
    ...(best !== undefined && d.reps !== null && d.loadKg !== null
      ? [
          {
            key: "record",
            label: W.recordAt(F.num(Number(d.loadKg), "kg")),
            shown:
              d.reps > best ? d.reps + " · " + W.recordNew : best + " " + W.rep(best),
          },
        ]
      : []),
  ];
}

/** The clock as a tile: a set running, or the rest against its planned length («1:12 di 1:40»). */
export function clockFact(label: string, elapsedS: number, ofS: number | null): Fact {
  const c = (s: number) => F.clock(Math.max(0, Math.floor(s)));
  const over = ofS !== null && elapsedS > ofS;
  return {
    key: "clock",
    big: true,
    label: over ? W.restOver : label,
    shown:
      ofS === null
        ? c(elapsedS)
        : over
          ? "+" + c(elapsedS - ofS)
          : c(elapsedS) + W.of + c(ofS),
  };
}

/** A saved set as the form sends it, with what changed (ACT-13): the load as he types it. */
export function asInput(
  d: DoneSet,
  change: Partial<Pick<SetInput, "reps" | "loadKg" | "rir" | "durationS">> = {},
): SetInput {
  const perDumbbell = d.loadEntry === "per_dumbbell";
  return {
    reps: d.reps === null ? "" : String(d.reps),
    loadKg: d.loadKg === null ? "" : String(Number(d.loadKg) / (perDumbbell ? 2 : 1)),
    rir: d.rir == null ? "" : String(d.rir),
    durationS: d.durationS === null ? "" : String(d.durationS),
    warmup: d.warmup,
    perDumbbell,
    ...change,
  };
}

/** The exercise's index a cube part's key names (`id:index`, `session-cube.ts`). */
export const partIndex = (key: string) => Number(key.slice(key.lastIndexOf(":") + 1));
export const partKey = (x: GymExercise, i: number) => (x.exerciseId ?? "") + ":" + i;
