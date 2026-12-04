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
 * Second round (his W-83: «più design contemporaneamente… senza sprecare spazio»): each tile also
 * carries the cibo's voto with that stato (`--vtone`, its band's colour), and the looks combine
 * channels — see kit.css «stato looks», each named by what it says.
 */
import type { CSSProperties } from "react";
import { F } from "./format";

export type StatoTouch = {
  /** The thing it changes («vitC»), its short word («C») and its colour family. */
  key: string;
  label: string;
  family: "vit" | "min" | "water" | "all";
  /** % kept, < 100. */
  kept: number;
};

export type StatoOption = {
  key: string;
  label: string;
  group: string;
  touches: readonly StatoTouch[];
  /** The cibo's voto with this stato (W-83 (1)). */
  voto?: number;
};

const vstyle = (voto: number | undefined) =>
  voto === undefined ? {} : { "--vtone": F.judge(voto).tone };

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
  start: { label: string; guessed: boolean; voto?: number };
  options: readonly StatoOption[];
  /** The stati on. */
  value: readonly string[];
  onToggle: (key: string) => void;
}) {
  return (
    <div className="k-hrow k-statorow" role="group" aria-label={label}>
      <span
        className={"k-chip k-hchip static k-statostart" + (start.guessed ? " stima" : "")}
        style={vstyle(start.voto) as CSSProperties}
      >
        <span className="k-statoname">
          {start.label}
          {start.voto !== undefined && <b className="k-statovoto">{start.voto}</b>}
        </span>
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
              {
                ...(worst
                  ? {
                      "--kept": Math.min(worst.kept, 100) + "%",
                      "--tone": `var(--stato-${worst.family})`,
                    }
                  : {}),
                ...vstyle(o.voto),
              } as CSSProperties
            }
          >
            <span className="k-statoname">
              {o.label}
              {o.voto !== undefined && <b className="k-statovoto">{o.voto}</b>}
            </span>
            {worst && (
              <span className="k-statonum">
                {worst.label} {worst.kept > 100 ? "+" : "−"}
                {Math.abs(100 - worst.kept)}%
              </span>
            )}
            {o.touches.length > 0 && (
              <span className="k-statostrip" aria-hidden>
                {o.touches.map((t) => (
                  <i
                    key={t.key}
                    className={"k-statoband " + t.family}
                    style={
                      { "--lost": Math.min(Math.abs(100 - t.kept), 100) } as CSSProperties
                    }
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
