"use client";
/**
 * Tile (proposal §361–§367; VIS-101…103, VIS-111, R-311): the one tile. Its instrument is its
 * **ground** — the whole tile, see-through — and the words lie **over** it, each where it reads
 * best (his §367: «sovrapporle… usare la trasparenza… più densità informativa»), as his pieces
 * already do (the misure cells' bar as their background, the voto over its skyline, §185):
 * - the **head** top-left — icon (the name is an icon, the word only for a screen reader), the
 *   marks that ride on the number (× porzioni, ≈ stima, the scale's dots), the number with its
 *   unit a size smaller, the verdict's chevrons; flags and a note in the top-right corner;
 * - a second **index** bottom-right (a share of the target, the gap to last time, a mean);
 * - up to **two instruments** (his «condenserei anche più tipi», §365): the first fills the
 *   tile, the second runs along its foot; each carries others on its own axis (zones, a ghost,
 *   a goal, the usual band);
 * - three levels: 0 the head over a small ground, inline; 1 a cell of the box's grid, 40 px
 *   (58 with two); 2 the band, its scale written over its foot.
 * Roles: a number he typed is edited on a hold (R-311); a composite's members are named things —
 * a tap lights one everywhere (`PartLight`), a hold edits its amount.
 * The kit knows no type (PAT-81): icons, words, numbers shown and saves are the caller's.
 */
import { useState, type CSSProperties, type ReactNode } from "react";
import { FitLine } from "./FitLine";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import { useHold } from "./hold";
import { MisuraNumber } from "./MisuraNumber";
import { NumUnit } from "./NumUnit";
import type { HeatLevel } from "./nutrient-rows";
import { usePartLight } from "./part-light";
import { Verdict } from "./Verdict";
import { F } from "./format";

export type TileLevel = 0 | 1 | 2;
export type TileTone = "good" | "warn" | "bad";
/** A mark written on an instrument at level 2, in the data's own units. */
export type TileTick = { v: number; label: string };
/** A member of a composite: its own icon, amount and, when he typed it, its edit. */
export type TileMember = {
  key: string;
  label: string;
  v: number;
  shown: string;
  icon?: GlyphOf;
  /** Its identity's hue (a macro); none: the tile's, darker the later it comes. */
  color?: string;
  edit?: { value: number; save: (v: number) => Promise<string | null> };
};
/** A stretch of the scale judged (a fascia, VIS-52): up to `to`, in its tone. */
export type TileZone = { to: number; tone: TileTone };

export type TileData =
  | {
      kind: "bar";
      v: number;
      max: number;
      target?: number;
      tone?: TileTone;
      zones?: TileZone[];
    }
  | {
      kind: "fan";
      done: number;
      plan: number;
      spread: number;
      max: number;
      target?: number;
      /**
       * What it is set against on the same row, another pattern (his §367 «diversi pattern su
       * un'unica riga»): an outline solid so far, dashed to its end, its fan there.
       */
      vs?: { sofar: number; end: number; spread: number };
    }
  | {
      kind: "line";
      ys: number[];
      goal?: number;
      /** The forecast after the last point: its end and its spread, widening (VIS-102 fan). */
      ahead?: { to: number; spread: number; steps: number };
    }
  | { kind: "cells"; cells: { d: string; share: number }[] }
  | {
      kind: "rail";
      /** Minutes from the axis' start; the first is this one, the rest a lane each at level 2. */
      spans: { from: number; to: number }[];
      axis: number;
      /** The usual start behind it (a band: the mean ± its spread). */
      usual?: { from: number; sd: number };
    }
  | { kind: "tank"; level: number; history?: number[] }
  | { kind: "parts"; members: TileMember[] }
  | { kind: "rows"; members: TileMember[] }
  | { kind: "band"; points: number[]; mean: number; sd: number; axis: [number, number] }
  | {
      kind: "skyline";
      /** Each criterion: its weight (the width), its score 0…1 (the height); at level 2 its
       * short name and the points it lost written over its column. */
      parts: { w: number; s: number; label?: string; lost?: string }[];
    }
  | {
      /**
       * A session's serie on its own clock (VIS-103; his §367 «ripetizioni, tonnellaggio,
       * pause»): each serie a column at its start, as wide as it lasted, as tall as its tonnage
       * (reps × load); the rest before it is the gap; a warm-up hatched, a serie to failure
       * (RIR 0) capped, one with no load drawn by its reps, outlined; one hue per exercise.
       */
      kind: "sets";
      axis: number;
      sets: {
        at: number;
        dur: number;
        reps: number;
        load?: number;
        warm?: boolean;
        rir?: number | null;
        group: string;
      }[];
      groups: { key: string; label: string; color: string }[];
    }
  | {
      /**
       * Several aggregates, one bar each, every bar cut by the same members (his §367 «le parts
       * su molte barre»; VIS-50): a pasto's kcal and macros by ingredient.
       */
      kind: "bars";
      bars: {
        key: string;
        label: string;
        shown: string;
        icon?: GlyphOf;
        color: string;
        max: number;
        target?: number;
        /** Each member's amount in this bar, in the members' order. */
        split: number[];
      }[];
      members: TileMember[];
    };

