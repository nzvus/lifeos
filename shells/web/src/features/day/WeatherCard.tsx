"use client";
/**
 * The day's weather, grown under its tile on the card (PAT-13; W-98, W-173; his 12 Dec: «mi
 * piaceva come era compatto prima… andava semplicemente uniformato… non mi piaceva che si
 * ripetessero più tile ridondanti»): the compact card — the sky's drawing, the temperature at
 * the hour and its word, the day's range with the hour on it; humidity, air, daylight, the
 * city — on the card's tile ground. A tap on it adds the curve of the hours, the air on its
 * scale (EEA) and the sun's arc; one more takes them away. No dots, nothing kept. Under its tile
 * it does not say the degrees now: the tile does (`headSays`).
 * With no `w` yet (a device asks for it, W-237): its room alone, as high as a day like any other.
 */
import { useState } from "react";
import { F, Weather } from "@lifeos/kit";
import { airWords, skyOf, type DayChips } from "@lifeos/core/engines/environment";

/** A day like any other: what the room of a weather on its way is measured on. */
const ANY: DayChips = {
  hours: [],
  code: 3,
  nowC: 10,
  rise: null,
  set: null,
  maxC: 12,
  minC: 8,
  humidity: 70,
  aqi: 30,
  daylightH: 9.5,
};

export function WeatherCard({
  w: known,
  place,
  hour,
  headSays = false,
}: {
  w: DayChips | null;
  place: string;
  hour: number;
  headSays?: boolean;
}) {
  const w = known ?? ANY;
  const [more, setMore] = useState(false);
  const sky = skyOf(w.code);
  // a day whose hours are not known has no span: never 0°
  const span = w.minC !== null && w.maxC !== null ? { low: w.minC, high: w.maxC } : null;
  const now = w.nowC ?? null;
  const said =
    "Il tempo a " +
    place +
    ": " +
    [
      sky.word,
      now !== null && !headSays ? F.num(now, "°C") : "",
      span ? "minima " + F.num(span.low, "°C") : "",
      span ? "massima " + F.num(span.high, "°C") : "",
    ]
      .filter(Boolean)
      .join(", ") +
    (more ? ". Tocca per chiudere" : ". Tocca per le ore, l’aria e la luce");
  return (
    <Weather
      open={more}
      room={!known}
      said={said}
      headSays={headSays}
      onTap={() => setMore((x) => !x)}
      data={{
        icon: sky.icon,
        word: sky.word,
        place,
        now,
        span,
        hours: w.hours,
        hour,
        facts: [
          ...(w.humidity !== null
            ? [{ key: "humidity", text: F.num(w.humidity, "%") + " umidità" }]
            : []),
          ...(w.aqi !== null
            ? [{ key: "air", text: airWords(w.aqi), doubt: w.aqi > 60 }]
            : []),
          ...(w.daylightH !== null
            ? [{ key: "light", text: F.hm(w.daylightH * 60) + " di luce" }]
            : []),
        ],
        air: w.aqi !== null ? { index: w.aqi, word: airWords(w.aqi) } : null,
        sun: w.rise !== null && w.set !== null ? { rise: w.rise, set: w.set } : null,
      }}
    />
  );
}
