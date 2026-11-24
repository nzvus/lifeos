/**
 * Andamento (proposals of 24 Nov, his «surprise me», proposal §258; Q-38; VIS-102, VIS-111): a
 * thing followed in time, as ONE tile whose own surface is the instrument — no chart put inside a
 * card, the tile itself fills, flows or rises. Each form answers one question (MOD-58):
 * - `trend` (peso): the smoothed line as the tile's lit ground, the goal a band across it, the
 *   future a fan to the goal's date on the right; today a dot.
 * - `tank` (creatina): the tile is the tank, filled to the stores, its surface a slow wave; the
 *   stores of the last days a faint line inside the liquid; «piene» a dashed line at the top.
 * - `gauge` (acqua): seven glasses in the tile's floor, each filled to its day's need; the need a
 *   line across them; today lit.
 * - `nights` (sonno): each night a thread from bed to wake on one evening→morning axis; their
 *   usual bed and wake a soft band — how ragged the threads are is the regularity.
 * The words are the caller's: its number, and the one line its rule picked as notable (§5 of
 * `andamento.md`). Drawn by tokens; the motion stops under reduced motion (VIS-90).
 */
import type { CSSProperties } from "react";

type Common = {
  /** Its family's class sets the hue (`fam-body`, `fam-drink`…). */
  fam: string;
  name: string;
  value: string;
  unit?: string;
  /** The one notable line (its rule's pick), and how it reads. */
  say: string;
  tone?: "good" | "warn" | "bad";
};
export type AndamentoData = Common &
  (
    | {
        kind: "trend";
        /** The smoothed values, oldest first; the scale's lo and hi. */
        smooth: number[];
        lo: number;
        hi: number;
        goal?: number;
        goalLabel?: string;
        /** The fan: how many future steps to the goal's date, and its spread at the end. */
        fan?: { steps: number; to: number; spread: number };
      }
    | {
        kind: "tank";
        /** 0–1, now; and the last days' levels, oldest first. */
        level: number;
        history: number[];
        fullLabel: string;
      }
    | {
        kind: "gauge";
        /** The week's days, oldest first: label and the share of its need (1 = met). */
        days: { d: string; share: number }[];
      }
    | {
        kind: "nights";
        /** Each night in hours after 18:00 (bed, wake), oldest first. */
        nights: { bed: number; wake: number }[];
        usual: { bed: number; wake: number; spread: number };
        axis: string[];
      }
  );

const pct = (n: number) => Math.round(n * 1000) / 10 + "%";

export function Andamento({ d, wide = false }: { d: AndamentoData; wide?: boolean }) {
  return (
    <div
      className={"k-at " + d.fam + " " + d.kind + (wide ? " wide" : "")}
      role="img"
      aria-label={d.name + ": " + d.value + (d.unit ? " " + d.unit : "") + ", " + d.say}
    >
      <Ground d={d} />
      <span className="k-at-words">
        <span className="nm">{d.name}</span>
        <span className="v">
          <b>{d.value}</b>
          {d.unit && <span className="u">{d.unit}</span>}
        </span>
        <span className={"say" + (d.tone ? " " + d.tone : "")}>{d.say}</span>
      </span>
    </div>
  );
}

function Ground({ d }: { d: AndamentoData }) {
  if (d.kind === "trend") {
    const n = d.smooth.length;
    const fut = d.fan?.steps ?? 0;
    const all = n - 1 + fut;
    const x = (i: number) => (i / all) * 100;
    const y = (v: number) => 100 - ((v - d.lo) / (d.hi - d.lo)) * 100;
    const pts = d.smooth.map((v, i) => `${x(i)},${y(v)}`);
    const last = d.smooth[n - 1]!;
    const lx = x(n - 1);
    const ly = y(last);
    return (
      <span className="k-at-ground" aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id={"at-" + d.name} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--fam)" stopOpacity="0.38" />
              <stop offset="1" stopColor="var(--fam)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {d.goal !== undefined && (
            <rect className="goal" x="0" width="100" y={y(d.goal) - 3} height="6" />
          )}
          <polygon
            points={`0,100 ${pts.join(" ")} ${lx},100`}
            fill={`url(#at-${d.name})`}
          />
          <polyline className="line" points={pts.join(" ")} />
          {d.fan && (
            <>
              <polygon
                className="fan"
                points={`${lx},${ly} 100,${y(d.fan.to - d.fan.spread)} 100,${y(d.fan.to + d.fan.spread)}`}
              />
              <line className="ahead" x1={lx} y1={ly} x2="100" y2={y(d.fan.to)} />
            </>
          )}
        </svg>
        <span className="now" style={{ left: pct(lx / 100), top: pct(ly / 100) }} />
        {d.goal !== undefined && d.goalLabel && (
          <span className="goallb" style={{ top: pct(y(d.goal) / 100) }}>
            {d.goalLabel}
          </span>
        )}
      </span>
    );
  }
  if (d.kind === "tank") {
    const h = d.history;
    const line = h
      .map((v, i) => `${(i / (h.length - 1)) * 100},${100 - v * 100}`)
      .join(" ");
    return (
      <span className="k-at-ground" aria-hidden="true">
        <span className="liquid" style={{ height: pct(d.level) } as CSSProperties}>
          <svg className="wave" viewBox="0 0 200 10" preserveAspectRatio="none">
            <path d="M0 5 Q 12.5 0 25 5 T 50 5 T 75 5 T 100 5 T 125 5 T 150 5 T 175 5 T 200 5 V10 H0 Z" />
          </svg>
        </span>
        <svg className="memory" viewBox="0 0 100 100" preserveAspectRatio="none">
          <polyline points={line} />
        </svg>
        <span className="full">{d.fullLabel}</span>
      </span>
    );
  }
  if (d.kind === "gauge") {
    return (
      <span className="k-at-ground" aria-hidden="true">
        <span className="glasses">
          {d.days.map((g, i) => (
            <span key={i} className={"glass" + (i === d.days.length - 1 ? " today" : "")}>
              <span className="in" style={{ height: pct(Math.min(g.share, 1)) }} />
              {g.share > 1 && <span className="over" />}
              <span className="lb">{g.d}</span>
            </span>
          ))}
        </span>
      </span>
    );
  }
  // nights: 18:00 → 12:00 next day = 18 h on the axis
  const X = (h: number) => pct(h / 18);
  return (
    <span className="k-at-ground" aria-hidden="true">
      <span
        className="usual bed"
        style={{ left: X(d.usual.bed - d.usual.spread), width: X(2 * d.usual.spread) }}
      />
      <span
        className="usual wake"
        style={{ left: X(d.usual.wake - d.usual.spread), width: X(2 * d.usual.spread) }}
      />
      <span className="threads">
        {d.nights.map((n, i) => (
          <span
            key={i}
            className={"t" + (i === d.nights.length - 1 ? " last" : "")}
            style={{ left: X(n.bed), width: X(n.wake - n.bed) }}
          />
        ))}
      </span>
      <span className="axis">
        {d.axis.map((a) => (
          <span key={a}>{a}</span>
        ))}
      </span>
    </span>
  );
}
