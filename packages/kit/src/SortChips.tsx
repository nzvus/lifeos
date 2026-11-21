"use client";
/**
 * SortChips (PAT-42): a list's declared sort keys as one band of tiles, never a drop-down; many
 * keys scroll sideways, never wrap (his §239). No «Ordina per» tile: the band says it (his §240).
 */
import { WORDS } from "./words";

export function SortChips({
  keys,
  value,
  onChange,
}: {
  keys: readonly { key: string; label: string }[];
  value: string;
  onChange: (key: string) => void;
}) {
  return (
    <div className="k-hrow k-sortband" role="group" aria-label={WORDS.sortBy}>
      {keys.map((k) => (
        <button
          key={k.key}
          type="button"
          className={"k-chip k-hchip" + (k.key === value ? " on" : "")}
          aria-pressed={k.key === value}
          onClick={() => onChange(k.key)}
        >
          {k.label}
        </button>
      ))}
    </div>
  );
}
