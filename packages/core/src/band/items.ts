/**
 * core/band/items.ts — `which.ts` over a day's voci (`DayItem`): what the readers of a day drawn
 * whole read of its nights and its steps when the band wrote some. The day still shows every row;
 * with none of the band's, each answers what it was given. Pure, Node-free.
 */
import { isState } from "../kinds/traits";
import type { DayItem } from "../day/timeline";
import { SEAL } from "./said";
import { countsRead, nightsRead, type NightRow } from "./which";

type Item = Pick<DayItem, "kind" | "status" | "start" | "end" | "minute" | "values">;

/** The band's text of a voce, when it is the band's. */
export const bandOf = (i: Pick<Item, "values">): string | undefined => {
  const v = i.values[SEAL];
  return typeof v === "string" ? v : undefined;
};

const asNight = <I extends Item>(item: I): (NightRow & { item: I })[] =>
  isState(item.kind) && item.status === "done" && item.start && item.end
    ? [{ start: item.start, end: item.end, band: bandOf(item), item }]
    : [];

/** The voci without the nights the other hand's stand for (kept in the day, not read). */
export function withoutKept<I extends Item>(items: readonly I[]): readonly I[] {
  if (!items.some((i) => bandOf(i) && i.end)) return items;
  const kept = new Set(
    nightsRead(items.flatMap(asNight)).flatMap((n) => n.kept.map((k) => k.item)),
  );
  return items.filter((i) => !kept.has(i));
}

/** The sleep pieces known around a day and its own voci, typed against the band's. */
export type SleepRows<I> = {
  /** Every piece read, the day's and the others. */
  pieces: { start: Date; end: Date }[];
  /** The day's voci read, and those kept beside them. */
  read: I[];
  kept: I[];
  /** The kept ones whose night is not the same as the one read: the user's to settle (Q-657). */
  differ: I[];
};

export function sleepRows<I extends Item>(
  items: readonly I[],
  spans: readonly (NightRow & { item?: undefined })[],
): SleepRows<I> {
  const own = items.flatMap(asNight);
  const all: (NightRow & { item?: I | undefined })[] = [...spans, ...own];
  const bare = (rows: typeof all) => rows.map(({ start, end }) => ({ start, end }));
  if (!all.some((r) => r.band))
    return { pieces: bare(all), read: own.map((o) => o.item), kept: [], differ: [] };
  // the band's night read with the spans and with the day is one row, not two that meet
  const twice = (r: (typeof all)[number]) =>
    !!r.band &&
    !r.item &&
    own.some((o) => o.band && +o.start === +r.start && +o.end === +r.end);
  const rows = all.filter((r) => !twice(r));
  const nights = nightsRead(rows);
  const kept = new Set(nights.flatMap((n) => n.kept));
  const itemsOf = (list: typeof all) => list.flatMap((r) => (r.item ? [r.item] : []));
  return {
    pieces: bare(rows.filter((r) => !kept.has(r))),
    read: itemsOf(rows.filter((r) => !kept.has(r))),
    kept: itemsOf([...kept]),
    differ: itemsOf(nights.flatMap((n) => (n.differ ? n.kept : []))),
  };
}

/** The done counts of a day's steps, as `totalByDay` takes them: `items` the day's steps voci. */
export function stepCounts(
  day: string,
  items: readonly Pick<Item, "start" | "minute" | "values">[],
): { day: string; n: number; at: number | null }[] {
  if (!items.some(bandOf))
    return items.map((i) => ({ day, n: Number(i.values["steps"] ?? 0), at: i.minute }));
  return countsRead(
    items.flatMap((i) =>
      i.values["steps"] === undefined
        ? []
        : [
            {
              day,
              n: Number(i.values["steps"]),
              at: i.start?.getTime() ?? null,
              band: bandOf(i),
            },
          ],
    ),
  );
}
