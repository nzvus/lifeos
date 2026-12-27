/**
 * A thing's members as a small row that scrolls sideways (his 20 Nov, proposal §129–§130; VIS-40):
 * a food's brands instead of «1 prodotto». With `onPick` it is a choice — one chip is on, a tap
 * puts another on and the box redraws with it; without, the chips only name. No written label
 * (his «non mi piace "marche" scritto così… niente, meglio pure»): it is the row's aria-label.
 * Never wraps; the edge with more fades, as the doors' row does — but with a «+N» (`more`) it does,
 * so that the tile is seen (PAT-40). The kit knows no type (PAT-81).
 */
import type { ReactNode } from "react";

export type ChipItem = { key: string; label: string; value?: string };

export function ChipRow({
  label,
  items,
  selected,
  onPick,
  more,
}: {
  label: string;
  items: ChipItem[];
  selected?: string;
  onPick?: (key: string) => void;
  /** The «+N» (`useNext`), the row's last chip; null once all are shown. */
  more?: ReactNode;
}) {
  if (items.length === 0) return null;
  const inner = (i: ChipItem) => (
    <>
      <span>{i.label}</span>
      {i.value && <span className="k-meta">{i.value}</span>}
    </>
  );
  return (
    <div
      className={more === undefined ? "k-hrow" : "k-chips"}
      role={onPick ? "group" : "list"}
      aria-label={label}
    >
      {items.map((i) =>
        onPick ? (
          <button
            key={i.key}
            type="button"
            className="k-chip k-hchip"
            aria-pressed={i.key === selected}
            onClick={() => onPick(i.key)}
          >
            {inner(i)}
          </button>
        ) : (
          <span key={i.key} role="listitem" className="k-chip static k-hchip">
            {inner(i)}
          </span>
        ),
      )}
      {more}
    </div>
  );
}
