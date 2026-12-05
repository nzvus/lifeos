/**
 * Palestra's tiles asked beside the key (PAT-63): a choice as a drop-down, saved on leaving.
 * The saves are the caller's (`Gym.tsx`).
 */
import type { Fact } from "@lifeos/kit";
import { training } from "@/i18n/training";
import type { SetInput } from "@/core/training/write";
import type { DoneSet, GymExercise } from "./Gym";
import { asInput } from "./gym-live";

const W = training.gym;
type Save<T> = (value: T) => Promise<string | null>;

const options = (words: readonly string[], from: number) =>
  words.map((label, i) => ({ value: String(i + from), label }));
const RIR = options(W.rirOptions, 0);
const READY = options(W.readyOptions, 1);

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
  // a tap says what RIR is (PAT-112, W-115), a hold picks
  about: { of: "serie:rir", title: W.rir },
});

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
