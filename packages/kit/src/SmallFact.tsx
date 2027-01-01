"use client";
/**
 * SmallFact — the day's small facts side by side, each one thin line (his 2 Dec, Q-241 (a): «molto
 * molto più sottili») (W-47 round 6, his 2 Dec): sleep the 24-hour
 * circle (Apple's sleep clock, his «preferivo il cerchio»), creatine only its fill (his «deve solo
 * dimostrare un riempimento»), each a number and its word. A tap grows one where it stands
 * (PAT-13, W-273 (4)): its ground runs down into the one part under its own line, no other moving,
 * and it says its name, the part its number: a time chart under the one head (Q-250 (a)), sleep its
 * `Progress` of nights, creatine, the goal and the cost their `Trend`. Shut with a chart, as A (his §8): the number and its arrow
 * coloured, the chart in its chip. One piece in the day's card and the timeline (rule 01).
 */
import { Flag } from "./Flag";
import { Trend, type TrendData } from "./Trend";
import { Fragment, useEffect, useState, type MouseEvent } from "react";
import { useGrown, type Grown } from "./grown";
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
  /** What it is: grown it says this alone, its part the number. */
  name?: string;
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
  /** No chart: a switch of its box (the € tile, Q-237 (a)): on, it lights what makes it, and is
   * grown where it has parts named (`own`); off, only what it lit goes. */
  press?: { on: boolean; set: (on: boolean) => void };
  /** Its number typed where it is (a stima's price; PAT-13): NaN while unknown. */
  edit?: FactEdit;
  /** Its parts' shares, a thin split line filling the rest of the tile (look B, his 2 Dec). */
  parts?: number[];
  /** Those parts named, in `parts`' order: on, the tile grows into them as tiles, the largest
   * first, each filled by its size against the largest (`OwnTiles`; PAT-13, Q-469 (S)). */
  own?: readonly { label: string; shown: string }[];
};

