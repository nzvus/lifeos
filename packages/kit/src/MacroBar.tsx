"use client";
/**
 * MacroBar — the band's form (W-46 round 9, approved under Q-214): the four macros joined in one
 * bar across the band's width, each piece as wide as its kcal (`bandSlots`), the pasti filling it,
 * the one in view lit, the rest of the piece grey; its icon and number inside at its end in its
 * zone's colour; its zones ruler the bottom 4 px (`zoneStrip`). With `open` it unrolls from four
 * small rings into the bar, and back (VIS-90's 0,5 s; at once under reduced motion).
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Glyph } from "./Glyph";
import { F } from "./format";
import { useWidth } from "./width";
import type { NutrientsData } from "./nutrient-rows";
import {
  GAP_PX,
  SW,
  WORD,
  bandSlots,
  ease,
  macroRings,
  morphPath,
  partClass,
  range,
  zoneStrip,
  type RingPart,
} from "./macro-rings";

const T_BOX = 500;
/** The piece's height and its zones strip's (round 9: 24 px, the bottom 4 the ruler). */
const PIECE_H = 24;
const STRIP_H = 4;

/** Animates toward 1 when `open`, toward 0 when not; at once under reduced motion. */
export function useMorph(open: boolean) {
  const [t, setT] = useState(open ? 1 : 0);
  const tRef = useRef(t);
  useEffect(() => {
    const goal = open ? 1 : 0;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      tRef.current = goal;
      setT(goal);
      return;
    }
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = (now - last) / T_BOX;
      last = now;
      const cur = tRef.current;
      const next = goal > cur ? Math.min(goal, cur + dt) : Math.max(goal, cur - dt);
      tRef.current = next;
      setT(next);
      if (next !== goal) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [open]);
  return t;
}

/** A part's colour in the bar: the pasto in view as it is, the others and the planned a step down. */
const partFill = (q: RingPart) =>
  q.dim || q.planned ? `color-mix(in srgb, ${q.c} 45%, var(--sheet))` : q.c;

export function MacroBar({
  data,
  by = "foods",
  lit = null,
  open = true,
}: {
  data: NutrientsData;
  by?: "kinds" | "foods";
  lit?: string | null;
  /** In view: the rings unroll into the bar; out of view they roll back. */
  open?: boolean;
}) {
  const [ref, W] = useWidth(328);
  const t = useMorph(open);
  const rings = macroRings(data, by, lit);
  const slots = bandSlots(rings, W);
  const e = ease(t);
  // the rings while they unroll; the bar itself (HTML, its text) comes in over the last third
  const cw = W / rings.length;
  const Rr = Math.max(8, Math.min(14, cw / 2 - 6));
  const ringH = Rr * 2 + SW + 2;
  const H = ringH + (PIECE_H - ringH) * e;
  const top = (H - PIECE_H) / 2;
  const y = top + (PIECE_H - STRIP_H) / 2;
  const sw = SW - 2 + (PIECE_H - STRIP_H - (SW - 2)) * e;
  const bar = t >= 1 ? 1 : t <= 0.66 ? 0 : (t - 0.66) / 0.34;
  return (
    <div ref={ref} className="k-mbar" style={{ height: H }}>
      {bar < 1 && (
        <svg
          width={W}
          height={H}
          className="k-ring-svg k-mbar-morph"
          style={{ opacity: 1 - bar }}
          aria-hidden="true"
        >
          {rings.map((r, i) => {
            const s = slots[i]!;
            const ring = { cx: cw * i + cw / 2, cy: y, R: Rr, scale: r.scale };
            return (
              <g key={r.key}>
                <path
                  className="k-ring-track"
                  d={morphPath(
                    0,
                    r.scale * 0.9999,
                    ring,
                    { x: s.x, y, k: s.w / (r.scale || 1) },
                    t,
                  )}
                  strokeWidth={sw}
                />
                {r.parts.map((q, j) => (
                  <path
                    key={q.key + j}
                    className={partClass(q)}
                    d={morphPath(
                      q.g0,
                      q.g1,
                      ring,
                      { x: s.x, y, k: s.k },
                      t,
                      j ? GAP_PX / 2 : 0,
                    )}
                    stroke={q.c}
                    strokeWidth={sw}
                  />
                ))}
              </g>
            );
          })}
        </svg>
      )}
      {bar > 0 && (
        <div className="k-mbar-row" style={{ top, opacity: bar }}>
          {rings.map((r, i) => {
            const s = slots[i]!;
            const strip = zoneStrip(data.macros[i]?.zones, r.v, s.g);
            return (
              <span
                key={r.key}
                className={"k-mbar-piece" + (r.reached ? " ok" : "")}
                style={{ width: s.w, "--band": r.tone } as CSSProperties}
                aria-label={
                  WORD[r.key] +
                  " " +
                  F.num(Math.round(r.v), "g") +
                  (r.lo != null ? ", ottimo " + range(r) + " g" : "")
                }
              >
                {r.parts.map((q, j) => (
                  <i
                    key={q.key + j}
                    // still to eat: the previsto's hatch over its colour (VIS-22, Q-242 (a))
                    className={"k-mbar-part" + (q.planned ? " plan" : "")}
                    style={{
                      left: Math.round(q.g0 * s.k * 10) / 10,
                      width: Math.max(0, Math.round((q.g1 - q.g0) * s.k * 10) / 10 - 1),
                      backgroundColor: partFill(q),
                    }}
                  />
                ))}
                <span className="k-mbar-in">
                  <Glyph of={{ nutrient: r.key }} size="xs" />
                  <b>{F.n(Math.round(r.v), 0)}</b>
                </span>
                <span className="k-mbar-strip" aria-hidden="true">
                  {strip.map((z, j) => (
                    <i
                      key={j}
                      className={z.on ? "on" : undefined}
                      style={{
                        width: z.w * 100 + "%",
                        background: `var(--heat-${z.level})`,
                      }}
                    />
                  ))}
                </span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
