/**
 * KcalTile — the day's kcal against its target in the voto's number tile's family (W-46 round 8,
 * kept by his 2 Dec under Q-214: «per ora lasci quella semplice di prima»): filled from the
 * bottom to eaten ÷ target with the same wave, «1.891 / 2.205 kcal» in its zone's colour. The
 * kcal and consumo tile that replaces it is its own study (W-47). Plain markup: a server page
 * may render it.
 */
import type { CSSProperties } from "react";
import { F } from "./format";

export function KcalTile({
  eaten,
  target,
  tone,
}: {
  /** Eaten + planned. */
  eaten: number;
  target: number | null;
  /** Its zone's colour (`var(--heat-…)`), else ink. */
  tone: string;
}) {
  const f = target ? Math.min(1, eaten / target) : 0;
  const yv = 100 - f * 100;
  const wave = `M0 ${yv} C 20 ${yv - 4}, 40 ${yv - 4}, 60 ${yv} S 100 ${yv + 4}, 120 ${yv}`;
  return (
    <span
      className="k-kcaltile"
      style={{ "--band": tone } as CSSProperties}
      aria-label={F.n(eaten, 0) + (target ? " su " + F.n(target, 0) : "") + " kcal"}
    >
      <svg viewBox="0 0 120 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={wave + " V100 H0Z"} className="fill" />
        <path d={wave} className="edge" />
      </svg>
      <span className="k-kcaltile-v" aria-hidden="true">
        <b className="k-num">{F.n(eaten, 0)}</b>
        {target ? <span className="k-kcaltile-t">/ {F.n(target, 0)}</span> : null}
        <small>kcal</small>
      </span>
    </span>
  );
}
