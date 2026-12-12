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

/**
 * The numbers of both, his to set in Impostazioni (his W-78: «I loro settaggi devono essere
 * configurabili dalle impostazioni»; Q-315 (a)), kept in `settings.prefs.use`. Unset, these:
 * Q-313 (a)'s five in 28 days, Q-300 (a)'s 30 days never used · twice at most, not in 60 days.
 */
export type UseRule = {
  /** How many preferiti a type has (0: none). */
  top: number;
  /** The preferito's window, in days. */
  days: number;
  neverDays: number;
  rareUses: number;
  rareDays: number;
};
export const USE_RULE: UseRule = {
  top: 5,
  days: 28,
  neverDays: 30,
  rareUses: 2,
  rareDays: 60,
};
/** What each may be; `days.max` is the window every reader collects (`preferredFrom`). */
export const USE_RANGE: Record<keyof UseRule, { min: number; max: number }> = {
  top: { min: 0, max: 20 },
  days: { min: 7, max: 90 },
  neverDays: { min: 7, max: 365 },
  rareUses: { min: 0, max: 20 },
  rareDays: { min: 7, max: 365 },
};
/** A preferito was logged on two days at least: one day is no habit (Q-313 (a)). */
export const PREFERRED_MIN_DAYS = 2;

const inRange = (k: keyof UseRule, v: unknown): v is number =>
  typeof v === "number" &&
  Number.isInteger(v) &&
  v >= USE_RANGE[k].min &&
  v <= USE_RANGE[k].max;

/** His rule from `settings.prefs`: each number his where set and in range, else the default. */
export function useRuleOf(prefs: Record<string, unknown> | null | undefined): UseRule {
  const u = (prefs?.["use"] ?? {}) as Partial<Record<keyof UseRule, unknown>>;
  const out = { ...USE_RULE };
  for (const k of Object.keys(USE_RULE) as (keyof UseRule)[])
    if (inRange(k, u[k])) out[k] = u[k];
  return out;
}

/** The first day of a window of `days` days, `today` among them; unset, the widest a rule may ask. */
export const preferredFrom = (today: IsoDate, days = USE_RANGE.days.max): IsoDate =>
  addDays(today, 1 - days);

/**
 * A thing's whole life in his log: every use ever, the newest's day, the day it was made —
 * and, where its reader counted them, the days he logged it in the widest window a rule may
 * ask (`preferredFrom`); `preferredIds` cuts them to his.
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

/**
 * What a row is in his use: one of the two, never both (a preferito was logged this month) —
 * or archived (Q-465 (D1)): a disusato too, under the same chip, with its own mark.
 */
export type Marked = { disused?: true; fav?: true; archived?: true };

/** A row's flags from the two sets, by its key. */
export const markedBy =
  (away: ReadonlySet<string>, favs: ReadonlySet<string>) =>
  (key: string): Marked =>
    away.has(key) ? { disused: true } : favs.has(key) ? { fav: true } : {};

/**
 * The mark its box carries in a list (Q-314 (a)): a preferito's star, a disusato's dimmed
 * row, an archived thing's dimmed row with the bin in the star's place (Q-465 (D1)), each with
 * the caller's word for those who cannot see it (VIS-20).
 */
export const thingMark = (
  t: Marked,
  words: { fav: string; disused: string; archived: string },
): { mark?: "fav" | "away" | "bin"; markLabel?: string } =>
  t.archived
    ? { mark: "bin", markLabel: words.archived }
    : t.disused
      ? { mark: "away", markLabel: words.disused }
      : t.fav
        ? { mark: "fav", markLabel: words.fav }
        : {};

/** The band's filter, with the caller's word — only where a list has a disusato (rule 03). */
export const disusedFilter = (rows: readonly { disused?: true }[], label: string) =>
  rows.some((r) => r.disused) ? [{ key: DISUSED_CHIP, label, apart: true as const }] : [];

export function disused(
  life: Life,
  today: IsoDate,
  kept = false,
  rule: UseRule = USE_RULE,
): boolean {
  if (kept) return false;
  if (life.uses === 0) return daysBetween(life.made, today) >= rule.neverDays;
  return (
    life.uses <= rule.rareUses &&
    life.last !== null &&
    daysBetween(life.last, today) >= rule.rareDays
  );
}

/** The ids of the things that are disusati on `today`; `keep` names those kept whatever their use. */
export function disusedIds(
  things: readonly { id: string; life?: Life }[],
  today: IsoDate,
  keep: ReadonlySet<string> = new Set(),
  rule: UseRule = USE_RULE,
): Set<string> {
  return new Set(
    things.flatMap((t) =>
      t.life && disused(t.life, today, keep.has(t.id), rule) ? [t.id] : [],
    ),
  );
}

/**
 * The ids of one type's preferiti by use (Q-313 (a)): the `top` logged on the most days of the
 * rule's window, two at least; level, the one used more ever, then the order given.
 */
export function preferredIds(
  things: readonly { id: string; life?: Life }[],
  today: IsoDate,
  rule: UseRule = USE_RULE,
): Set<string> {
  const from = preferredFrom(today, rule.days);
  const count = new Map(
    things.map((t) => [t, (t.life?.recent ?? []).filter((d) => d >= from).length]),
  );
  const days = (t: (typeof things)[number]) => count.get(t) ?? 0;
  return new Set(
    things
      .filter((t) => days(t) >= PREFERRED_MIN_DAYS)
      .map((t, i) => ({ t, i }))
      .sort(
        (a, b) =>
          days(b.t) - days(a.t) ||
          (b.t.life?.uses ?? 0) - (a.t.life?.uses ?? 0) ||
          a.i - b.i,
      )
      .slice(0, rule.top)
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
