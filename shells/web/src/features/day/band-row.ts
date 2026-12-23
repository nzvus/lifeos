/**
 * What the band brings to Oggi's rows (BD-40, BD-44, Q-660 (a)), all of it off with `BAND_SHOWN`:
 * the facts an open row draws beside its number, the body's day's tiles and its place, and which
 * row an address opens. No read here: everything is in the voci the page holds. Pure.
 */
import { bandOf } from "@lifeos/core/band/items";
import { openedNight, openedSteps, type Opened } from "@lifeos/core/band/opened";
import type { DayItem } from "@lifeos/core/day";
import { typeOf } from "@lifeos/core/kinds";
import { sleepRowsOf } from "@lifeos/app/day/water";
import { F, type Fact } from "@lifeos/kit";
import { deviceHead } from "@/features/box/plan";
import { BAND_SHOWN } from "@/features/band/writes";
import { minutesBetween } from "./boxes";
import { dayReadings } from "./readings";
import { nightOf, sleepOfDay, type ScoreContext } from "./score";
import { FIELDS, keyWords } from "./words";

/** A row's hours or phases; null with no band's value of its own, or one that is not its number. */
export function openedOf(
  i: DayItem,
  items: readonly DayItem[],
  ctx: ScoreContext,
): Opened | null {
  if (!BAND_SHOWN || !items.some(bandOf)) return null;
  const own = minutesBetween(i.start, i.end);
  if (own === null) return openedSteps(i);
  // the night's own row speaks for all its pieces, as its hours do (`nightWordsOf`)
  const n = sleepOfDay(items, ctx).night;
  if (!n || n.pieces < 2 || nightOf(items, ctx) !== i) return openedNight([i], own);
  const pieces = sleepRowsOf(items, ctx).read.filter(
    (x) => x.start! >= n.bed && x.end! <= n.wake,
  );
  return openedNight(pieces, n.asleepMin);
}

/** The other numbers a device says of the same thing, each a tile: only those it gave. */
export function deviceTiles(i: DayItem): Fact[] {
  const head = deviceHead(i.kind.key);
  const type = head && typeOf(i.kind.key);
  if (!type || !("fields" in type)) return [];
  return type.fields.flatMap((f) => {
    const raw = i.values[f.key];
    if (f.type !== "integer" || f.key === head.key || raw === undefined) return [];
    const label = FIELDS[f.key] ?? keyWords(f.key);
    return [{ key: f.key, label, shown: F.num(Number(raw), f.unit ?? "") }];
  });
}

/**
 * The day's lists with the body's day right after its night (Q-660 (a)): it has no hour, so it
 * leaves the untimed ones and stands at the night's. With no night on the day it stays among the
 * untimed, beside the band's Passi, which have no hour either.
 */
export function afterNight(
  timed: DayItem[],
  untimed: DayItem[],
  night: DayItem | null,
): [timed: DayItem[], untimed: DayItem[]] {
  const at = night ? timed.indexOf(night) : -1;
  const body = at < 0 ? [] : untimed.filter((i) => deviceHead(i.kind.key));
  if (body.length === 0) return [timed, untimed];
  return [timed.toSpliced(at + 1, 0, ...body), untimed.filter((i) => !body.includes(i))];
}

/**
 * The row `?apri=<type>` opens, its id; undefined for no such row here, or a word that is no type:
 * the day then opens plainly. Of two or more: the night that is read; else the band's (of two
 * bands, the one that counted more); else the reading the day's count is read from; else the first.
 */
export function rowToOpen(
  type: unknown,
  shown: readonly DayItem[],
  items: readonly DayItem[],
  night: DayItem | null,
): string | undefined {
  if (!BAND_SHOWN) return undefined;
  const own = shown.filter((i) => i.kind.key === type);
  if (own.length < 2) return own[0]?.id;
  const count = (i: DayItem) => Number(i.values["steps"] ?? 0);
  const band = own.filter(bandOf).sort((a, b) => count(b) - count(a));
  const { last } = dayReadings(items);
  return (own.find((i) => i === night) ??
    band[0] ??
    own.find((i) => i.id === last) ??
    own[0])!.id;
}