export type FactEdit = {
  value: number;
  label: string;
  save: (value: number) => Promise<string | null>;
  /** Not known yet and asked for: faint and empty, typed where it stands. */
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
        className={"k-sfact" + (of.asks ? " k-missing" : "")}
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

function Tile({
  f,
  grown,
  onTap,
}: {
  f: SmallFactData;
  grown: Grown;
  onTap: (tile: HTMLElement) => void;
}) {
  const tap = (e: MouseEvent<HTMLElement>) => {
    onTap(e.currentTarget);
    grown.toggle(f.key);
  };
  const fill = f.draw.kind === "fill";
  // its chip: its trend's, or its own when it grows into a progress (sleep, his Q-251 (a))
  const chart = f.trend ?? f.spark;
  const ic =
    f.glyph && (f.draw.kind !== "dial" || chart) ? (
      <Glyph of={f.glyph} size="xs" />
    ) : null;
  const on = grown.key === f.key && !!grown.inside;
  if (f.press && !f.at && !f.trend)
    return (
      <button
        type="button"
        className={"k-sfact" + (f.press.on ? " on" : "") + (on ? " k-grown" : "")}
        {...(f.own?.length
          ? {
              "aria-expanded": on,
              ...grown.tile(f.key),
              onClick: tap,
            }
          : { "aria-pressed": f.press.on, onClick: () => f.press!.set(!f.press!.on) })}
      >
        {ic}
        <b>{f.v}</b>
        {f.w && <span>{f.w}</span>}
        {/* grown, its parts say their own shares */}
        {!on && f.parts && f.parts.length > 1 && (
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
      className={
        "k-sfact" +
        (fill && f.at && !chart ? " fill " + f.at.fam : "") +
        (on ? " k-grown" : "")
      }
      aria-expanded={on}
      {...grown.tile(f.key)}
      onClick={tap}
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
      {/* over its own face, which keeps the tile's width: nothing beside it moves */}
      {on && (
        <span className="k-grownname">
          {ic}
          <span className="k-kinname">{f.name}</span>
        </span>
      )}
    </button>
  );
}
/** A target's flag over its line in the chip, both heights of 18: its drawing is 14 px under 3 of its
 * own. At the end, or at the start where it would cover the last point. */
function flagOver(line: number, last: number) {
  const px = (v: number) => 3 + (v / 18) * 14;
  const top = Math.max(0, px(line) - 11);
  const hides = px(last) > top - 2 && px(last) < top + 9;
  return { top, [hides ? "left" : "right"]: 3 };
}

/**
 * A time chart shut (his §8: «i piccoli grafici chiusi in tile come i voti minimizzati
 * nell'elenco», VIS-43's chip): its first line in its tone and what it is held against, drawn as
 * everywhere (PAT-115): a norm a band, the usual dots, a target a line with its flag.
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
  const by = l.sign?.band?.by;
  const flat = l.band && { x2: W, y1: y(l.band[0]), y2: y(l.band[0]) };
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
        {l.band && by === "norm" ? (
          <rect
            width={W}
            y={y(l.band[1])}
            height={+y(l.band[0]) - +y(l.band[1])}
            className="norm"
          />
        ) : (
          flat && (
            <line {...flat} className={by === "mean" || by === "usual" ? "dots" : "bd"} />
          )
        )}
        <path d={path} />
      </svg>
      {flat && (by === "goal" || by === "worked") && (
        <Flag own={by === "goal"} style={flagOver(+flat.y1, +y(vs.at(-1) ?? lo))} />
      )}
    </span>
  );
}

/** What a fact is made of, named (the € tile's parts, Q-469 (S)): the box's own fact tiles. */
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

/** What a fact grows into: its chart, and what its shut tile's sign says (PAT-115). A `Trend` says it
 * itself; under a `Progress` it is one more tile, till a tap there says that chart's own. */
function FactPart({
  f,
  grown,
  inside,
}: {
  f: SmallFactData;
  grown: Grown;
  inside: NonNullable<Grown["inside"]>;
}) {
  const [first, setFirst] = useState(true);
  const said = first && !f.trend ? inside.factSaid(f) : null;
  return (
    <>
      <div
        className="k-sfact-grown"
        onClick={(e) => {
          const on = e.target as Element;
          if (on.closest(".k-at-hit")) setFirst(false);
          if (!on.closest(ACTS_IN)) grown.shut();
        }}
      >
        {f.trend ? (
          <Trend d={f.trend} explained={!!f.trend.lines[0]?.band} />
        ) : (
          f.at && <Progress d={f.at} wide />
        )}
      </div>
      {said && <inside.InfoTile {...said} explain={{ open: true }} />}
    </>
  );
}

/** What acts inside a grown fact: a tap on it only acts (its chips and lines, a chart's level or its
 * sentence, PAT-115), and the sentence is read; elsewhere it shuts. */
export const ACTS_IN = "button, .k-sfact-grown .k-grownpart";

/** The last tile of the line `tile` stands on: its part goes after it, so the lines break where they
 * did and no tile moves sideways. */
export function lineEnd(tile: HTMLElement): number {
  const row = tile.parentElement?.querySelectorAll<HTMLElement>(":scope > .k-sfact");
  return [...(row ?? [])].findLastIndex((e) => e.offsetTop === tile.offsetTop);
}

export function SmallFacts({ facts }: { facts: SmallFactData[] }) {
  // the € tile is grown as long as its box lights it (`press`)
  const lit = facts.find((f) => f.press && f.own?.length);
  const grown = useGrown(
    null,
    null,
    lit && [
      lit.press!.on ? lit.key : null,
      (to) => lit.press!.set(typeof to === "string"),
    ],
  );
  const { inside, at } = grown;
  const [end, setEnd] = useState(-1);
  const open = facts.find((f) => f.key === grown.key && (f.at || f.trend || f.own));
  const key = open?.key;
  // at another width its line may break elsewhere: looked at without the part
  useEffect(() => {
    const tile = at.current;
    const row = tile?.parentElement;
    if (!key || !tile || !row) return;
    let wide = row.clientWidth;
    const size = new ResizeObserver(() => {
      if (row.clientWidth === wide) return;
      wide = row.clientWidth;
      const part = row.querySelector<HTMLElement>(":scope > .k-grownpart");
      if (part) part.style.display = "none";
      setEnd(lineEnd(tile));
      if (part) part.style.display = "";
    });
    size.observe(row);
    return () => size.disconnect();
  }, [key, at]);
  if (facts.length === 0) return null;
  const after = end < 0 ? facts.length - 1 : Math.min(end, facts.length - 1);
  return (
    <div className="k-sfacts">
      {facts.map((f, i) => (
        <Fragment key={f.key}>
          {f.edit ? (
            <Typed f={f} edit={f.edit} />
          ) : (
            <Tile f={f} grown={grown} onTap={(tile) => setEnd(lineEnd(tile))} />
          )}
          {i === after && open && inside && (
            <inside.GrownPart
              key={open.key}
              grown={grown}
              label={open.name ?? open.v}
              {...(open === lit ? { tint: "var(--price)" } : {})}
            >
              {open === lit ? (
                <OwnTiles f={open} />
              ) : (
                <FactPart f={open} grown={grown} inside={inside} />
              )}
            </inside.GrownPart>
          )}
        </Fragment>
      ))}
    </div>
  );
}
