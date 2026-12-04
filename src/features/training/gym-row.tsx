/**
 * The esercizi's row on top of the live cube (PAT-63; his W-101, Q-363 (a), Q-364 (a)): each
 * chip with its done share, the add at its head, and a chip held showing its verbs in the row's
 * place. Split from Gym.tsx.
 */
import { ActionRow, type CubeHands } from "@lifeos/kit";
import { training } from "@/i18n/training";
import { chipVerbs } from "./gym-keys";
import { partKey } from "./gym-live";
import type { GymExercise } from "./gym-types";

const W = training.gym;

export function liveRow(c: {
  exercises: readonly GymExercise[];
  /** Each esercizio's done share (0–1), in order. */
  shares: readonly number[];
  add: () => void;
  hold: (key: string) => void;
  /** The esercizio held, and the next one with work left; null when none is held. */
  held: { x: GymExercise; after: GymExercise | undefined } | null;
  on: { later: () => void; skip: () => void; swap: () => void; close: () => void };
}): NonNullable<CubeHands["live"]> {
  return {
    shares: Object.fromEntries(
      c.exercises.map((e, i) => [partKey(e, i), c.shares[i] ?? 0]),
    ),
    add: { label: W.add, onClick: c.add },
    onHold: c.hold,
    ...(c.held
      ? {
          held: (
            <ActionRow
              actions={chipVerbs({ x: c.held.x, after: c.held.after, on: c.on })}
            />
          ),
        }
      : {}),
  };
}
