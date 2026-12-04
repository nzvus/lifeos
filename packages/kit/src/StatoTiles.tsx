"use client";
/**
 * StatoTiles — a riga's stati, under its marca · confezione tiles (change 2026-12-04-stato §3b,
 * his W-71): one sideways row, never wrapping (VIS-110); a tap sets or clears a stato, one per
 * group. Round 3 (his W-84 on look F «tutto», changed): no start tile — no cottura picked is the
 * start as bought, which stays data; every tile alike, no bars. Each tile: its drawing faint behind
 * the word (`Glyph` `stato`), the ground filled to what is kept of the thing it changes most, the
 * border and the voto in the voto's band (W-83 (1)). What a stato changes is said in words, in its
 * «cos'è» under the row, when a tap sets it (Q-319 (a): one look for every explained thing).
 */
import { useState, type CSSProperties } from "react";
import { F } from "./format";
import { Glyph } from "./Glyph";
import { InfoTile } from "./InfoTile";
import { FactRow, type Fact } from "./FactRow";

export type StatoTouch = {
  /** The thing it changes («vitC») and its colour family. */
  key: string;
  family: "vit" | "min" | "water" | "fibre" | "all";
  /** % kept, < 100. */
  kept: number;
};

export type StatoOption = {
  key: string;
  label: string;
  group: string;
  /** Its drawing's key (`ICONS.stati`): the stato, or the parte edibile's refuse. */
  drawing: string;
  touches: readonly StatoTouch[];
  /** The cibo's voto after a tap on it: the whole pick (W-83 (1), stato §22). */
  voto?: number;
  /** Its «cos'è»: what it is, what it changes on this cibo (a sentence, the app's words), the source. */
  about?: { what: string; touches: string; source?: string };
  /**
   * Each value it changes as a fact tile in its «cos'è», in place of the sentence (Q-330 (a), stato
   * §22): the factor, the studies' band under it, his own typed by a hold.
   */
  factors?: readonly Fact[];
};

export function StatoTiles({
  label,
  options,
  value,
  onToggle,
}: {
  /** What the row is («Stato di Patate»), for screen readers. */
  label: string;
  options: readonly StatoOption[];
  /** The stati on. */
  value: readonly string[];
  onToggle: (key: string) => void;
}) {
  // the stato last set by a tap: its «cos'è» shows under the row while it is on
  const [said, setSaid] = useState<string | null>(null);
  const shown = options.find((o) => o.key === said && value.includes(o.key));
  return (
    <>
      <div className="k-hrow k-statorow" role="group" aria-label={label}>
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
              onClick={() => {
                setSaid(on ? null : o.key);
                onToggle(o.key);
              }}
              style={
                {
                  ...(worst
                    ? {
                        "--kept": Math.min(worst.kept, 100) + "%",
                        "--tone": `var(--stato-${worst.family})`,
                      }
                    : {}),
                  ...(o.voto !== undefined ? { "--vtone": F.judge(o.voto).tone } : {}),
                } as CSSProperties
              }
            >
              <span className="k-statodraw" aria-hidden>
                <Glyph of={{ stato: o.drawing }} size="l" />
              </span>
              <span className="k-statoname">
                {o.label}
                {o.voto !== undefined && <b className="k-statovoto">{o.voto}</b>}
              </span>
            </button>
          );
        })}
      </div>
      {shown?.about && (
        <InfoTile
          title={shown.label}
          // the factors' tiles say what it changes: the sentence only without them (rule 03)
          text={
            shown.about.what + (shown.factors?.length ? "" : " " + shown.about.touches)
          }
          explain={{
            ...(shown.voto !== undefined ? { tone: F.judge(shown.voto).tone } : {}),
            ...(shown.about.source ? { source: shown.about.source } : {}),
          }}
        />
      )}
      {shown?.factors && shown.factors.length > 0 && (
        <FactRow facts={shown.factors} label={shown.label} />
      )}
    </>
  );
}
