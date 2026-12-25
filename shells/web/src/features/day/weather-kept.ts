/**
 * The weather of the days a device drew, kept beside its rows (W-237, ADR-0070): the network's, so
 * asked of `/api/meteo` and kept here for when there is none. One day's is never drawn on another,
 * nor one place's after the city changed: each is kept under its day, with the place it is of. Gone with «Esci» and with the switch off.
 */
import { WEATHER as KEY } from "@lifeos/app/device/start";
import type { Place } from "@lifeos/core/account/place";
import type { DayChips } from "@lifeos/core/engines/environment";
import type { IsoDate } from "@lifeos/core/engines/time";

/** A day's weather as Oggi draws it: where, its values, the hour its card speaks of. */
export type DayWeather = { p: Place; w: DayChips; hour: number };
/** `at`: when it came, in ms. */
type Kept = DayWeather & { at: number };

/** The days kept, the newest answers: two weeks of looking around. */
const DAYS = 14;
/** The server keeps an answer an hour (`_server/weather.ts`): sooner it would say the same. */
const FRESH_MS = 3_600_000;

function all(): Record<IsoDate, Kept> {
  try {
    const it: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return it && typeof it === "object" ? (it as Record<IsoDate, Kept>) : {};
  } catch {
    return {};
  }
}

export const samePlace = (a: Place, b: Place) =>
  a.name === b.name && a.latitude === b.latitude && a.longitude === b.longitude;

/** The last weather that came for this day in this place; null: none did. */
export function keptWeather(day: IsoDate, place: Place): Kept | null {
  const it = all()[day];
  return it?.p && it.w && samePlace(it.p, place) ? it : null;
}

export function keepWeather(day: IsoDate, got: DayWeather, at: number): void {
  const newest = Object.entries({ ...all(), [day]: { ...got, at } })
    .sort(([, a], [, b]) => b.at - a.at)
    .slice(0, DAYS);
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(newest)));
  } catch {
    // no room: asked again the next time
  }
}

/** Whether what is kept says what the server would: of this hour, and not an hour old. */
export const isFresh = (it: Kept | null, hour: number, now: number) =>
  !!it && it.hour === hour && now - it.at < FRESH_MS && now >= it.at;
