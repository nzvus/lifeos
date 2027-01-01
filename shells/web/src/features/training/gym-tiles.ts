/**
 * Gym's tiles asked in the foot (PAT-63, W-116): step tiles like the set's own — icon, − and
 * +, «—» until said; a tap says what it is, a hold types it. The saves are the caller's (`Gym.tsx`).
 */
import { stored, type DockStepTile } from "@lifeos/kit";
import { training } from "@/i18n/training";
import type { SetInput } from "@lifeos/core/training/write";
import type { DoneSet, GymActions, GymExercise } from "./Gym";
import { changed, doneKey, workDone } from "./gym-live";
import { rampStep, stepTiles, type Ramp } from "./gym-control";
import { sizeSets } from "@lifeos/core/training/plan";
import { useShown } from "./use-shown";

const W = training.gym;

type Change = (
  e: GymExercise,
  d: DoneSet,
  input: Partial<SetInput>,
) => Promise<string | null>;
/** The foot's step tile (PAT-63): its icon and its «cos'è» (PAT-112). */
export type AskStep = DockStepTile & { icon: string; about: string };

/** − from a value: one less, and from the least back to not said (null). */
const less = (v: number | null, least: number): number | null =>
  v === null || v <= least ? null : v - 1;
/** + from a value: not said gives the least; never past the most. */
const more = (v: number | null, least: number, most: number): number =>
  v === null ? least : Math.min(most, v + 1);

/** A tile whose number's save had no answer: held and confirmed as it is, it is sent again. */
export const sentAgain = <T extends DockStepTile>(t: T, unsure: boolean): T =>
  unsure && t.typed?.value ? { ...t, typed: { ...t.typed, again: true } } : t;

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
      least: p.least,
      onSet: (n) => p.save(Math.max(p.least, Math.min(p.most, Math.round(n)))),
    },
  };
}

/** A count he steps (Q-376 (a)): never «—», − and + only within its range, held to type. */
export function countStep(p: {
  key: string;
  label: string;
  icon: string;
  about: string;
  value: number;
  least: number;
  most: number;
  save: (v: number) => void;
}): AskStep {
  const v = p.value;
  return {
    key: p.key,
    label: p.label,
    icon: p.icon,
    about: p.about,
    shown: String(v),
    ...(v > p.least
      ? { less: { aria: W.less(p.label), onClick: () => p.save(v - 1) } }
      : {}),
    ...(v < p.most
      ? { more: { aria: W.more(p.label), onClick: () => p.save(v + 1) } }
      : {}),
    typed: {
      value: String(v),
      least: p.least,
      onSet: (n) => p.save(Math.max(p.least, Math.min(p.most, Math.round(n)))),
    },
  };
}

/** An exercise with `n` set to do today (Q-376 (a)): the proposed ones cut, or the last one
 *  repeated; never fewer than those done. Undefined = the proposed ones. */
export function withSets(
  e: GymExercise,
  n: number | undefined,
  done: number,
): GymExercise {
  return n === undefined ? e : { ...e, proposed: sizeSets(e.proposed, n, done) };
}

/** The lit exercise's counts (Q-376 (a)): its set, and its warm-ups before its first set —
 *  only the ramp lengths it has, a step goes to the next one. */
export function footCounts(c: {
  x: GymExercise;
  ramps: readonly Ramp[];
  ramp: number;
  warmDone: number;
  warmable: boolean;
  sets: (n: number) => void;
  warm: (n: number) => void;
}): AskStep[] {
  const { x } = c;
  const lengths = c.ramps.map((r) => r.length);
  return [
    countStep({
      key: "sets",
      label: W.sets,
      icon: "stack-2",
      about: "serie:count",
      value: Math.max(x.proposed.length, workDone(x)),
      least: Math.max(1, workDone(x)),
      most: 10,
      save: c.sets,
    }),
    ...(c.warmable && lengths.length > 1
      ? [
          countStep({
            key: "warmups",
            label: W.warmups,
            icon: "flame",
            about: "serie:warmups",
            value: c.ramp,
            least: Math.max(c.warmDone, Math.min(...lengths)),
            most: Math.max(...lengths),
            save: (n) => {
              // typed, the length he said; a length it has not is the next one's way
              const to = lengths.includes(n)
                ? n
                : rampStep(c.ramps, c.ramp, n > c.ramp ? 1 : -1, c.warmDone);
              if (to !== null) c.warm(to);
            },
          }),
        ]
      : []),
  ];
}

/** The exercises with the set he set today (Q-376 (a), Q-379 (a)): shown at once, saved behind
 *  on the session's exercise, where the score reads them; `failed` when it is not stored. */
