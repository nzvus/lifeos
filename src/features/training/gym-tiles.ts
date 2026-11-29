/**
 * Palestra's tiles that are changed where they are (PAT-13, ACT-13): a number held becomes a
 * field, a choice a drop-down; leaving saves. The saves are the caller's (`Gym.tsx`): a set not
 * yet done keeps its numbers on the phone, a saved one goes to the server with its times kept.
 */
import { F, type Fact } from "@lifeos/kit";
import { training } from "@/i18n/training";
import type { SetInput } from "@/core/training/write";
import type { DoneSet, GymExercise } from "./Gym";
import { asInput } from "./gym-live";
import { workDone } from "./gym-parts";

const W = training.gym;
type Save<T> = (value: T) => Promise<string | null>;

const options = (words: readonly string[], from: number) =>
  words.map((label, i) => ({ value: String(i + from), label }));
const RIR = options(W.rirOptions, 0);
const READY = options(W.readyOptions, 1);

/** A number's tile, held to change. */
export const numberFact = (
  key: string,
  label: string,
  value: number | null,
  unit: string,
  save: Save<number>,
): Fact => ({
  key,
  label,
  shown: value === null ? "—" : unit ? F.num(value, unit) : String(value),
  edit: { value: value ?? 0, save },
});

/** Reps and seconds are whole: the refusal in words, else the save's answer. */
export const whole =
  (save: Save<number>): Save<number> =>
  async (v) =>
    Number.isInteger(v) ? save(v) : W.whole;

/** A set's two numbers as tiles: its reps (or its seconds), its load — per dumbbell when so. */
export function setFacts(s: {
  timed: boolean;
  reps: number | null;
  durationS: number | null;
  /** As he types it: one dumbbell's when `perDumbbell`. */
  kg: number | null;
  perDumbbell: boolean;
  save: (key: "reps" | "durationS" | "loadKg", value: number) => Promise<string | null>;
}): Fact[] {
  return [
    s.timed
      ? numberFact(
          "dur",
          W.seconds,
          s.durationS,
          "s",
          whole((v) => s.save("durationS", v)),
        )
      : numberFact(
          "reps",
          W.reps,
          s.reps,
          "",
          whole((v) => s.save("reps", v)),
        ),
    numberFact("kg", s.perDumbbell ? W.perDumbbell : W.load, s.kg, "kg", (v) =>
      s.save("loadKg", v),
    ),
  ];
}

type Change = (e: GymExercise, d: DoneSet, input: SetInput) => Promise<string | null>;

/** RIR: one optional pick on a saved serie (TR-32). */
export const rirFact = (e: GymExercise, d: DoneSet, change: Change): Fact => ({
  key: "rir",
  label: W.rir,
  shown: d.rir == null ? W.rirNone : String(d.rir),
  choose: {
    value: d.rir == null ? "" : String(Math.min(d.rir, 4)),
    options: RIR,
    none: W.rirNone,
    save: (v) => change(e, d, asInput(d, { rir: v })),
  },
});

/** A saved serie tapped on its bar (ACT-13): which one, its numbers held to change, its RIR. */
export function fixFacts(e: GymExercise, d: DoneSet, change: Change): Fact[] {
  const perDumbbell = d.loadEntry === "per_dumbbell";
  const n = e.done.filter((s) => !s.warmup && s.position <= d.position).length;
  return [
    {
      key: "which",
      label: e.name,
      shown: d.warmup ? W.warmChip : W.set(n, Math.max(e.proposed.length, workDone(e))),
    },
    ...setFacts({
      timed: d.durationS !== null && d.reps === null,
      reps: d.reps,
      durationS: d.durationS,
      kg: d.loadKg === null ? null : Number(d.loadKg) / (perDumbbell ? 2 : 1),
      perDumbbell,
      save: (key, v) => change(e, d, asInput(d, { [key]: String(v) })),
    }),
    ...(d.warmup ? [] : [rirFact(e, d, change)]),
  ];
}

/** «come ti senti»: one tile before the first set (ATT-20, TR-33), a choice he may leave unset. */
export const readyFact = (readiness: number | null, save: Save<number | null>): Fact => ({
  key: "ready",
  label: W.ready,
  shown: readiness === null ? W.rirNone : String(readiness),
  choose: {
    value: readiness === null ? "" : String(readiness),
    options: READY,
    none: W.rirNone,
    save: (v) => save(v === "" ? null : Number(v)),
  },
});
