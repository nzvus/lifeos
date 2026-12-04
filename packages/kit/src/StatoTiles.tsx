"use client";
/**
 * StatoTiles — a riga's stati, under its marca · confezione tiles (change 2026-12-04-stato §3b,
 * his W-71): one sideways row, never wrapping (VIS-110). First the start as bought («Crudo»,
 * a stima: guessed), then each stato that applies; a tap sets or clears it, one per group.
 * Each tile says what it changes (W-72 (2), W-73: «il più compatto e piccolo possibile»), in
 * one of three looks drawn for the round (`data-stato-look` on the page, default «strip»):
 * strip — under the word, one band per thing it changes, in that thing's colour, as long as the
 * loss; fill — the tile's ground filled to what is kept of the thing it changes most; num — the
 * biggest loss written («C −25 %»). Round only: the look he picks stays, the other two go.
 */
import type { CSSProperties } from "react";

export type StatoTouch = {
  /** The thing it changes («vitC»), its short word («C») and its colour family. */
  key: string;
  label: string;
  family: "vit" | "min";
  /** % kept, < 100. */
  kept: number;
};

export type StatoOption = {
  key: string;
  label: string;
  group: string;
  touches: readonly StatoTouch[];
};

export function StatoTiles({
  label,
  start,
  options,
  value,
  onToggle,
}: {
  /** What the row is («Stato di Patate»), for screen readers. */
  label: string;
  /** The start as bought, its word, and whether it is guessed (a stima). */
  start: { label: string; guessed: boolean };
  options: readonly StatoOption[];
  /** The stati on. */
  value: readonly string[];
  onToggle: (key: string) => void;
}) {
  return (
    <div className="k-hrow k-statorow" role="group" aria-label={label}>
      <span
        className={"k-chip k-hchip static k-statostart" + (start.guessed ? " stima" : "")}
      >
        {start.label}
      </span>
      {options.map((o) => {
        const on = value.includes(o.key);
        const worst = o.touches.reduce<StatoTouch | null>(
          (w, t) => (!w || t.kept < w.kept ? t : w),
          null,
        );
        return (
          <button
            key={o.key}
            type="button"
            className={"k-chip k-hchip k-stato" + (on ? " on" : "")}
            aria-pressed={on}
            onClick={() => onToggle(o.key)}
            style={
              worst
                ? ({
                    "--kept": worst.kept + "%",
                    "--tone": `var(--micro-${worst.family})`,
                  } as CSSProperties)
                : undefined
            }
          >
            <span className="k-statoname">{o.label}</span>
            {worst && (
              <span className="k-statonum">
                {worst.label} −{100 - worst.kept}%
              </span>
            )}
            {o.touches.length > 0 && (
              <span className="k-statostrip" aria-hidden>
                {o.touches.map((t) => (
                  <i
                    key={t.key}
                    className={"k-statoband " + t.family}
                    style={{ "--lost": 100 - t.kept } as CSSProperties}
                  />
                ))}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
