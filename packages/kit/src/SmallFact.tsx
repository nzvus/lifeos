"use client";
/**
 * SmallFact — the day's small facts side by side, each one thin line (his 2 Dec, Q-241 (a): «molto
 * molto più sottili») (W-47 round 6, his 2 Dec): sonno the 24-hour
 * circle (Apple's sleep clock, his «preferivo il cerchio»), creatina only its fill (his «deve solo
 * dimostrare un riempimento»), each a number and its word. A tap grows one in place: it takes the
 * full row and the other moves under it at full width, never a half-empty row (fault 1). Grown,
 * each is a time chart under the one head (Q-250 (a)): sonno its `Andamento` of nights, creatina,
 * the goal and the cost their `Trend`. Shut with a chart, as A (his §8): the number and its arrow
 * coloured, the chart in its chip. One piece in the day's card and the timeline (rule 01).
 */
import { Trend, type TrendData } from "./Trend";
import { useState } from "react";
import { Andamento, type AndamentoData } from "./Andamento";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";

export type FactDraw =
  | {
      kind: "dial";
      /** Minutes from midnight: the night, and the usual bed and wake (25–75 %). */
      bed: number;
      wake: number;
      usualBed: [number, number] | null;
      usualWake: [number, number] | null;
      /** Enough sleep: the night in the good colour. */
      ok: boolean;
    }
  | { kind: "fill"; level: number }
  /** A number and its word only (the goal, the cost: Q-233 (a)). */
  | { kind: "none" };

export type SmallFactData = {
  key: string;
  draw: FactDraw;
  /** Its icon at the line's head (sonno has its dial instead). */
  glyph?: GlyphOf;
  /** The number and its word, at rest. */
  v: string;
  w: string;
  /** Grown: its andamento (sonno, with its words)… */
  at?: AndamentoData;
  /** …or its days on the time charts' one base (creatina, peso, costo; Q-250 (a)). None of
   * the two, it does not grow. */
  trend?: TrendData;
};

const C = 22;
const pt = (m: number, r: number) => {
  const a = (m / 1440) * 2 * Math.PI - Math.PI / 2;
  return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
};
const arc = (a: number, b: number, r: number) => {
  const [x0, y0] = pt(a, r);
  const [x1, y1] = pt(b, r);
  const big = (((b - a) % 1440) + 1440) % 1440 > 720 ? 1 : 0;
  return `M${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 ${big} 1 ${x1.toFixed(2)},${y1.toFixed(2)}`;
};

/** The night on a 24-hour dial: midnight at the top, the usual bed and wake a thin band outside. */
export function SleepDial({ s }: { s: Extract<FactDraw, { kind: "dial" }> }) {
  return (
    <svg className="k-sfact-dial" viewBox="0 0 44 44" aria-hidden="true">
      <circle cx={C} cy={C} r="15" className="trk" />
      {[0, 360, 720, 1080].map((m) => {
        const [x0, y0] = pt(m, 11);
        const [x1, y1] = pt(m, 13);
        return <line key={m} x1={x0} y1={y0} x2={x1} y2={y1} className="tick" />;
      })}
      {s.usualBed && (
        <path d={arc(s.usualBed[0], s.usualBed[1] + 1, 20)} className="usual" />
      )}
      {s.usualWake && (
        <path d={arc(s.usualWake[0], s.usualWake[1] + 1, 20)} className="usual" />
      )}
      <path d={arc(s.bed, s.wake, 15)} className={"night" + (s.ok ? " ok" : "")} />
    </svg>
  );
}

function Shut({ f, onTap }: { f: SmallFactData; onTap: () => void }) {
  const fill = f.draw.kind === "fill";
  // tonight on the nights' window, when its grown chart has one (his 2 Dec: the grown chart's
  // first bar, in its chip, the icon at the head as every fact)
  const night = nightOf(f);
  const ic =
    f.glyph && (f.draw.kind !== "dial" || night) ? (
      <Glyph of={f.glyph} size="xs" />
    ) : null;
  if (!f.at && !f.trend)
    return (
      <span className="k-sfact">
        {ic}
        <b>{f.v}</b>
        <span>{f.w}</span>
      </span>
    );
  return (
    <button
      type="button"
      className={"k-sfact" + (fill && f.at ? " fill " + f.at.fam : "")}
      aria-expanded={false}
      onClick={onTap}
    >
      {f.draw.kind === "dial" ? (
        night ? null : (
          <SleepDial s={f.draw} />
        )
      ) : f.draw.kind === "none" ? null : (
        <span
          className="k-sfact-liquid"
          style={{
            width: Math.round(Math.max(0, Math.min(1, f.draw.level)) * 100) + "%",
          }}
          aria-hidden="true"
        />
      )}
      {ic}
      {/* shut as A (his §8): the number in its quality's colour, its arrow, the word only
          when the chart does not say it, the chart in its chip at the right */}
      <b className={f.trend?.head?.tone ?? undefined}>{f.v}</b>
      {f.trend?.head?.arrow && (
        <i className={"k-sfact-arrow " + (f.trend.head.tone ?? "")} aria-hidden="true">
          {f.trend.head.arrow === "up" ? "↗" : "↘"}
        </i>
      )}
      {f.w && <span>{f.w}</span>}
      {f.trend && <Spark d={f.trend} />}
      {night && <NightChip t={night} />}
    </button>
  );
}

