"use client";
/**
 * SmallFact — the day's small facts side by side, each one thin line (his 2 Dec, Q-241 (a): «molto
 * molto più sottili») (W-47 round 6, his 2 Dec): sleep the 24-hour
 * circle (Apple's sleep clock, his «preferivo il cerchio»), creatine only its fill (his «deve solo
 * dimostrare un riempimento»), each a number and its word. A tap grows one in place: it takes the
 * full row and the other moves under it at full width, never a half-empty row (fault 1). Grown,
 * each is a time chart under the one head (Q-250 (a)): sleep its `Progress` of nights, creatine,
 * the goal and the cost their `Trend`. Shut with a chart, as A (his §8): the number and its arrow
 * coloured, the chart in its chip. One piece in the day's card and the timeline (rule 01).
 */
import { Trend, type TrendData } from "./Trend";
import { useState } from "react";
import { Progress, type ProgressData } from "./Progress";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import { priceBackground } from "./IngredientTable";
import { numberEditor, useValueEdit } from "./value-edit";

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
  /** Its icon at the line's head (sleep has its dial instead). */
  glyph?: GlyphOf;
  /** The number and its word, at rest. */
  v: string;
  w: string;
  /** Grown: its progress (sleep, with its words)… */
  at?: ProgressData;
  /** …or its days on the time charts' one base (creatine, weight, cost; Q-250 (a)). None of
   * the two, it does not grow. */
  trend?: TrendData;
  /** Shut only: its chip when it grows into a progress (sleep's nights, his Q-251 (a)). */
  spark?: TrendData;
  /** No chart: a switch of its box (the € tile, Q-237 (a)): on, it lights what makes it. */
  press?: { on: boolean; set: (on: boolean) => void };
  /** Its number typed where it is (a stima's price; PAT-13): NaN while unknown. */
  edit?: FactEdit;
  /** Its parts' shares, a thin split line filling the rest of the tile (look B, his 2 Dec). */
  parts?: number[];
  /** Those parts named, in `parts`' order: on, they open right under the tile as tiles, the
   * largest first, each filled by its size against the largest, one frame with the tile
   * (PAT-13 «an open piece», Q-469 (S)). */
  own?: readonly { label: string; shown: string }[];
};

export type FactEdit = {
  value: number;
  label: string;
  save: (value: number) => Promise<string | null>;
  /** Not known yet and asked for: dashed and empty, typed where it stands. */
  asks?: boolean;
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

/** The € tile whose number is typed in place (PAT-13): a tap edits, it has no parts to light. */
function Typed({ f, edit: of }: { f: SmallFactData; edit: FactEdit }) {
  const edit = useValueEdit(
    numberEditor({ value: of.value, aria: of.label, digits: 2, save: of.save }),
    { of: "b", tap: true },
  );
  return (
    <>
      <button
        ref={edit.host}
        type="button"
        className={
          "k-sfact" + (edit.holding ? " holding" : "") + (of.asks ? " k-missing" : "")
        }
        aria-label={of.label + ": " + f.v}
        {...edit.press()}
      >
        {f.glyph && <Glyph of={f.glyph} size="xs" />}
        <b>{f.v}</b>
        {f.w && <span>{f.w}</span>}
      </button>
      {edit.field}
    </>
  );
}

function Shut({ f, onTap }: { f: SmallFactData; onTap: () => void }) {
  const fill = f.draw.kind === "fill";
  // its chip: its trend's, or its own when it grows into a progress (sleep, his Q-251 (a))
  const chart = f.trend ?? f.spark;
  const ic =
    f.glyph && (f.draw.kind !== "dial" || chart) ? (
      <Glyph of={f.glyph} size="xs" />
    ) : null;
  if (f.press && !f.at && !f.trend)
    return (
      <button
        type="button"
        className={"k-sfact" + (f.press.on ? " on" : "")}
        aria-pressed={f.press.on}
        onClick={() => f.press!.set(!f.press!.on)}
      >
        {ic}
        <b>{f.v}</b>
        {f.w && <span>{f.w}</span>}
        {f.parts && f.parts.length > 1 && (
          <span className="k-sfact-split" aria-hidden="true">
            {f.parts.map((w, i) => (
              <i key={i} style={{ flexGrow: w }} />
            ))}
          </span>
        )}
      </button>
    );
  if (!f.at && !f.trend)
    return (
      <span className="k-sfact">
        {ic}
        <b>{f.v}</b>
        <span>{f.w}</span>
      </span>
    );
  const head = chart?.head;
  return (
    <button
      type="button"
      className={"k-sfact" + (fill && f.at && !chart ? " fill " + f.at.fam : "")}
      aria-expanded={false}
      onClick={onTap}
    >
      {f.draw.kind === "dial" ? (
        chart ? null : (
          <SleepDial s={f.draw} />
        )
      ) : f.draw.kind === "none" || chart ? null : (
        // with its chart the number and the line say the level: a fill would say it twice and
        // read as a highlight cut short (his 2 Dec); alone, its level a bar on the tile's floor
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
      <b className={head?.tone ?? undefined}>{f.v}</b>
      {head?.arrow && (
        <i className={"k-sfact-arrow " + (head.tone ?? "")} aria-hidden="true">
          {head.arrow === "up" ? "↗" : "↘"}
        </i>
      )}
      {f.w && <span>{f.w}</span>}
      {chart && <Spark d={chart} />}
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

/** A pressed fact's parts, named, right under it (Q-469 (S)): the box's own fact tiles. */
function OwnTiles({ f }: { f: SmallFactData }) {
  const sizes = f.parts ?? [];
  const top = Math.max(...sizes, 0) || 1;
  const tiles = (f.own ?? [])
    .map((o, i) => ({ ...o, size: sizes[i] ?? 0, key: i }))
    .sort((a, z) => z.size - a.size);
  return (
    <div className="k-hrow k-kinrow k-facts k-sfactown" role="group" aria-label={f.v}>
      {tiles.map((t) => (
        <span
          key={t.key}
          className="k-fact"
          style={{ backgroundImage: priceBackground((t.size / top) * 100) }}
        >
          <span className="k-factlabel">{t.label}</span>
          <span className="k-factv">{t.shown}</span>
        </span>
      ))}
    </div>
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
      <Progress d={f.at} wide />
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
  const owner = rest.find((f) => f.press?.on && f.own?.length);
  return (
    <div className={"k-sfacts" + (grown ? " open" : "") + (owner ? " owning" : "")}>
      {grown && <Grown f={grown} onTap={() => tog(grown.key)} />}
      {rest.map((f) =>
        f.edit ? (
          <Typed key={f.key} f={f} edit={f.edit} />
        ) : (
          <Shut key={f.key} f={f} onTap={() => tog(f.key)} />
        ),
      )}
      {owner && <OwnTiles f={owner} />}
    </div>
  );
}
