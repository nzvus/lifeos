"use client";
/**
 * EnergyBars — the day's energy element (W-47 round 6, family 8 «Il righello delle zone»; PRD-23,
 * MOD-63, MOD-65): two bars in the band's macro look (VIS-50's `MacroBar` piece). «Mangiato» by
 * meal in the moments' colours, by macro when a ring is picked, the goal's zones under it and the
 * balance after its number in its zone's colour; «consumato» by its pieces in their families'
 * colours with their icons (white, on parts ≥ 14 px), its ± under it and fading after its end. Now
 * is one line across each.
 * `BarPiece` is the one bar both draw with, and `RingBar` too.
 */
import type { CSSProperties, ReactNode } from "react";
import { Flag } from "./Flag";
import { Glyph } from "./Glyph";
import { F } from "./format";
import { useWidth } from "./width";
import {
  eatenNow,
  eatenParts,
  eatenStrip,
  energyGeo,
  gapText,
  spendStrip,
  spentParts,
  type BarPart,
  type EnergyData,
  type Stretch,
} from "./energy";
import { ten } from "./numbers";

const P = (v: number) => Math.max(0, Math.min(100, v)) + "%";
/** An icon on a part only where it fits (round 4). */
const ICON_MIN_PX = 14;
/** About what a character of the bar's numbers takes, px, and what stands beside them. */
const CHAR_PX = 5.6;
const BESIDE_PX = 26;

/** One bar in the macro bar's piece look: parts in their plain colour, the rest grey, icon and number
 * at its end, the zones ruler its bottom 4 px. `width` is the bar's px, for the icons' room. */
export function BarPiece({
  parts,
  strip,
  end,
  tone,
  width,
  over,
  label,
  bar,
}: {
  parts: BarPart[];
  strip: Stretch[];
  end: ReactNode;
  tone: string;
  width: number;
  over?: ReactNode;
  label?: string;
  /** Which bar it is, for a tap that says its signs (PAT-115). */
  bar?: "eaten" | "spent";
}) {
  return (
    <span
      className="k-mbar-piece k-ebar"
      style={{ "--band": tone } as CSSProperties}
      aria-label={label}
      data-bar={bar}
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
  /** A meal lit (the band's, the one in view, his §150): the other meals dimmed (A4). */
  lit?: string | null;
}) {
  const [ref, W] = useWidth(312);
  const g = energyGeo(d);
  const sp = d.spend;
  const gap = gapText(d, g);
  const now = macro === null ? eatenNow(d, g) : null;
  // the range, or its middle where the grey after it has no room for both numbers
  const range = d.said && "≈\u00a0" + F.range(d.said.low, d.said.high);
  const room = d.said ? W * (1 - d.said.high / g.top) : 0;
  const ate = !range
    ? F.n(g.eaten, 0)
    : d.said!.low < d.said!.high &&
        (range.length + (sp ? gap.length : 0)) * CHAR_PX + BESIDE_PX <= room
      ? range
      : F.approx(ten(g.eaten));
  const on = macro === null && !!lit && d.pasti.some((p) => p.key === lit);
  return (
    <div ref={ref} className="k-ebars">
      <BarPiece
        parts={eatenParts(d, g, macro).map((q) =>
          // an entry in view that is not a meal of the bar (a piatto still to log) dims nothing
          on && q.key !== lit ? { ...q, dim: true } : q,
        )}
        strip={eatenStrip(d, g)}
        bar="eaten"
        tone={d.tone}
        width={W}
        label={
          "Mangiato " +
          (d.said ? "circa " + F.range(d.said.low, d.said.high) : F.n(g.eaten, 0)) +
          " kcal" +
          (sp ? ", " + gapText(d, g) + " sul consumo" : "")
        }
        end={
          <>
            <Glyph of={{ fam: "food" }} size="xs" />
            <b>{ate}</b>
            {sp && (
              <span className="k-ebar-gap" style={{ color: g.tone }}>
                {gap}
              </span>
            )}
          </>
        }
        over={
          <>
            {d.said && (
              <span
                className="k-ebar-span"
                style={
                  {
                    "--from": P((d.said.low / g.top) * 100),
                    "--to": P((d.said.high / g.top) * 100),
                  } as CSSProperties
                }
              />
            )}
            {now !== null && <span className="k-ebar-sofar" style={{ left: P(now) }} />}
            {g.t !== null && (
              <span className="k-ebar-notch" style={{ left: P(g.t) }}>
                {/* to the left: the bar's numbers are at its right */}
                {d.whose && <Flag own={d.whose === "own"} left />}
              </span>
            )}
          </>
        }
      />
      {sp && !eatenOnly && (
        <BarPiece
          parts={spentParts(d, g)}
          strip={spendStrip(d, g)}
          bar="spent"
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
            <>
              {sp.sofar !== null && sp.end > sp.sofar && (
                <span
                  className="k-ebar-ahead"
                  style={{
                    left: P((sp.sofar / g.top) * 100),
                    width: P(((sp.end - sp.sofar) / g.top) * 100),
                  }}
                />
              )}
              {/* how sure its end is: a fade as long as its ± */}
              <span
                className="k-ebar-fade"
                style={{
                  left: P((sp.end / g.top) * 100),
                  width: P((sp.sd / g.top) * 100),
                }}
              />
              {sp.sofar !== null && (
                <span
                  className="k-ebar-sofar"
                  style={{ left: P((sp.sofar / g.top) * 100) }}
                />
              )}
            </>
          }
        />
      )}
    </div>
  );
}
