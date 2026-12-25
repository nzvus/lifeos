/**
 * app/_server/weather.ts — a day's weather and air for Today's chips (E11):
 * Open-Meteo, no key, fetched by the server and kept by Next for an hour
 * (the same request on another page reads the cache), nothing stored in
 * the database. Only days Open-Meteo answers for (92 days back, 15 ahead);
 * a slow or failed answer gives no chips, never a broken page.
 * Asked by Oggi's page and, for the day a device draws, by `/api/meteo` (W-237): one function.
 */
import "server-only";
import {
  addDays,
  localParts,
  logicalDay,
  type DayClock,
  type IsoDate,
} from "@lifeos/core/engines/time";
import {
  AIR,
  HOURLY,
  airUrl,
  dayChips,
  mergeHours,
  readHourly,
  weatherAsked,
  weatherUrl,
  type DayChips,
} from "@lifeos/core/engines/environment";
import type { Place } from "@lifeos/core/account/place";
import type { DayWeather } from "@/features/day/weather-kept";

async function get(url: string): Promise<unknown> {
  const r = await fetch(url, {
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(2500),
  });
  if (!r.ok) throw new Error("open-meteo " + r.status);
  return r.json();
}

async function weatherChips(
  place: Place,
  day: IsoDate,
  today: IsoDate,
  timeZone: string,
  hour: number,
): Promise<DayChips | null> {
  if (!weatherAsked(day, today)) return null;
  const p = { latitude: place.latitude, longitude: place.longitude, timeZone };
  try {
    const [w, a] = await Promise.all([
      get(weatherUrl(p, addDays(day, -1), day)),
      get(airUrl(p, day, day)).catch(() => ({})),
    ]);
    const daily = (
      w as { daily?: { time?: string[]; sunrise?: string[]; sunset?: string[] } }
    ).daily;
    const i = daily?.time?.indexOf(day) ?? -1;
    const sun =
      i >= 0 && daily?.sunrise?.[i] && daily?.sunset?.[i]
        ? { sunrise: daily.sunrise[i]!, sunset: daily.sunset[i]! }
        : undefined;
    return dayChips(
      day,
      mergeHours(readHourly(w as never, HOURLY), readHourly(a as never, AIR)),
      sun,
      hour,
    );
  } catch {
    return null;
  }
}

/**
 * The weather and the air of a day where the person lives (E11), and the hour its card speaks
 * of: now today, midday on another day. Null: no city set, or none came.
 */
export async function weatherOf(
  { place, clock }: { place: Place | null; clock: DayClock },
  day: IsoDate,
  now: Date,
): Promise<DayWeather | null> {
  if (!place) return null;
  const today = logicalDay(now, clock);
  const hour =
    day === today ? Math.floor(localParts(now, clock.timeZone).minute / 60) : 12;
  const w = await weatherChips(place, day, today, clock.timeZone, hour);
  return w && { p: place, w, hour };
}
