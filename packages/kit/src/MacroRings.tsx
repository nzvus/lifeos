"use client";
/**
 * MacroRings — the four macros as four square tiles, a ring in each (W-46, his 2 Dec: Q-208 E with
 * his changes, round 5b approved by his «yc» on Q-209 (a); VIS-50, VIS-52). In each: the ring its
 * parts (kinds, or foods / pasti, each lit as the voto's bars, 2,5 px apart), the range a thin green
 * arc outside, the macro's icon large and translucent behind, the number on it in its zone's
 * colour, the tile lit from the top in that colour (brighter, the number glowing, when reached);
 * under each a thin tile with its range. `lit`: one part picked, the rest dimmed.
 *
 * MacroBar — the band's form (his Q-208 (4)–(5)): the four macros joined in one bar, each slot as
 * wide as its kcal, its parts and its range on that one scale, each number under its slot. With
 * `open` it unrolls from four small rings into the bar, and back (VIS-90's 0,5 s; at once under
 * reduced motion). Geometry: `macro-rings.ts`.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ICONS } from "./icons.generated";
import { NumUnit } from "./NumUnit";
import { Glyph } from "./Glyph";
import { F } from "./format";
import { useWidth } from "./width";
import type { NutrientsData } from "./nutrient-rows";
import {
  arcPath,
  barSlots,
  ease,
  macroRings,
  morphPath,
  type Ring,
  type RingPart,
} from "./macro-rings";

const SW = 7;
const GAP_PX = 2.5;

/** A nutrient's icon centred at (x, y), `sz` px, from the kit's icon paths. */
function Ico({
  k,
  x,
  y,
  sz,
  c,
}: {
  k: string;
  x: number;
  y: number;
  sz: number;
  c: string;
}) {
  const name = (ICONS.nutrients as Record<string, [string, string]>)[k]?.[1];
  const d = name ? (ICONS.g as Record<string, string>)[name] : undefined;
  if (!d) return null;
  const r = (n: number) => Math.round(n * 100) / 100;
  return (
    <g transform={`translate(${r(x - sz / 2)} ${r(y - sz / 2)}) scale(${r(sz / 24)})`}>
      <path
        d={d}
        fill="none"
        stroke={c}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

const partClass = (q: RingPart) =>
  "k-ring-part" + (q.dim ? " dim" : "") + (q.planned ? " plan" : "");
// a floor only (a meal's protein): «≥ 53», never «53–…»
const range = (r: Ring) =>
  r.lo == null ? "" : r.hi != null ? `${F.n(r.lo, 0)}–${F.n(r.hi, 0)}` : `≥ ${F.n(r.lo, 0)}`;

/** Each part's light: deeper inside, brighter outside (the voto's bars, `Voto.tsx` Grads). */
function Lights({ r, id, c, R }: { r: Ring; id: string; c: number; R: number }) {
  return (
    <defs>
      {r.parts.map((q, j) => (
        <radialGradient
          key={j}
          id={`${id}${j}`}
          gradientUnits="userSpaceOnUse"
          cx={c}
          cy={c}
          r={R + SW / 2}
        >
          <stop offset={(R - SW / 2) / (R + SW / 2)} stopColor={q.c} stopOpacity=".7" />
          <stop offset="1" stopColor={`color-mix(in srgb,${q.c} 80%,white)`} />
        </radialGradient>
      ))}
    </defs>
  );
}

export function MacroRings({
  data,
  by = "kinds",
  lit = null,
  id = "mr",
}: {
  data: NutrientsData;
  /** The parts: the macro's kinds, or the foods (a box's ingredienti, the day's pasti). */
  by?: "kinds" | "foods";
  /** A part picked (a kind's or a food's key): it stays lit, the rest dimmed. */
  lit?: string | null;
  /** Unique on the page: the gradients' ids. */
  id?: string;
}) {
  const [ref, W] = useWidth(300);
  const rings = macroRings(data, by, lit);
  const gap = 4;
  const cell = Math.max(40, Math.floor((W - gap * (rings.length - 1)) / rings.length));
  const R = cell / 2 - 10;
  const c = cell / 2;
  const cut = GAP_PX / (2 * Math.PI * R);
  const ranged = rings.some((r) => r.lo != null);
  return (
    <div ref={ref} className="k-rings" role="list">
      {rings.map((r) => {
        const gid = id + r.key;
        return (
          <div
            key={r.key}
            className="k-ring"
            role="listitem"
            aria-label={
              WORD[r.key] +
              " " +
              F.num(Math.round(r.v), "g") +
              (r.lo != null ? ", ottimo " + range(r) + " g" : "")
            }
          >
            <div
              className={"k-ring-sq" + (r.reached ? " ok" : "")}
              style={{ height: cell, "--band": r.tone } as CSSProperties}
            >
              <svg width={cell} height={cell} className="k-ring-svg" aria-hidden="true">
                <Lights r={r} id={gid} c={c} R={R} />
                <Ico
                  k={r.key}
                  x={c}
                  y={c}
                  sz={R * 1.25}
                  c={`color-mix(in srgb, ${r.color} 30%, transparent)`}
                />
                <circle className="k-ring-track" cx={c} cy={c} r={R} strokeWidth={SW} />
                {r.lo != null && (
                  <path
                    className="k-ring-range"
                    d={arcPath(
                      c,
                      c,
                      R + SW / 2 + 3,
                      r.lo / r.scale,
                      (r.hi ?? r.scale) / r.scale,
                    )}
                  />
                )}
                {r.parts.map((q, j) => (
                  <path
                    key={q.key + j}
                    className={partClass(q)}
                    d={arcPath(
                      c,
                      c,
                      R,
                      q.g0 / r.scale + (j ? cut / 2 : 0),
                      Math.max(q.g0 / r.scale, q.g1 / r.scale - cut / 2),
                    )}
                    stroke={`url(#${gid}${j})`}
                    strokeWidth={SW}
                  />
                ))}
              </svg>
              <NumUnit v={F.num(Math.round(r.v), "g")} className="k-ring-v" />
            </div>
            {/* the range row only where some macro has one: never an empty tile (rule 04) */}
            {ranged && (
              <div className="k-ring-rg" aria-hidden="true">
                {r.lo != null && (
                  <>
                    <span>{range(r)}</span>
                    <small>{" "}g</small>
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const WORD = { protein: "Proteine", carbs: "Carboidrati", fat: "Grassi", fiber: "Fibre" };

const T_BOX = 500;
const BAR_H = 8;

/** Animates toward 1 when `open`, toward 0 when not; at once under reduced motion. */
function useMorph(open: boolean) {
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
  const [ref, W] = useWidth(240);
  const t = useMorph(open);
  const rings = macroRings(data, by, lit);
  const slots = barSlots(rings, W);
  const cw = W / rings.length;
  const Rr = Math.max(8, Math.min(14, cw / 2 - 6));
  // the bar's line through the middle of the first rows; rings sit on the same middle
  const ringH = Rr * 2 + SW + 2;
  const e = ease(t);
  const H = ringH + (BAR_H + 2 - ringH) * e;
  const y = H / 2;
  const sw = SW - 2 + (BAR_H - (SW - 2)) * e;
  return (
    <div ref={ref} className="k-mbar">
      <svg width={W} height={H} className="k-ring-svg" aria-hidden="true">
        {rings.map((r, i) => {
          const s = slots[i]!;
          const ring = { cx: cw * i + cw / 2, cy: y, R: Rr, scale: r.scale };
          const bar = { x: s.x, y, k: s.k };
          return (
            <g key={r.key}>
              <path
                className="k-ring-track"
                d={morphPath(
                  0,
                  r.scale * 0.9999,
                  ring,
                  { ...bar, k: s.w / (r.scale || 1) },
                  t,
                )}
                strokeWidth={sw}
              />
              {r.lo != null && (
                <path
                  className="k-ring-range"
                  d={morphPath(
                    r.lo,
                    r.hi ?? r.scale,
                    { ...ring, R: Rr + sw / 2 + 2 },
                    { ...bar, y: y + sw / 2 + 2 },
                    t,
                  )}
                />
              )}
              {r.parts.map((q, j) => (
                <path
                  key={q.key + j}
                  className={partClass(q)}
                  d={morphPath(q.g0, q.g1, ring, bar, t, j ? GAP_PX / 2 : 0)}
                  stroke={q.c}
                  strokeWidth={sw}
                />
              ))}
            </g>
          );
        })}
      </svg>
      {/* the numbers in four equal columns, each its icon: a slot can be too thin for its own */}
      <div className="k-mbar-nums">
        {rings.map((r) => (
          <span
            key={r.key}
            className="k-mbar-n"
            style={{ "--band": r.tone } as CSSProperties}
          >
            <Glyph of={{ nutrient: r.key }} size="xs" />
            <NumUnit v={F.num(Math.round(r.v), "g")} className="b4" />
          </span>
        ))}
      </div>
    </div>
  );
}