export function useSets(
  read: readonly GymExercise[],
  save: (exerciseEntryId: string, n: number) => Promise<boolean>,
): [
  GymExercise[],
  (exerciseEntryId: string, n: number, failed: (why: string) => void) => void,
] {
  const [by, put] = useShown<number>();
  return [
    read.map((e) => withSets(e, by[e.entryId], workDone(e))),
    (id, n, failed) =>
      void put(
        id,
        n,
        () => save(id, n),
        (why) => failed(why),
      ),
  ];
}

/** RIR on a saved set (TR-32): 0 … 4 («4+»), not said by default. */
export const rirStep = <E>(
  e: E,
  d: DoneSet,
  change: (e: E, d: DoneSet, input: Partial<SetInput>) => Promise<string | null>,
  failed: (error: string) => void,
  /** Which set it is of («serie 3 di 3», W-129 (3)): said with its name. */
  whose?: string,
): AskStep =>
  askStep({
    key: "rir",
    label: whose ? W.rir + " · " + whose : W.rir,
    icon: "battery-2",
    about: "serie:rir",
    value: d.rir,
    least: 0,
    most: 4,
    save: (v) => void stored(() => change(e, d, changed(d, { rir: v })), failed),
  });

/** What is asked beside the key (W-116): RIR on a lit past set and after a work set, in its
 *  pausa (TR-32); «come ti senti» before the session's first set (ATT-20, TR-33); nothing while a
 *  set runs or one is put back «to do» (`quiet`). */
export function askedSteps(c: {
  live: boolean;
  fixed: { e: GymExercise; d: DoneSet } | null;
  quiet: boolean;
  /** The set whose pausa runs. */
  after: { e: GymExercise; d: DoneSet } | null;
  /** No set is saved in the session yet. */
  fresh: boolean;
  readiness: number | null;
  change: Change;
  failed: (error: string) => void;
  ready: (v: number | null) => void;
  /** Which set a RIR is of, in words. */
  whose?: (r: { e: GymExercise; d: DoneSet }) => string;
}): AskStep[] {
  if (!c.live) return [];
  if (c.fixed)
    return c.fixed.d.warmup
      ? []
      : [rirStep(c.fixed.e, c.fixed.d, c.change, c.failed, c.whose?.(c.fixed))];
  if (c.quiet) return [];
  if (c.after && !c.after.d.warmup)
    return [rirStep(c.after.e, c.after.d, c.change, c.failed, c.whose?.(c.after))];
  return c.fresh ? [readyStep(c.readiness, c.ready)] : [];
}

/** «come ti senti» before the first set (ATT-20, TR-33): 1 … 5, not said by default. */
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

/**
 * A done pair lit (TR-13): its count is two tiles, sx then dx — the bar's own order —, each
 * side changed by itself and saved at each tap; the load after them, one for both. Any other
 * set: its tiles as they are. The number he stepped shows before the page reads it back.
 */
export function usePairSteps(c: {
  steps: readonly DockStepTile[];
  fixed: { e: Pick<GymExercise, "entryId">; d: DoneSet } | null;
  save: GymActions["side"];
  /** Takes a side of a set not known stored (`useSent`); false: it is stored. */
  waiting?: (d: DoneSet, c: { left?: number; right?: number }) => boolean;
  failed: (why: string) => void;
  /** What is told when no answer came, the number kept (`useShown`). */
  lost?: string;
}): DockStepTile[] {
  const [by, show, drop, unsure] = useShown<number>(c.lost);
  const s = c.fixed?.d.sides;
  const [count, ...rest] = c.steps;
  if (!c.fixed || !count || s?.left == null || s.right == null) return [...c.steps];
  const { e, d } = c.fixed;
  const tile = (side: "left" | "right", read: number): DockStepTile => {
    const k = doneKey(e.entryId, d) + ":" + side;
    const v = by[k] ?? read;
    const put = (_: string, n: number) => {
      if (c.waiting?.(d, { [side]: n })) return drop(k);
      void show(
        k,
        n,
        () => c.save(e.entryId, d.position, side, n, d.id),
        (why) => c.failed(why),
      );
    };
    const own = stepTiles({
      timed: count.key === "dur",
      reps: v,
      dur: v,
      kg: null,
      perDb: false,
      stepKg: 1,
      put,
    })[0]!;
    const t = sentAgain(own, unsure(k));
    return side === "left" ? t : { ...t, key: t.key + "Dx" };
  };
  return [tile("left", s.left), tile("right", s.right), ...rest];
}
