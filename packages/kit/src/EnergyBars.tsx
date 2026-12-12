"use client";
/**
 * EnergyBars — the day's energy element (W-47 round 6, family 8 «Il righello delle zone»; PRD-23,
 * MOD-63, MOD-65): two bars in the band's macro look (VIS-50's `MacroBar` piece). «Mangiato» by
 * pasto in the moments' colours, by macro when a ring is picked, the goal's zones under it and the
 * balance after its number in its zone's colour; «consumato» by its pieces in their families'
 * colours with their icons (white, on parts ≥ 14 px), its ± under it, a dot where it is by now.
 * `BarPiece` is the one bar both draw with, and `RingBar` too.
 */
import type { CSSProperties, ReactNode } from "react";
import { Glyph } from "./Glyph";
import { F } from "./format";
import { useWidth } from "./width";
import {
  eatenParts,
  eatenStrip,
  energyGeo,
  spendStrip,
  spentParts,
  type BarPart,
  type EnergyData,
  type Stretch,
} from "./energy";

const P = (v: number) => Math.max(0, Math.min(100, v)) + "%";
/** An icon on a part only where it fits (round 4). */
const ICON_MIN_PX = 14;
const ten = (n: number) => Math.round(n / 10) * 10;
export const signed = (n: number) =>
  (n > 0 ? "+" : n < 0 ? "−" : "") + F.n(Math.abs(n), 0);

/** One bar in the macro bar's piece look: parts lit from the top, the rest grey, icon and number
 * at its end, the zones ruler its bottom 4 px. `width` is the bar's px, for the icons' room. */
export function BarPiece({
  parts,
  strip,
  end,
  tone,
  width,
  over,
  label,
}: {
  parts: BarPart[];
  strip: Stretch[];
  end: ReactNode;
  tone: string;
  width: number;
  over?: ReactNode;
  label?: string;
}) {
  return (
    <span
      className="k-mbar-piece k-ebar"
      style={{ "--band": tone } as CSSProperties}
      aria-label={label}
    >
      {parts.map((q) => (
        <i
          key={q.key}
          className={"k-mbar-part" + (q.planned ? " plan" : "") + (q.dim ? " dim" : "")}
          title={q.title}
          style={{
            left: P(q.from),
            width: `calc(${P(q.to - q.from)} - 1px)`,
            // the colour alone, so a planned part's hatch (a background image) shows over it
            backgroundColor: q.bg,
          }}
        >
          {q.glyph && ((q.to - q.from) / 100) * width >= ICON_MIN_PX && (
            <span className="k-ebar-ic">
              <Glyph of={q.glyph} size="xs" />
            </span>
          )}
        </i>
      ))}
      {over}
      <span className="k-mbar-in">{end}</span>
      <span className="k-mbar-strip" aria-hidden="true">
        {strip.map((z, j) => (
          <i
            key={j}
            className={z.on ? "on" : undefined}
            style={{ width: P(z.to - z.from), background: z.bg }}
          />
        ))}
      </span>
    </span>
  );
}

export function EnergyBars({
  d,
  macro = null,
  lit = null,
  eatenOnly = false,
}: {
  d: EnergyData;
  /** The eaten bar alone (the band at the top, Q-481 (a)). */
  eatenOnly?: boolean;
  /** A ring picked: «mangiato» by macro, that one lit. */
  macro?: string | null;
  /** A pasto lit (the band's, the one in view, his §150): the other pasti dimmed (A4). */
  lit?: string | null;
}) {
  const [ref, W] = useWidth(312);
  const g = energyGeo(d);
  const sp = d.spend;
  const on = macro === null && !!lit && d.pasti.some((p) => p.key === lit);
  return (
    <div ref={ref} className="k-ebars">
      <BarPiece
        parts={eatenParts(d, g, macro).map((q) =>
          // a voce in view that is not a pasto of the bar (a piatto still to log) dims nothing
          on && q.key !== lit ? { ...q, dim: true } : q,
        )}
        strip={eatenStrip(d, g)}
        tone={d.tone}
        width={W}
        label={
          "Mangiato " +
          F.n(g.eaten, 0) +
          " kcal" +
          (sp ? ", " + signed(g.gap) + " sul consumo" : "")
        }
        end={
          <>
            <Glyph of={{ fam: "food" }} size="xs" />
            <b>{F.n(g.eaten, 0)}</b>
            {sp && (
              <span className="k-ebar-gap" style={{ color: g.tone }}>
                {signed(g.gap)}
              </span>
            )}
          </>
        }
        over={g.t !== null && <span className="k-ebar-notch" style={{ left: P(g.t) }} />}
      />
      {sp && !eatenOnly && (
        <BarPiece
          parts={spentParts(d, g)}
          strip={spendStrip(d, g)}
          tone="var(--ink)"
          width={W}
          label={
            "Consumato " + F.n(ten(sp.end), 0) + " ± " + F.n(ten(sp.sd), 0) + " kcal"
          }
          end={
            <>
              <Glyph of={{ nutrient: "kcal" }} size="xs" />
              <b>{F.n(ten(sp.end), 0)}</b>
              <small className="k-ebar-sd">±{F.n(ten(sp.sd), 0)}</small>
            </>
          }
          over={
            sp.sofar !== null && (
              <span
                className="k-ebar-sofar"
                style={{ left: P((sp.sofar / g.top) * 100) }}
              />
            )
          }
        />
      )}
    </div>
  );
}
