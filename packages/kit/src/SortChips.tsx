"use client";
/**
 * SortChips (PAT-42): a list's declared sort keys as one band of tiles, «Ordina per» first and the
 * keys beside it, never a drop-down; many keys scroll sideways, never wrap (his §239).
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
      <span className="k-chip k-hchip static" aria-hidden="true">
        {WORDS.sortBy}
      </span>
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
