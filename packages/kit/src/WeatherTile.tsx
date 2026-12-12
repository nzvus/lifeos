"use client";
/**
 * WeatherTile — the weather in the day's card (W-47 round 6, fault 6; VIS-75): «7° Quasi sereno»
 * with the sun (or the moon) inside the tile, on its arc where it is in the day; the sky behind
 * the card keeps only its clouds and rain. Tapped, it grows in place at full width into the
 * weather's own card (`panel`) in the tile's place; the panel shuts it (`useWeatherShut`).
 */
import { createContext, useContext, useState, type ReactNode } from "react";
import { skyAt } from "./sky";

/** The grown weather's way back into its tile (the panel's own last tap shuts it). */
const Shut = createContext<(() => void) | null>(null);
export const useWeatherShut = () => useContext(Shut);

/** The arc's day: sunrise to night, as the hero's sky (VIS-61). */
const FROM = 6 * 60;
const TO = 21 * 60;

export function WeatherTile({
  temp,
  word,
  now,
  panel,
}: {
  temp: string;
  word: string;
  /** The clock's minute, or null on a day that is not today (the sun at noon). */
  now: number | null;
  panel?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const f = now === null ? 0.5 : Math.min(1, Math.max(0, (now - FROM) / (TO - FROM)));
  const sun = skyAt(now === null ? 13 : Math.floor(now / 60) % 24).sun;
  // the arc in a 40 × 20 box: from the left foot over the top to the right foot
  const x = 4 + f * 32;
  const y = 18 - Math.sin(f * Math.PI) * 14;
  const head = (
    <>
      <svg className="k-wxt-arc" viewBox="0 0 40 20" aria-hidden="true">
        <path d="M4 18 A16 14 0 0 1 36 18" className="path" />
        <circle cx={x} cy={y} r="3.5" className={sun ? "sun" : "moon"} />
      </svg>
      <b>{temp}</b>
      <span>{word}</span>
    </>
  );
  if (!panel)
    return (
      <span className="k-wxt" role="group" aria-label={temp + " " + word}>
        {head}
      </span>
    );
  // grown, the panel stands in the tile's place: the sky and the degrees are said once (rule 03)
  if (open)
    return (
      <div className="k-wxt-wrap open">
        <Shut.Provider value={() => setOpen(false)}>
          <div className="k-wxt-panel">{panel}</div>
        </Shut.Provider>
      </div>
    );
  return (
    <div className="k-wxt-wrap">
      <button
        type="button"
        className="k-wxt"
        aria-expanded={false}
        onClick={() => setOpen(true)}
      >
        {head}
      </button>
    </div>
  );
}
