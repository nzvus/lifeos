/**
 * HeadChip (PAT-42): one tile of a list's head — a sort key, a filter —, on or off, the same in
 * `SortChips`, `ChoiceList` and `Collection`. A sort key that is on shows its way and says it.
 */
import { WORDS } from "./words";

export type SortWay = "down" | "up";
const ARROW: Record<SortWay, string> = { down: "↓", up: "↑" };

export function HeadChip({
  label,
  on,
  way,
  onTap,
}: {
  label: string;
  on: boolean;
  /** A sort key's way; none: a filter, or a list with one way only. */
  way?: SortWay | undefined;
  onTap: () => void;
}) {
  return (
    <button
      type="button"
      className={"k-chip k-hchip" + (on ? " on" : "")}
      aria-pressed={on}
      {...(on && way ? { "aria-label": label + ", " + WORDS.sortWay[way] } : {})}
      onClick={onTap}
    >
      {label}
      {on && way ? " " + ARROW[way] : ""}
    </button>
  );
}
