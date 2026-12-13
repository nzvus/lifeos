/**
 * What of the add depends on the day shown, kept out of its held things (change
 * 2026-12-13-send-changed task 6, DT-62): the things are the same on every day, so a move to
 * another day finds them held; the day's voti of its kinds (Q-291 (a)) come beside them, a small
 * map, and the form a kind opens takes the day on the phone. Pure.
 */
import type { BoxEntry } from "@lifeos/kit";
import type { AddThing } from "./things-view";

/** A kind's voto on the day shown, with its thing key (sonno, peso, acqua): one held piece each,
 *  so a tap that moves one voto sends that one. */
export type DayVoto = readonly [key: string, voto: NonNullable<BoxEntry["score"]>];

/** The things with the day's voti on the kinds that have none of their own. */
export function withVoti(
  things: readonly AddThing[],
  voti: readonly DayVoto[] | undefined,
): readonly AddThing[] {
  if (!voti || voti.length === 0) return things;
  const by = new Map(voti);
  return things.map((t) => {
    const v = by.get(t.key);
    return v && !t.entry.score ? { ...t, entry: { ...t.entry, score: v } } : t;
  });
}

/** A kind's form on the day shown. */
export function formOn(href: string, day: string): string {
  return href + (href.includes("?") ? "&" : "?") + "giorno=" + encodeURIComponent(day);
}
