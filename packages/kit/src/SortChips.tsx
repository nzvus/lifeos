"use client";
/**
 * SortChips (PAT-42): a list's declared sort keys as one band of tiles, never a drop-down; many
 * keys scroll sideways, never wrap (his §239). No «Ordina per» tile: the band says it (his §240).
 * The key that is on shows its way (↓ from the highest, ↑ from the lowest) and a tap on it turns
 * it round (his W-21: «sia in modo crescente che decrescente per ognuno»): the caller gets the
 * same key again and flips.
 */
import { WORDS } from "./words";

export type SortWay = "down" | "up";
const ARROW: Record<SortWay, string> = { down: "↓", up: "↑" };

export function SortChips({
  keys,
  value,
  way,
  onChange,
}: {
  keys: readonly { key: string; label: string }[];
  value: string;
  /** The way of the key that is on; none = the list has one way only. */
  way?: SortWay;
  /** A key tapped: another one, or the one that is on (turn it round). */
  onChange: (key: string) => void;
}) {
  return (
    <div className="k-hrow k-sortband" role="group" aria-label={WORDS.sortBy}>
      {keys.map((k) => {
        const on = k.key === value;
        return (
          <button
            key={k.key}
            type="button"
            className={"k-chip k-hchip" + (on ? " on" : "")}
            aria-pressed={on}
            {...(on && way ? { "aria-label": k.label + ", " + WORDS.sortWay[way] } : {})}
            onClick={() => onChange(k.key)}
          >
            {k.label}
            {on && way ? " " + ARROW[way] : ""}
          </button>
        );
      })}
    </div>
  );
}
