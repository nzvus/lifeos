/**
 * Palestra's tiles asked in the foot (PAT-63, W-116): step tiles like the serie's own — icon, − and
 * +, «—» until said; a tap says what it is, a hold types it. The saves are the caller's (`Gym.tsx`).
 */
import type { DockStepTile } from "@lifeos/kit";
import { training } from "@/i18n/training";
import type { SetInput } from "@/core/training/write";
import type { DoneSet, GymExercise } from "./Gym";
import { asInput } from "./gym-live";

const W = training.gym;

type Change = (e: GymExercise, d: DoneSet, input: SetInput) => Promise<string | null>;
/** The foot's step tile (PAT-63): its icon and its «cos'è» (PAT-112). */
export type AskStep = DockStepTile & { icon: string; about: string };

/** − from a value: one less, and from the least back to not said (null). */
const less = (v: number | null, least: number): number | null =>
  v === null || v <= least ? null : v - 1;
/** + from a value: not said gives the least; never past the most. */
const more = (v: number | null, least: number, most: number): number =>
  v === null ? least : Math.min(most, v + 1);

/** A number he may leave unsaid, as a step tile (W-116): «—» by default, − back to «—». */
function askStep(p: {
  key: string;
  label: string;
  icon: string;
  about: string;
  value: number | null;
  least: number;
  most: number;
  save: (v: number | null) => void;
}): AskStep {
  const v = p.value;
  return {
    key: p.key,
    label: p.label,
    icon: p.icon,
    about: p.about,
    shown: v === null ? W.rirNone : String(v),
    ...(v !== null
      ? { less: { aria: W.less(p.label), onClick: () => p.save(less(v, p.least)) } }
      : {}),
    ...(v === null || v < p.most
      ? {
          more: {
            aria: W.more(p.label),
            onClick: () => p.save(more(v, p.least, p.most)),
          },
        }
      : {}),
    // held, typed by hand (W-48): within its range, empty for not said
    typed: {
      value: v === null ? "" : String(v),
      onSet: (n) => p.save(Math.max(p.least, Math.min(p.most, Math.round(n)))),
    },
  };
}

/** RIR on a saved serie (TR-32): 0 … 4 («4+»), not said by default. */
export const rirStep = (
  e: GymExercise,
  d: DoneSet,
  change: Change,
  failed: (error: string) => void,
): AskStep =>
  askStep({
    key: "rir",
    label: W.rir,
    icon: "battery-2",
    about: "serie:rir",
    value: d.rir,
    least: 0,
    most: 4,
    save: (v) =>
      void change(e, d, asInput(d, { rir: v === null ? "" : String(v) })).then(
        (err) => err && failed(err),
      ),
  });

/** «come ti senti» before the first serie (ATT-20, TR-33): 1 … 5, not said by default. */
export const readyStep = (
  readiness: number | null,
  save: (v: number | null) => void,
): AskStep =>
  askStep({
    key: "ready",
    label: W.ready,
    icon: "mood-smile",
    about: "session:readiness",
    value: readiness,
    least: 1,
    most: 5,
    save,
  });
