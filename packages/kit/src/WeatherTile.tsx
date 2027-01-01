"use client";
/**
 * WeatherTile — the weather in the day's card (W-47 round 6, fault 6; VIS-75): «7° Quasi sereno»
 * with the sun (or the moon) inside the tile, on its arc where it is in the day; the sky behind
 * the card keeps only its clouds and rain. Tapped, its ground runs down into the weather's own card
 * (`panel`; PAT-13, W-273 (4)): the tile goes on saying the degrees, the card does not.
 */
import type { ReactNode } from "react";
import { useGrown } from "./grown";
import { skyAt } from "./sky";

/** The one part the tile grows into. */
const CARD = "il tempo";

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
  const grown = useGrown();
  const { inside } = grown;
  const open = grown.key !== null && inside !== null;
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
  return (
    <>
      <button
        type="button"
        className={"k-wxt" + (open ? " k-grown" : "")}
        aria-expanded={open}
        onClick={() => grown.toggle(CARD)}
        {...grown.tile(CARD)}
      >
        {head}
      </button>
      {open && (
        <inside.GrownPart grown={grown} label={CARD}>
          {panel}
        </inside.GrownPart>
      )}
    </>
  );
}
