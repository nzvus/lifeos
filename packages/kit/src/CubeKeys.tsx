"use client";
/**
 * The cube's legend (PAT-106): the parts themselves, in their colours; a tap zooms onto one. In
 * a live activity (PAT-63; his W-101, Q-363 (a), Q-364 (a)) it is the row on top: the add at its
 * head, each chip with its done share as a line in its colour, and a chip held shows its verbs in
 * the row's place. Split from `Cube.tsx`.
 */
import { useEffect, useRef, type CSSProperties } from "react";
import type { CubeHands, CubePart } from "./Cube";
import { useHoldAway } from "./hold-away";

const hue = (h?: string) => (h ? " mu-" + h : "");

export function CubeKeys({
  parts,
  lit,
  pick,
  live,
}: {
  parts: readonly CubePart[];
  lit: string | null;
  pick: (key: string) => void;
  live?: NonNullable<CubeHands["live"]>;
}) {
  // the legend follows the pick: its chip is brought into view, the page never moved
  const legend = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = legend.current;
    const key = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && key)
      row.scrollLeft =
        key.offsetLeft - row.offsetLeft - (row.clientWidth - key.offsetWidth) / 2;
  }, [lit]);
  // a hold on a chip (a live activity): its verbs; the tap that ends it is not a pick
  const hold = useHoldAway(live?.onHold);
  if (live?.held)
    return (
      <div className="k-hrow k-cubelegend held" role="group">
        {live.held}
      </div>
    );
  return (
    <div className="k-hrow k-cubelegend" role="group" ref={legend}>
      {live?.add && (
        <button
          type="button"
          className="k-cubekey add"
          aria-label={live.add.label}
          onClick={live.add.onClick}
        >
          +
        </button>
      )}
      {parts.map((p) => (
        <button
          key={p.key}
          type="button"
          className={"k-cubekey" + hue(p.hue)}
          aria-pressed={lit === p.key}
          {...(live
            ? {
                style: {
                  "--v": Math.round((live.shares[p.key] ?? 0) * 100) + "%",
                } as CSSProperties,
                ...hold.on(p.key),
              }
            : {})}
          onClick={() => {
            if (!hold.wasHeld()) pick(p.key);
          }}
        >
          <i aria-hidden="true" />
          {p.name}
        </button>
      ))}
    </div>
  );
}
