"use client";
/**
 * The weather of the day the device draws (W-237, VIS-75): the network's, so never waited for. The
 * day is drawn first; the last one kept for that very day stands at once, else its room alone,
 * while the server is asked (`/api/meteo`). With no network and none kept, or when none comes:
 * none, as the server's page with a weather service that does not answer.
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import { weatherAsked } from "@lifeos/core/engines/environment";
import {
  isFresh,
  keepWeather,
  keptWeather,
  samePlace,
  type DayWeather,
} from "@/features/day/weather-kept";
import type { DayRead } from "../../(app)/oggi/day-load";

/** A server that does not answer is not waited for longer: the room goes. */
const WAIT_MS = 10_000;

const onNet = (ear: () => void) => {
  window.addEventListener("online", ear);
  window.addEventListener("offline", ear);
  return () => {
    window.removeEventListener("online", ear);
    window.removeEventListener("offline", ear);
  };
};
/** Whether there is a network, told again when it comes or goes. */
export const useOnline = () =>
  useSyncExternalStore(
    onNet,
    () => navigator.onLine,
    () => true,
  );

export function useWeatherHere(d: DayRead | null): DayWeather | "awaited" | null {
  const online = useOnline();
  const { date = null, today = null, place = null, nowMinute = null } = d ?? {};
  // as the server's page: now today (the night's minutes go past 24:00), midday on another day
  const hour = nowMinute === null ? 12 : Math.floor(nowMinute / 60) % 24;
  const wanted =
    date && today && place && weatherAsked(date, today) ? { date, place } : null;
  const key = wanted && [date, hour, JSON.stringify(place)].join(" ");
  /** The ask that ended last, with an answer or none. */
  const [ended, setEnded] = useState<string | null>(null);

  useEffect(() => {
    if (!wanted || !online) return;
    if (isFresh(keptWeather(wanted.date, wanted.place), hour, Date.now())) return;
    const stop = new AbortController();
    let left = false;
    const late = setTimeout(() => stop.abort(), WAIT_MS);
    void fetch("/api/meteo?giorno=" + wanted.date, { signal: stop.signal })
      .then((r) => (r.ok ? (r.json() as Promise<DayWeather | null>) : null))
      // none came, or another city's (its change is still on its way here): what was kept stays
      .then((got) => {
        if (got && samePlace(got.p, wanted.place))
          keepWeather(wanted.date, got, Date.now());
      })
      .catch(() => {})
      .finally(() => {
        clearTimeout(late);
        if (!left) setEnded(key);
      });
    return () => {
      left = true;
      clearTimeout(late);
      stop.abort();
    };
    // `key` says the day, the hour and the place
  }, [key, online]);

  if (!wanted) return null;
  return (
    keptWeather(wanted.date, wanted.place) ?? (online && ended !== key ? "awaited" : null)
  );
}
