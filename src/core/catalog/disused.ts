/**
 * core/catalog/disused.ts — «disusato» (MOD-20; his W-63 «cose che ho usato quasi per nulla…
 * pochissimo e o molto tempo fa», Q-300 (a)): a catalog thing he hardly uses, computed on read,
 * never written — so it comes back by itself the day he logs it. Never used and made 30 days
 * ago or more, or used at most twice and not in the last 60 days. Kept whatever its use: an
 * ingredient of a live pasto salvato (his W-65), one of his preferiti. Pure and type-blind.
 */
import { daysBetween, type IsoDate } from "../engines/time";

/** The thresholds, the one place they are written (Q-300 (a)). */
export const DISUSED = { neverDays: 30, rareUses: 2, rareDays: 60 } as const;

/** A thing's whole life in his log: every use ever, the newest's day, the day it was made. */
export type Life = { uses: number; last: IsoDate | null; made: IsoDate };

/** The filter chip its rows carry in a collection (PAT-110): set apart until it is on. */
export const DISUSED_CHIP = "disused";

/** A row's chips in a collection: the disusato's own. */
export const disusedChips = (t: { disused?: true }): { chips?: string[] } =>
  t.disused ? { chips: [DISUSED_CHIP] } : {};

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
    }),
    first,
  );
}