/**
 * A time chart shut (his §8: «i piccoli grafici chiusi in tile come i voti minimizzati
 * nell'elenco», VIS-43's chip): its first line in its tone and its band, nothing else.
 */
function Spark({ d }: { d: TrendData }) {
  const l = d.lines[0];
  if (!l) return null;
  const W = 100;
  const H = 18;
  const vs = l.values;
  const real = [...vs.filter((v): v is number => v !== null), ...(l.band ?? [])];
  const lo = Math.min(...real);
  const hi = Math.max(...real);
  const y = (v: number) => (H - ((v - lo) / (hi - lo || 1)) * H).toFixed(1);
  const x = (k: number) => ((k / Math.max(vs.length - 1, 1)) * W).toFixed(1);
  let path = "";
  let pen = false;
  vs.forEach((v, k) => {
    if (v === null) return void (pen = false);
    path += (pen ? "L" : "M") + x(k) + " " + y(v) + " ";
    pen = true;
  });
  return (
    <span className={"k-sfact-spark " + (d.head?.tone ?? "")} aria-hidden="true">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        {l.band && (
          <line x1="0" x2={W} y1={y(l.band[0])} y2={y(l.band[0])} className="bd" />
        )}
        <path d={path} />
      </svg>
    </span>
  );
}

type Threads = Extract<
  AndamentoData["levels"][number]["panels"][number],
  { p: "threads" }
>;
const nightOf = (f: SmallFactData): Threads | null => {
  for (const lv of f.at?.levels ?? [])
    for (const p of lv.panels) if (p.p === "threads" && p.nights.length) return p;
  return null;
};
/** Tonight shut: the grown chart's last thread on its window, the usual times faint. */
function NightChip({ t }: { t: Threads }) {
  const span = t.span ?? 18;
  const x = (h: number) => Math.max(0, Math.min(100, (h / span) * 100)).toFixed(1) + "%";
  const n = t.nights.at(-1)!;
  return (
    <span className="k-sfact-spark night" aria-hidden="true">
      <span className="nt">
        {t.usual.spread > 0 &&
          [t.usual.bed, t.usual.wake].map((u) => (
            <span
              key={u}
              className="us"
              style={{ left: x(u - t.usual.spread), width: x(2 * t.usual.spread) }}
            />
          ))}
        <span className="nb" style={{ left: x(n.bed), width: x(n.wake - n.bed) }} />
      </span>
    </span>
  );
}
function Grown({ f, onTap }: { f: SmallFactData; onTap: () => void }) {
  if (f.trend)
    // its chips and line tiles are its own taps; elsewhere a tap shuts it (round 6)
    return (
      <div
        className="k-sfact-grown"
        onClick={(e) => {
          if (!(e.target as Element).closest("button")) onTap();
        }}
      >
        <Trend d={f.trend} />
      </div>
    );
  if (!f.at) return null;
  // its words in its head (Q-250 (a)), no text tile of its own: a tap anywhere shuts it
  return (
    <div className="k-sfact-grown" onClick={onTap}>
      <Andamento d={f.at} wide />
    </div>
  );
}

export function SmallFacts({ facts }: { facts: SmallFactData[] }) {
  const [open, setOpen] = useState<string | null>(null);
  if (facts.length === 0) return null;
  const tog = (k: string) => setOpen((o) => (o === k ? null : k));
  const grown = facts.find((f) => f.key === open && (f.at || f.trend));
  // grown: it first at full width, the others under it at full width
  const rest = facts.filter((f) => f !== grown);
  return (
    <div className={"k-sfacts" + (grown ? " open" : "")}>
      {grown && <Grown f={grown} onTap={() => tog(grown.key)} />}
      {rest.map((f) => (
        <Shut key={f.key} f={f} onTap={() => tog(f.key)} />
      ))}
    </div>
  );
}