export type TileKind = TileData["kind"];

/** What rides on the tile (VIS-101: a fact takes a free channel before a tile of its own). */
export type TileMarks = {
  /** The whole's multiplier, quieter before the number (porzioni). */
  times?: string;
  /** A stima: «≈» before the number and the ground fainter. */
  estimate?: boolean;
  /** A point on a scale, as dots beside the number (qualità, RIR, NOVA). */
  scale?: { at: number; of: number; save?: (at: number) => Promise<string | null> };
  /** On or off facts, a corner glyph each (a digiuno, da controllare). */
  flags?: { key: string; icon: GlyphOf; label: string }[];
  /** His words: a corner ✎, the words themselves at level 2. */
  note?: string;
  /** Last time, or what it is set against: an outline on a bar, a level on a line. */
  ghost?: number;
  /** A second index, bottom-right, in its tone («17 %», «+250», «media 1,4 l»). */
  index?: { shown: string; tone?: TileTone };
};

const clamp = (x: number) => Math.max(0, Math.min(100, x));
const pct = (v: number, max: number) =>
  clamp(max > 0 ? (v / max) * 100 : 0).toFixed(1) + "%";
/** A mark the face's height at a value, kept inside the face at its ends. */
const edge = (v: number, max: number) => "min(" + pct(v, max) + ", calc(100% - 1px))";
const TONE: Record<TileTone, string> = {
  good: "var(--herb)",
  warn: "var(--warn)",
  bad: "var(--tomato)",
};
/** The kinds whose band takes the whole row at level 2 (his R3: the rest are narrower). */
const WIDE: TileKind[] = [
  "fan",
  "line",
  "cells",
  "rail",
  "parts",
  "rows",
  "band",
  "skyline",
  "sets",
  "bars",
];

/** A polyline over 0…100 × 0…100, y up, from values on [lo, hi], over `n` steps. */
function pathOf(ys: number[], lo: number, hi: number, n = ys.length) {
  const span = hi - lo || 1;
  return ys
    .map((y, i) => {
      const x = n > 1 ? (i / (n - 1)) * 100 : 50;
      return (
        (i ? "L" : "M") + x.toFixed(1) + " " + (100 - ((y - lo) / span) * 100).toFixed(1)
      );
    })
    .join(" ");
}

function Ticks({ ticks, lo, hi }: { ticks: TileTick[]; lo: number; hi: number }) {
  if (ticks.length === 0) return null;
  return (
    <span className="k-taxis" aria-hidden="true">
      {ticks.map((t) => (
        <span key={t.label} style={{ left: pct(t.v - lo, hi - lo) }}>
          {t.label}
        </span>
      ))}
    </span>
  );
}

/**
 * A composite's members at level 2, one per line, each line its own bar as ground with its name
 * and amount over it: a tap lights it everywhere, a hold edits its amount. Rows are scaled on the
 * first, parts on the whole they share.
 */
