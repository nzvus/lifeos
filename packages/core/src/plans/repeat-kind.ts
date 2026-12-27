/**
 * core/plans/repeat-kind.ts — «Ripeti» on a thing with no foods and no scheda (PL-44; W-283): an
 * entry of a kind alone (acqua, peso, misure, umore, nota, sonno, pisolino). What comes back is
 * read from what the kind is, never from its key (MOD-02): an amount taken comes back as it was; a
 * thing only the user can measure or say comes back empty, a reminder, its number typed when it is
 * done, never the last one said again (MOD-12, PRD-22); a span comes back with its length. Pure.
 */
import { offered } from "../entries/check";
import { classOf, type Kind } from "../kinds/kind";
import type { Area } from "../kinds/catalog";
import { hasParts, isState, repeated } from "../kinds/traits";

/**
 * Whether an entry of the kind comes back by itself: one the add offers, of the built-in ones; not
 * a count that runs through the day (it is counted, never planned).
 */
export const comesAlone = (k: Kind) =>
  offered(k) && k.name === undefined && !k.fields.some((f) => f.running);

/** Said or measured at its moment: what comes back, or is planned by hand (`logThing`), asks for it. */
export const saidThen = (k: Kind) => ["measurement", "note"].includes(classOf(k));

/** Of an entry's values, those that come back with it. */
export function valuesAgain(
  k: Kind,
  values: Readonly<Record<string, string | undefined>>,
): Record<string, string> {
  const keep = saidThen(k) ? [] : repeated(k);
  return Object.fromEntries(
    keep.flatMap((f) => (values[f] === undefined ? [] : [[f, values[f]]])),
  );
}

/** Whether nothing of it comes back: whatever its row holds, the user typed. */
export const comesEmpty = (k: Kind) =>
  comesAlone(k) && (saidThen(k) || repeated(k).length === 0);

/** A planned one still to be measured or said: nothing of it is there yet, done or not. */
export const asksFor = (
  k: Kind,
  e: { note: string; values: Readonly<Record<string, unknown>> },
) =>
  comesAlone(k) &&
  saidThen(k) &&
  !e.note &&
  !k.fields.some((f) => !f.internal && e.values[f.key] !== undefined);

/** The body's and the night's: one a day, whatever its hour; a glass or an umore, one of many. */
export const onceADay = (k: Kind) => k.domain === "body" || isState(k);

/** A kind alone the day may have many of (W-283): another glass, at another hour, is not that one. */
export const oneOfMany = (k: Kind) => comesAlone(k) && !onceADay(k);

/** Whether an entry of the kind lasts by itself (a session's length is its gym's). */
export const lasts = (k: Kind) => k.shape === "interval" && !k.composite;

/** One that may be given a length by its repeat: those, and a session, a run being one (`run.ts`). */
export const hasLength = (k: Kind) => lasts(k) || hasParts(k);

type Span = { startAt: Date | null; endAt: Date | null };
/** Where an entry stands on the rail, as `composeDay` has it: a night at its waking. */
export const standsWhen = (k: Kind, { startAt, endAt }: Span) =>
  k.anchor === "end" && endAt ? endAt : startAt;

/** How long an entry lasts, in minutes; null: no length of its own. */
export const lengthOf = (k: Kind, { startAt, endAt }: Span): number | null =>
  hasLength(k) && startAt && endAt && endAt > startAt
    ? Math.round((endAt.getTime() - startAt.getTime()) / 60_000)
    : null;

/** The two ends of an entry that stands at `at` and lasts `minutes`. */
export function spanAt(k: Kind, at: Date | null, minutes: number | null): Span {
  if (!at || !minutes || !hasLength(k)) return { startAt: at, endAt: null };
  const ms = minutes * 60_000;
  return k.anchor === "end"
    ? { startAt: new Date(at.getTime() - ms), endAt: at }
    : { startAt: at, endAt: new Date(at.getTime() + ms) };
}

/** The area of a kind's blocco (ADR-0059, as the app's `features/places.ts`). */
export const AREA_OF: Record<Kind["domain"], Area> = {
  ...{ food: "Cibo", training: "Corpo", body: "Corpo", sleep: "Corpo" },
  ...{ mind: "Mente", work: "Mente", home: "Mente", money: "Soldi" },
};
