/**
 * What of the add depends on the day shown, kept out of its held things (change
 * 2026-12-13-send-changed task 6, DT-62): the things are the same on every day, so a move to
 * another day finds them held; the day's scores of its kinds (Q-291 (a)) come beside them, a small
 * map, and the form a kind opens takes the day on the phone. Pure.
 */
import type { BoxEntry } from "@lifeos/kit";
import type { AddThing } from "./things-view";

/** A kind's score on the day shown, with its thing key (sleep, weight, water): one held piece each,
 *  so a tap that moves one score sends that one. */
export type DayScore = readonly [key: string, score: NonNullable<BoxEntry["score"]>];

/** The things with the day's scores on the kinds that have none of their own. */
export function withScores(
  things: readonly AddThing[],
  scores: readonly DayScore[] | undefined,
): readonly AddThing[] {
  if (!scores || scores.length === 0) return things;
  const by = new Map(scores);
  return things.map((t) => {
    const v = by.get(t.key);
    return v && !t.entry.score ? { ...t, entry: { ...t.entry, score: v } } : t;
  });
}