function Members({ members, ordered }: { members: TileMember[]; ordered: boolean }) {
  const light = usePartLight();
  const top = Math.max(...members.map((m) => m.v)) || 1;
  const sum = members.reduce((a, m) => a + m.v, 0) || 1;
  const lit = light?.lit ?? null;
  return (
    <span className="k-tmembers" role="list">
      {members.map((m, i) => (
        <span
          key={m.key}
          role="listitem"
          className={"k-tmember" + (lit && lit !== m.key ? " dim" : "")}
          style={
            {
              ...(m.color ? { "--c": m.color } : {}),
              "--w": pct(m.v, ordered ? top : sum),
              "--o": m.color ? 0.5 : Math.max(0.22, 0.5 - i * 0.04),
            } as CSSProperties
          }
        >
          <button
            type="button"
            className="k-tmhead"
            aria-label={m.label + ": " + m.shown}
            aria-pressed={lit === m.key}
            onClick={() => light?.set(lit === m.key ? null : m.key)}
          >
            {m.icon && <Glyph of={m.icon} size="xs" />}
            <span className="nm">{m.label}</span>
          </button>
          {!ordered && <span className="k-tshare">{F.n((m.v / sum) * 100, 0)} %</span>}
          {m.edit ? (
            <MisuraNumber
              value={m.edit.value}
              shown={<NumUnit v={m.shown} className="v" />}
              label={m.label}
              save={m.edit.save}
            />
          ) : (
            <NumUnit v={m.shown} className="v" />
          )}
        </span>
      ))}
    </span>
  );
}

