/**
 * core/catalog/disused.ts — «disusato» (MOD-20; his W-63 «cose che ho usato quasi per nulla…
 * pochissimo e o molto tempo fa», Q-300 (a)): a catalog thing he hardly uses, computed on read,
 * never written — so it comes back by itself the day he logs it. Never used and made 30 days
 * ago or more, or used at most twice and not in the last 60 days. Kept whatever its use: an
 * ingredient of a live pasto salvato (his W-65), one of his preferiti. Pure and type-blind.
 *
 * Its twin, «preferito» by use (his W-78: «sostanzialmente sono lo stesso ma all'opposto»;
 * Q-313 (a)): the five things of a type he logged on the most days of the last 28, two days
 * at least; level at the last place, the one used more ever. Computed on read too.
 */
import { addDays, daysBetween, type IsoDate } from "../engines/time";

/** The thresholds, the one place they are written (Q-300 (a)). */
export const DISUSED = { neverDays: 30, rareUses: 2, rareDays: 60 } as const;

/** The preferito's numbers, the one place they are written (Q-313 (a)). */
export const PREFERRED = { top: 5, days: 28, minDays: 2 } as const;

/** The first day of the preferito's window: the last 28 days, `today` among them. */
export const preferredFrom = (today: IsoDate): IsoDate =>
  addDays(today, 1 - PREFERRED.days);

/**
 * A thing's whole life in his log: every use ever, the newest's day, the day it was made —
 * and, where its reader counted them, the days he logged it in the preferito's window.
 */
export type Life = {
  uses: number;
  last: IsoDate | null;
  made: IsoDate;
  recent?: readonly IsoDate[];
};

/** The filter chip its rows carry in a collection (PAT-110): set apart until it is on. */
export const DISUSED_CHIP = "disused";

/** A row's chips in a collection: the disusato's own. */
export const disusedChips = (t: { disused?: true }): { chips?: string[] } =>
  t.disused ? { chips: [DISUSED_CHIP] } : {};

/** What a row is in his use: one of the two, never both (a preferito was logged this month). */
export type Marked = { disused?: true; fav?: true };

/** A row's flags from the two sets, by its key. */
export const markedBy =
  (away: ReadonlySet<string>, favs: ReadonlySet<string>) =>
  (key: string): Marked =>
    away.has(key) ? { disused: true } : favs.has(key) ? { fav: true } : {};

/**
 * The mark its box carries in a list (Q-314 (a)): a preferito's star, a disusato's dimmed
 * row, each with the caller's word for those who cannot see it (VIS-20).
 */
export const thingMark = (
  t: Marked,
  words: { fav: string; disused: string },
): { mark?: "fav" | "away"; markLabel?: string } =>
  t.disused
    ? { mark: "away", markLabel: words.disused }
    : t.fav
      ? { mark: "fav", markLabel: words.fav }
      : {};

/** The band's filter, with the caller's word — only where a list has a disusato (rule 03). */
export const disusedFilter = (rows: readonly { disused?: true }[], label: string) =>
  rows.some((r) => r.disused) ? [{ key: DISUSED_CHIP, label, apart: true as const }] : [];

export function disused(life: Life, today: IsoDate, kept = false): boolean {
  if (kept) return false;
  if (life.uses === 0) return daysBetween(life.made, today) >= DISUSED.neverDays;
  return (
    life.uses <= DISUSED.rareUses &&
    life.last !== null &&
    daysBetween(life.last, today) >= DISUSED.rareDays
  );
}

/** The ids of the things that are disusati on `today`; `keep` names those kept whatever their use. */
export function disusedIds(
  things: readonly { id: string; life?: Life }[],
  today: IsoDate,
  keep: ReadonlySet<string> = new Set(),
): Set<string> {
  return new Set(
    things.flatMap((t) =>
      t.life && disused(t.life, today, keep.has(t.id)) ? [t.id] : [],
    ),
  );
}

/**
 * The ids of one type's preferiti by use (Q-313 (a)): the `top` logged on the most days of the
 * window, `minDays` at least; level, the one used more ever, then the order given.
 */
export function preferredIds(
  things: readonly { id: string; life?: Life }[],
): Set<string> {
  const days = (t: { life?: Life }) => t.life?.recent?.length ?? 0;
  return new Set(
    things
      .filter((t) => days(t) >= PREFERRED.minDays)
      .map((t, i) => ({ t, i }))
      .sort(
        (a, b) =>
          days(b.t) - days(a.t) ||
          (b.t.life?.uses ?? 0) - (a.t.life?.uses ?? 0) ||
          a.i - b.i,
      )
      .slice(0, PREFERRED.top)
      .map((x) => x.t.id),
  );
}

/** Several lives as one (a cibo with its marche): the uses added, the newest use, the oldest made. */
export function lifeOf(lives: readonly Life[]): Life | undefined {
  const [first, ...rest] = lives;
  if (!first) return undefined;
  return rest.reduce<Life>(
    (a, b) => ({
      uses: a.uses + b.uses,
      last:
        a.last === null ? b.last : b.last === null || a.last > b.last ? a.last : b.last,
      made: a.made < b.made ? a.made : b.made,
      ...(a.recent || b.recent
        ? { recent: [...new Set([...(a.recent ?? []), ...(b.recent ?? [])])] }
        : {}),
    }),
    first,
  );
}
