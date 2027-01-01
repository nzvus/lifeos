/**
 * Gym's data (PAT-63, TR-07): a saved set, an exercise as the screen reads it, the
 * server actions it is handed, the clock's phase. Split from Gym.tsx.
 */
import type { CubeData } from "@lifeos/kit";
import type { Rack } from "@lifeos/core/engines/training/equipment";
import type { ProposedSet } from "@lifeos/core/training/plan";
import type { SetInput } from "@lifeos/core/training/write";
import type { ExerciseTrend } from "./exercise-trend";

export type DoneSet = {
  /** Its row's id, made on the screen (ADR-0070): a set is known by it, never by its place. */
  id?: string;
  position: number;
  reps: number | null;
  loadKg: string | null;
  rir: number | null;
  durationS: number | null;
  warmup: boolean;
  loadEntry: string;
  /** The rest measured before it, in seconds, when both sets were timed. */
  restBeforeS: number | null;
  /** When it ended (epoch ms): a reload resumes the rest after the last set. */
  endedAt: number | null;
  /** When it began. */
  startedAt?: number | null;
  /** One side at a time (TR-13): stored as two rows, sx then dx — when sx ended and dx began. */
  sides?: Sides | null;
  /** Done here and not read back by the page yet (`gym-sent.ts`). */
  flown?: true;
};
export type Sides = {
  leftEnd: number;
  rightStart: number;
  /** Each side's own count (reps, or seconds), when they differ: dx's is asked only then. */
  left?: number | null;
  right?: number | null;
};
export type GymExercise = {
  entryId: string;
  exerciseId: string | null;
  name: string;
  pattern: string | null;
  /** What picks its drawing (the movement and the equipment, icons.md §2). */
  of: { pattern?: string; equipment?: string };
  unilateral: boolean;
  /** Its load is typed per dumbbell. */
  dumbbells: boolean;
  /** One tap of load, as he types it (one dumbbell's when so), at its work load (TR-02). */
  stepKg: number;
  /** His dumbbells, kg each, when its «− / +» land on them (W-222, Q-361 (a)). */
  rack?: Rack;
  proposed: ProposedSet[];
  /** Skipped for today («Salta»). */
  skipped: boolean;
  /** The warm-up sets proposed before the first work set (TR-03), lightest first. */
  warmups: { reps: number; loadKg: string }[];
  /** The ramp of n warm-ups, by n (TR-03, Q-112 (a)): what «+ / − Riscaldamento» steps through. */
  ramps: { reps: number; loadKg: string }[][];
  /** The working sets of its last time, set by set (TR-20). */
  lastSets: { reps: number | null; loadKg: string | null }[];
  /** The most reps he did at each load before today, by `loadKey` (TR-23). */
  records: Record<string, number>;
  /** The reps he loses from one set to the next at one load (Q-429 (a), `learntDrop`). */
  dropReps: number;
  /** The rest after a working set, and where it comes from in words. */
  restS: number;
  restWords: string;
  /** Unilateral: one side's seconds and the change between sides. */
  sideS: number | null;
  betweenS: number | null;
  /** The seconds to get in place, counted after «Parti» and taken off the set's end (TR-62). */
  setupS: number;
  /** Its time chart (VIS-115): Strength · Volume over its last 90 days, under its set (W-111). */
  trend?: ExerciseTrend | null;
  done: DoneSet[];
  /**
   * What differs when it is opened before one planned earlier for the same muscle (TR-20,
   * W-221): it starts fresher, so another past session is the comparable. Absent: nothing.
   */
  opened?: {
    exercise: Partial<Omit<GymExercise, "opened">>;
    part: CubeData["parts"][number];
  };
};
export type GymActions = {
  /** Saves a new set: where it went (another screen may have taken its place), or why not;
   * `off`: it was stored, and taken off since. */
  tick: (
    entryId: string,
    position: number,
    input: SetInput,
    timing: {
      id: string;
      /** The exercise it was done on: never stored on another put in its place. */
      exerciseId?: string | null;
      startedAt?: number | null;
      endedAt?: number | null;
      sides?: Sides | null;
      /** Put back after its «Togli» was sent: it says its `order` too. */
      back?: true;
    },
    order?: string,
  ) => Promise<{ position: number } | { refused: string; off?: true }>;
  /** Changes the numbers given of a saved set, its times kept (ACT-13); `id`: that set's, and
   * no other's put in its place since; `order`: its place in the phone's own (`gym-order.ts`). */
  change: (
    entryId: string,
    position: number,
    input: Partial<SetInput>,
    id?: string,
    order?: string,
  ) => Promise<string | null>;
  /** One side's count of a done pair, changed by itself (TR-13). */
  side: (
    entryId: string,
    position: number,
    side: "left" | "right",
    count: number,
    id?: string,
    order?: string,
  ) => Promise<boolean>;
  /** Takes a set off: its «Annulla» token; false when there was none. */
  untick: (
    entryId: string,
    position: number,
    id?: string,
    order?: string,
  ) => Promise<{ undo: string | null } | false>;
  /** «Annulla» by its token: the rows as they were (W-260). */
  revert: (token: string) => Promise<boolean>;
  /** `made`: the id it takes, made at the tap (ADR-0070). */
  add: (sessionId: string, exerciseId: string, made?: string) => Promise<boolean>;
  finish: (sessionId: string) => Promise<void>;
  /** «Salta» an exercise for today (true), or put it back (false). */
  skip: (exerciseEntryId: string, skip: boolean) => Promise<boolean>;
  /** «Togli» an exercise from the session with its set (true), or put it back (Q-417 (a)). */
  drop: (exerciseEntryId: string, drop: boolean) => Promise<boolean>;
  /** «Cambia»: another exercise in its place; the one it was, for «Annulla». */
  swap: (exerciseEntryId: string, exerciseId: string) => Promise<string | null>;
  /** «Salva nella scheda»: today's exercises and order become the routine's. */
  saveRoutine: (sessionId: string) => Promise<boolean>;
  /** «Riprendi»: a finished session in progress again. */
  reopen: (sessionId: string) => Promise<void>;
  /** «Elimina la sessione»: to the trash. */
  remove: (sessionId: string) => Promise<void>;
  readiness: (sessionId: string, value: number | null) => Promise<boolean>;
  /** How many set of a session's exercise today (Q-379 (a)); the score counts them. */
  sets: (exerciseEntryId: string, value: number | null) => Promise<boolean>;
  /** An exercise's own rest, in seconds, kept for it (TR-07, Q-123 (a)). */
  rest: (exerciseId: string, restS: number) => Promise<boolean>;
  /** An exercise's own setup seconds, stepped on the screen (TR-62): kept for it. */
  setup: (exerciseId: string, setupS: number) => Promise<boolean>;
};

/** TR-07: before or between (idle), a set running, a pausa. */
export type Phase =
  | { kind: "idle" }
  | { kind: "set"; from: number }
  /** The seconds to get in place after «Parti», before the set's clock (TR-62). */
  | { kind: "setup"; from: number; seconds: number }
  | { kind: "rest"; from: number; seconds: number; words: string };