/** One instrument drawn as a ground: the whole tile (`fill`) or its foot (`foot`). */
function Ground({
  d,
  big,
  at,
  ghost,
}: {
  d: TileData;
  big: boolean;
  at: "fill" | "foot";
  ghost?: number;
}) {
  const light = usePartLight();
  const cls = (k: string) => "k-tg " + at + " " + k + (big ? " big" : "");
  switch (d.kind) {
    case "bar":
    case "fan": {
      // one scale: the zones tinted behind, done solid, the plan hatched, its fan, a ghost
      // outlined, the target a line the tile's height; the fill's edge a bright rule
      const v = d.kind === "fan" ? d.done : d.v;
      const tone =
        d.kind === "bar" && d.tone ? ({ "--t": TONE[d.tone] } as CSSProperties) : {};
      let from = 0;
      return (
        <span className={cls("bar")} style={tone} aria-hidden="true">
          {d.kind === "bar" &&
            d.zones?.map((z) => {
              const el = (
                <span
                  key={z.to}
                  className={"zone " + z.tone}
                  style={{ left: pct(from, d.max), width: pct(z.to - from, d.max) }}
                />
              );
              from = z.to;
              return el;
            })}
          <span className="fill" style={{ width: pct(v, d.max) }} />
          {d.kind === "fan" && (
            <>
              <span
                className="plan"
                style={{ left: pct(d.done, d.max), width: pct(d.plan, d.max) }}
              />
              {d.spread > 0 && (
                <span
                  className="fan"
                  style={{
                    left: pct(d.done + d.plan - d.spread, d.max),
                    width: pct(2 * d.spread, d.max),
                  }}
                />
              )}
            </>
          )}
          {d.kind === "fan" && d.vs && (
            <>
              <span className="vs" style={{ width: pct(d.vs.sofar, d.max) }} />
              <span
                className="vs ahead"
                style={{
                  left: pct(d.vs.sofar, d.max),
                  width: pct(d.vs.end - d.vs.sofar, d.max),
                }}
              />
              <span
                className="fan vsfan"
                style={{
                  left: pct(d.vs.end - d.vs.spread, d.max),
                  width: pct(2 * d.vs.spread, d.max),
                }}
              />
            </>
          )}
          {ghost !== undefined && (
            <span className="ghost" style={{ width: pct(ghost, d.max) }} />
          )}
          {d.target !== undefined && (
            <span className="tgt" style={{ left: edge(d.target, d.max) }} />
          )}
        </span>
      );
    }
    case "sets": {
      const ton = (s: (typeof d.sets)[number]) => s.reps * (s.load ?? 0);
      const top = Math.max(...d.sets.map(ton)) || 1;
      const reps = Math.max(...d.sets.map((s) => s.reps)) || 1;
      const hue = Object.fromEntries(d.groups.map((g) => [g.key, g.color]));
      return (
        <span className={cls("sets")} aria-hidden="true">
          {d.sets.map((s, n) => (
            <span
              key={n}
              className={
                "set" +
                (s.warm ? " warm" : "") +
                (s.rir === 0 ? " fail" : "") +
                (s.load === undefined ? " body" : "")
              }
              style={
                {
                  left: pct(s.at, d.axis),
                  width: "max(2px, " + pct(s.dur, d.axis) + ")",
                  height: s.load === undefined ? pct(s.reps, reps * 2) : pct(ton(s), top),
                  "--c": hue[s.group],
                } as CSSProperties
              }
            />
          ))}
        </span>
      );
    }
    case "bars": {
      const lit = light?.lit ?? null;
      return (
        <span className={cls("bars")} aria-hidden="true">
          {d.bars.map((b) => (
            <span
              key={b.key}
              className="bar1"
              style={{ "--c": b.color } as CSSProperties}
            >
              {d.members.map((m, n) => {
                const left = b.split.slice(0, n).reduce((a, x) => a + x, 0);
                return (
                  <span
                    key={m.key}
                    className={
                      "seg" +
                      (lit && lit !== m.key ? " dim" : "") +
                      (lit === m.key ? " lit" : "")
                    }
                    style={
                      {
                        left: pct(left, b.max),
                        width: pct(b.split[n] ?? 0, b.max),
                        "--o": Math.max(0.3, 0.85 - n * 0.07),
                      } as CSSProperties
                    }
                  />
                );
              })}
              {b.target !== undefined && (
                <span className="tgt" style={{ left: edge(b.target, b.max) }} />
              )}
              {big && (
                <span className="k-tbarlabel">
                  {b.icon && <Glyph of={b.icon} size="xs" />}
                  <NumUnit v={b.shown} className="v" />
                </span>
              )}
            </span>
          ))}
        </span>
      );
    }
    case "line": {
      const ahead = d.ahead;
      const all = [
        ...d.ys,
        ...(d.goal !== undefined ? [d.goal] : []),
        ...(ghost !== undefined ? [ghost] : []),
        ...(ahead ? [ahead.to - ahead.spread, ahead.to + ahead.spread] : []),
      ];
      const lo = Math.min(...all);
      const hi = Math.max(...all);
      const n = d.ys.length + (ahead?.steps ?? 0);
      const y = (v: number) => (100 - ((v - lo) / (hi - lo || 1)) * 100).toFixed(1);
      const line = pathOf(d.ys, lo, hi, n);
      const xEnd = (((d.ys.length - 1) / (n - 1)) * 100).toFixed(1);
      return (
        <span className={cls("line")} aria-hidden="true">
          <svg viewBox="0 -12 100 124" preserveAspectRatio="none">
            <path className="area" d={`${line} L${xEnd} 112 L0 112 Z`} />
            {d.goal !== undefined && (
              <path
                className="goal"
                d={`M0 ${y(d.goal)} L100 ${y(d.goal)}`}
                vectorEffect="non-scaling-stroke"
              />
            )}
            {ghost !== undefined && (
              <path
                className="goal"
                d={`M0 ${y(ghost)} L100 ${y(ghost)}`}
                vectorEffect="non-scaling-stroke"
              />
            )}
            <path className="ln" d={line} vectorEffect="non-scaling-stroke" />
          </svg>
          {big && (
            <span className="k-tedge">
              <span>{F.n(hi, 1)}</span>
              <span>{F.n(lo, 1)}</span>
            </span>
          )}
        </span>
      );
    }
    case "cells":
      return (
        <span
          className={cls("cells") + (big && d.cells.length > 7 ? " month" : "")}
          aria-hidden="true"
        >
          {d.cells.map((c, i) => (
            <span
              key={i}
              className={"cell" + (c.share >= 1 ? " full" : "")}
              style={{ "--f": pct(c.share, 1) } as CSSProperties}
            >
              {big && c.d && <span className="dl">{c.d}</span>}
            </span>
          ))}
        </span>
      );
    case "rail": {
      const spans = big ? d.spans : d.spans.slice(0, 1);
      return (
        <span className={cls("rail")} aria-hidden="true">
          {d.usual && (
            <span
              className="usual"
              style={{
                left: pct(d.usual.from - d.usual.sd, d.axis),
                width: pct(2 * d.usual.sd, d.axis),
              }}
            />
          )}
          {spans.map((s, i) => (
            <span key={i} className={"lane" + (i === 0 ? " now" : "")}>
              <span
                className="span"
                style={{ left: pct(s.from, d.axis), width: pct(s.to - s.from, d.axis) }}
              />
            </span>
          ))}
        </span>
      );
    }
    case "tank":
      return (
        <span className={cls("tank")} aria-hidden="true">
          <span className="water" style={{ "--lvl": pct(d.level, 1) } as CSSProperties} />
          {d.history && (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              <path
                className="ln"
                d={pathOf(d.history, 0, 1)}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          )}
        </span>
      );
    case "parts":
    case "rows": {
      const sum = d.members.reduce((a, m) => a + m.v, 0) || 1;
      return (
        <span className={cls("parts")} aria-hidden="true">
          {d.members.map((m, i) => (
            <span
              key={m.key}
              className={light?.lit && light.lit !== m.key ? "dim" : ""}
              style={
                {
                  width: pct(m.v, sum),
                  ...(m.color ? { "--c": m.color } : {}),
                  "--o": m.color ? 0.55 : Math.max(0.12, 0.55 - i * 0.06),
                } as CSSProperties
              }
            />
          ))}
        </span>
      );
    }
    case "band": {
      const [a, b] = d.axis;
      const at2 = (v: number) => pct(v - a, b - a);
      return (
        <span className={cls("band")} aria-hidden="true">
          <span
            className="sd"
            style={{ left: at2(d.mean - d.sd), width: pct(2 * d.sd, b - a) }}
          />
          <span className="mean" style={{ left: at2(d.mean) }} />
          {d.points.map((p, i) => (
            <span key={i} className="pt" style={{ left: at2(p) }} />
          ))}
        </span>
      );
    }
    case "skyline":
      return (
        <span className={cls("sky") + " k-sky bg"} aria-hidden="true">
          {d.parts.map((q, i) => (
            <span
              key={i}
              className="col"
              style={
                {
                  flexGrow: q.w,
                  "--mix": Math.round(22 + q.s * 40) + "%",
                } as CSSProperties
              }
            >
              <span className="fill" style={{ height: Math.round(q.s * 100) + "%" }} />
              {big && q.label && q.lost && (
                <span className="crit">
                  <span>{q.label}</span>
                  {q.lost && <b>{q.lost}</b>}
                </span>
              )}
            </span>
          ))}
          <span className="line" />
        </span>
      );
  }
}

