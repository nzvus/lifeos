"use client";
/**
 * The cube's legend (PAT-106): the parts themselves, in their colours; a tap zooms onto one. In
 * a live activity (PAT-63; his W-101, Q-363 (a), Q-364 (a)) it is the row on top: the add at its
 * head, each chip with its done share as a line in its colour, and a chip held shows its verbs in
 * the row's place. Split from `Cube.tsx`.
 */
import { useEffect, useRef, type CSSProperties } from "react";
import type { CubeHands, CubePart } from "./Cube";

/** A press held this long is a hold, not a tap (Q-364 (a)). */
const HOLD_MS = 500;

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
  const hold = useRef<{ t: ReturnType<typeof setTimeout> | null; done: boolean }>({
    t: null,
    done: false,
  });
  const press = (k: string) => {
    if (!live?.onHold) return;
    hold.current.done = false;
    hold.current.t = setTimeout(() => {
      hold.current.done = true;
      // the finger's lift would tap the verb now under it: that one click is swallowed (a
      // listener on the document, since the cube may be drawn anew for the held part)
      const swallow = (e: Event) => {
        e.stopPropagation();
        e.preventDefault();
        hold.current.done = false;
        document.removeEventListener("pointerdown", drop, true);
      };
      const drop = () => document.removeEventListener("click", swallow, true);
      document.addEventListener("click", swallow, { capture: true, once: true });
      document.addEventListener("pointerdown", drop, { capture: true, once: true });
      live.onHold?.(k);
    }, HOLD_MS);
  };
  const release = () => {
    if (hold.current.t) clearTimeout(hold.current.t);
    hold.current.t = null;
  };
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
                onPointerDown: () => press(p.key),
                onPointerUp: release,
                onPointerLeave: release,
                onPointerCancel: release,
                onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
              }
            : {})}
          onClick={() => {
            if (hold.current.done) {
              hold.current.done = false;
              return;
            }
            pick(p.key);
          }}
        >
          <i aria-hidden="true" />
          {p.name}
        </button>
      ))}
    </div>
  );
}