/** The scale's dots beside the number; held, each a button that saves it (R-311). */
function Dots({
  scale,
  editing,
  onPick,
}: {
  scale: NonNullable<TileMarks["scale"]>;
  editing: boolean;
  onPick: (n: number) => void;
}) {
  return (
    <span className={"k-tdots" + (editing ? " editing" : "")}>
      {Array.from({ length: scale.of }, (_, i) =>
        editing ? (
          <button
            key={i}
            type="button"
            className={"dot" + (i < scale.at ? " on" : "")}
            aria-label={String(i + 1)}
            onClick={() => onPick(i + 1)}
          />
        ) : (
          <span key={i} className={"dot" + (i < scale.at ? " on" : "")} />
        ),
      )}
    </span>
  );
}

/** The scale of the first instrument, for level 2's axis. */
function axisOf(d: TileData): [number, number] | null {
  switch (d.kind) {
    case "bar":
    case "fan":
      return [0, d.max];
    case "rail":
    case "sets":
      return [0, d.axis];
    case "band":
      return d.axis;
    case "line":
      return [0, d.ys.length - 1 + (d.ahead?.steps ?? 0)];
    default:
      return null;
  }
}

export function Tile({
  data,
  icon,
  label,
  shown,
  level = 1,
  color,
  verdict,
  ticks = [],
  marks = {},
  edit,
}: {
  /** One instrument, or two: the first fills the tile, the second runs along its foot. */
  data: TileData | readonly [TileData, TileData];
  /** Its name, drawn (VIS-30: «le icone le voglio»); none for a voto, whose number says it. */
  icon?: GlyphOf;
  /** Its name in words: for a screen reader, and «Perché?». */
  label: string;
  /** Its number as written, through `F` (VIS-11): «500 ml», «06:25», «61 %». */
  shown: string;
  level?: TileLevel;
  /** Its identity's hue (a family, a macro); none: the ink. */
  color?: string;
  /** Its judgement, as chevrons beside the number (his §146). */
  verdict?: HeatLevel | null;
  /** Level 2's written scale, over the foot of the first instrument. */
  ticks?: TileTick[];
  marks?: TileMarks;
  /** The number he typed, edited where it is on a hold (R-311). */
  edit?: { value: number; save: (v: number) => Promise<string | null> };
}) {
  const [editing, setEditing] = useState(false);
  const scale = marks.scale;
  const hold = useHold(scale?.save && level !== 0 ? () => setEditing(true) : undefined);
  const rows: readonly TileData[] = "kind" in data ? [data] : data;
  const first = rows[0]!;
  const second = rows[1];
  const big = level === 2;
  const style = (color ? { "--c": color } : {}) as CSSProperties;
  const aria = label + ": " + shown;
  const number =
    edit && level !== 0 ? (
      <MisuraNumber
        value={edit.value}
        shown={<NumUnit v={shown} className="k-tnum" />}
        label={label}
        save={edit.save}
      />
    ) : (
      <NumUnit v={shown} className="k-tnum" />
    );
  const head = (
    <FitLine className={"k-thd" + (icon ? "" : " bare")}>
      {icon && <Glyph of={icon} size="xs" />}
      {marks.times && <span className="k-ttimes">{marks.times}</span>}
      {marks.estimate && <span className="k-tapprox">≈</span>}
      {number}
      {scale && (
        <Dots
          scale={scale}
          editing={editing}
          onPick={async (n) => {
            const refused = scale.save ? await scale.save(n) : null;
            if (!refused) setEditing(false);
          }}
        />
      )}
      {verdict !== undefined && <Verdict level={verdict} />}
    </FitLine>
  );
  const flags = marks.flags ?? [];
  const corner =
    flags.length > 0 || (marks.note && !big) ? (
      <span className="k-tcorner">
        {flags.map((f) => (
          <span key={f.key} role="img" aria-label={f.label}>
            <Glyph of={f.icon} size="xs" />
          </span>
        ))}
        {marks.note && !big && (
          <span role="img" aria-label={marks.note}>
            <Glyph of={{ icon: "notes" }} size="xs" />
          </span>
        )}
      </span>
    ) : null;
  const index = marks.index ? (
    <span
      className="k-tindex"
      style={(marks.index.tone ? { color: TONE[marks.index.tone] } : {}) as CSSProperties}
    >
      {marks.index.shown}
    </span>
  ) : null;
  const ground = (
    <>
      <Ground
        d={first}
        big={big}
        at="fill"
        {...(marks.ghost !== undefined ? { ghost: marks.ghost } : {})}
      />
      {second && <Ground d={second} big={big} at="foot" />}
    </>
  );
  if (level === 0)
    return (
      <span
        className={"k-tile l0 " + first.kind + (marks.estimate ? " est" : "")}
        style={style}
        role="img"
        aria-label={aria}
      >
        {ground}
        {head}
        {corner}
      </span>
    );
  const members =
    big && (first.kind === "parts" || first.kind === "rows" || first.kind === "bars")
      ? first
      : null;
  const axis = axisOf(first);
  const wide = big && rows.some((r) => WIDE.includes(r.kind));
  return (
    <span
      className={
        "k-tile l" +
        level +
        " " +
        rows.map((r) => r.kind).join(" ") +
        (second ? " duo" : "") +
        (wide ? " wide" : "") +
        (marks.estimate ? " est" : "") +
        (scale?.save ? " k-hold" + (hold.holding ? " holding" : "") : "")
      }
      style={style}
      role="group"
      aria-label={aria}
      {...hold.handlers}
    >
      <span className="k-tface">
        {ground}
        <span className="k-ttop">
          {/* the head's own room, so FitLine measures it without the corner */}
          <span className="k-tleft">{head}</span>
          {corner}
        </span>
        {index}
        {big && axis && <Ticks ticks={ticks} lo={axis[0]} hi={axis[1]} />}
      </span>
      {members && (
        <Members members={members.members} ordered={members.kind !== "parts"} />
      )}
      {big && marks.note && <span className="k-tnote">{marks.note}</span>}
    </span>
  );
}

/** The box's grid (PAT-105): a level-1 tile one cell, a level-2 band two cells or the row. */
export function TileGrid({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="k-tgrid" role="group" aria-label={label}>
      {children}
    </div>
  );
}
