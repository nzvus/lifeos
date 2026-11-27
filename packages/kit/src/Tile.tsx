"use client";
/**
 * Tile (proposal §358–§360; VIS-102, VIS-111, R-311): the one tile every fact is drawn in — one
 * kind per instrument (bar, fan, line, cells, rail, tank, ghost, parts, rows, band, skyline) and
 * per word (choice, scale, number, flag, note) — at three levels, one anatomy for all:
 * - level 0, the mark and the value inline, no ground (a Box head);
 * - level 1, a tile on the tile ground, one height for every kind: its name small, its value,
 *   its mark across the foot;
 * - level 2, the band (the box's width): name and value on top, the instrument under with its
 *   scale written (the caller's `ticks`: target, edges, axis).
 * A stored value is edited on a hold (his §311 «come per i titoli»): choice, number, scale, flag,
 * note; a computed one is never a door. The kit knows no type (PAT-81): every word, number shown
 * and save is the caller's; the kit only places them.
 */
import { useState, type CSSProperties, type ReactNode } from "react";
import { ChoiceHold, type Fact } from "./FactRow";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import { useHold } from "./hold";
import { MisuraNumber } from "./MisuraNumber";
import { NumUnit } from "./NumUnit";
import { F } from "./format";

export type TileLevel = 0 | 1 | 2;
export type TileTone = "good" | "warn" | "bad";
/** A mark written on the instrument at level 2, in the data's own units. */
export type TileTick = { v: number; label: string };
type Part = { key: string; label: string; v: number };

export type TileData =
  | { kind: "bar"; v: number; max: number; target?: number; tone?: TileTone }
  | {
      kind: "fan";
      /** Done (solid), planned (hatched), the forecast's spread around its end. */
      done: number;
      plan: number;
      spread: number;
      max: number;
      target?: number;
    }
  | { kind: "line"; ys: number[]; goal?: number }
  | {
      kind: "cells";
      cells: { d: string; share: number }[];
      more?: { d: string; share: number }[];
    }
  | {
      kind: "rail";
      /** Minutes from the axis' start; the first is the one shown, the rest lanes at level 2. */
      spans: { from: number; to: number }[];
      axis: number;
    }
  | { kind: "tank"; level: number; history?: number[] }
  | { kind: "ghost"; v: number; ghost: number; max: number }
  | { kind: "parts"; parts: Part[] }
  | { kind: "rows"; rows: Part[] }
  | { kind: "band"; points: number[]; mean: number; sd: number; axis: [number, number] }
  | { kind: "skyline"; score: number; parts: { w: number; s: number }[] }
  | {
      kind: "choice";
      icon?: GlyphOf;
      choose?: NonNullable<Fact["choose"]>;
    }
  | {
      kind: "scale";
      at: number;
      of: number;
      save?: (at: number) => Promise<string | null>;
    }
  | {
      kind: "number";
      v: number;
      prefix?: string;
      save?: (v: number) => Promise<string | null>;
    }
  | { kind: "flag"; on: boolean; save?: (on: boolean) => Promise<string | null> }
  | { kind: "note"; text: string; save?: (text: string) => Promise<string | null> };

export type TileKind = TileData["kind"];

const pct = (v: number, max: number) =>
  Math.max(0, Math.min(100, max > 0 ? (v / max) * 100 : 0)).toFixed(1) + "%";
const TONE: Record<TileTone, string> = {
  good: "var(--herb)",
  warn: "var(--warn)",
  bad: "var(--tomato)",
};

/** A polyline over 0…100 × 0…100, y up, from values on [lo, hi]. */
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

/** The instrument itself, at level 1 (the tile's foot) or 2 (the band, its scale written). */
function Mark({ d, level, ticks }: { d: TileData; level: TileLevel; ticks: TileTick[] }) {
  const big = level === 2;
  const tickAt = (max: number, lo = 0) =>
    big && ticks.length > 0 ? (
      <span className="k-tticks" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t.label} style={{ left: pct(t.v - lo, max - lo) }}>
            {t.label}
          </span>
        ))}
      </span>
    ) : null;
  switch (d.kind) {
    case "bar":
    case "ghost":
    case "fan": {
      // one track on one scale: the fill done, then the plan hatched and its fan, or the ghost
      const v = d.kind === "fan" ? d.done : d.v;
      const tone = d.kind === "bar" && d.tone ? { background: TONE[d.tone] } : {};
      const target = d.kind === "ghost" ? undefined : d.target;
      return (
        <span className="k-tbar">
          <span className="track">
            <span className="fill" style={{ width: pct(v, d.max), ...tone }} />
            {d.kind === "ghost" && (
              <span className="ghost" style={{ width: pct(d.ghost, d.max) }} />
            )}
            {d.kind === "fan" && (
              <>
                <span
                  className="plan"
                  style={{ left: pct(d.done, d.max), width: pct(d.plan, d.max) }}
                />
                <span
                  className="fan"
                  style={{
                    left: pct(d.done + d.plan - d.spread, d.max),
                    width: pct(2 * d.spread, d.max),
                  }}
                />
              </>
            )}
            {target !== undefined && (
              <span className="tgt" style={{ left: pct(target, d.max) }} />
            )}
          </span>
          {tickAt(d.max)}
        </span>
      );
    }
    case "line": {
      const all = d.goal !== undefined ? [...d.ys, d.goal] : d.ys;
      const lo = Math.min(...all);
      const hi = Math.max(...all);
      return (
        <span className={"k-tsvg" + (big ? " big" : "")}>
          <svg viewBox="-2 -6 104 112" preserveAspectRatio="none" aria-hidden="true">
            {d.goal !== undefined && (
              <path
                className="goal"
                d={pathOf([d.goal, d.goal], lo, hi)}
                vectorEffect="non-scaling-stroke"
              />
            )}
            <path
              className="ln"
              d={pathOf(d.ys, lo, hi)}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {big && (
            <span className="k-tedge" aria-hidden="true">
              <span>{F.n(hi, 1)}</span>
              <span>{F.n(lo, 1)}</span>
            </span>
          )}
        </span>
      );
    }
    case "cells": {
      const cells = big && d.more ? d.more : d.cells;
      return (
        <span className={"k-tcells" + (big && d.more ? " month" : "")}>
          {cells.map((c, i) => (
            <span
              key={i}
              className={"cell" + (c.share >= 1 ? " full" : "")}
              style={{ "--f": pct(c.share, 1) } as CSSProperties}
            >
              {big && !d.more && <span className="dl">{c.d}</span>}
            </span>
          ))}
        </span>
      );
    }
    case "rail": {
      const spans = big ? d.spans : d.spans.slice(0, 1);
      return (
        <span className={"k-trl" + (big ? " lanes" : "")}>
          {spans.map((s, i) => (
            <span key={i} className={"lane" + (i === 0 ? " now" : "")}>
              <span
                className="span"
                style={{ left: pct(s.from, d.axis), width: pct(s.to - s.from, d.axis) }}
              />
            </span>
          ))}
          {tickAt(d.axis)}
        </span>
      );
    }
    case "tank":
      return (
        <span className={"k-ttank" + (big ? " big" : "")}>
          <span className="water" style={{ "--lvl": pct(d.level, 1) } as CSSProperties} />
          {big && d.history && (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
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
      const list = d.kind === "parts" ? d.parts : d.rows;
      const sum = list.reduce((a, p) => a + p.v, 0) || 1;
      const top = Math.max(...list.map((p) => p.v)) || 1;
      if (big)
        return (
          <span className="k-trows">
            {(big ? list : list.slice(0, 3)).map((p) => (
              <span key={p.key} className="row">
                <span className="nm">{p.label}</span>
                <span className="bar">
                  <span style={{ width: pct(p.v, d.kind === "rows" ? top : sum) }} />
                </span>
                <span className="v">{F.n(p.v, p.v < 10 ? 1 : 0)}</span>
              </span>
            ))}
          </span>
        );
      return (
        <span className="k-tparts">
          {list.map((p, i) => (
            <span
              key={p.key}
              style={
                {
                  width: pct(p.v, sum),
                  "--o": Math.max(0.25, 1 - i * 0.12),
                } as CSSProperties
              }
            />
          ))}
        </span>
      );
    }
    case "band": {
      const [a, b] = d.axis;
      const at = (v: number) => pct(v - a, b - a);
      return (
        <span className="k-tband">
          <span className="track">
            <span
              className="sd"
              style={{ left: at(d.mean - d.sd), width: pct(2 * d.sd, b - a) }}
            />
            <span className="mean" style={{ left: at(d.mean) }} />
            {d.points.map((p, i) => (
              <span key={i} className="pt" style={{ left: at(p) }} />
            ))}
          </span>
          {tickAt(b, a)}
        </span>
      );
    }
    case "skyline":
      return (
        <span className={"k-sky k-tsky" + (big ? " big" : "")} aria-hidden="true">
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
            </span>
          ))}
          <span className="line" />
        </span>
      );
    default:
      return null;
  }
}

/** The points of a scale; held, each a button that saves it (R-311). */
function Points({
  d,
  editing,
  onPick,
}: {
  d: Extract<TileData, { kind: "scale" }>;
  editing: boolean;
  onPick: (n: number) => void;
}) {
  return (
    <span className="k-tpts">
      {Array.from({ length: d.of }, (_, i) =>
        editing ? (
          <button
            key={i}
            type="button"
            className={"pt" + (i < d.at ? " on" : "")}
            aria-label={String(i + 1)}
            onClick={() => onPick(i + 1)}
          />
        ) : (
          <span key={i} className={"pt" + (i < d.at ? " on" : "")} />
        ),
      )}
    </span>
  );
}

export function Tile({
  data,
  label,
  shown,
  level = 1,
  color,
  ticks = [],
  open = false,
}: {
  data: TileData;
  /** Its name («acqua», «porzioni»): small at level 1, its aria always. */
  label: string;
  /** Its value as written, through `F` (VIS-11): «500 ml», «× 2», «pranzo». */
  shown: string;
  level?: TileLevel;
  /** Its identity's hue (a family, a macro); none: the ink. */
  color?: string;
  ticks?: TileTick[];
  /** Already held open for editing (the gallery's state). */
  open?: boolean;
}) {
  const [editing, setEditing] = useState(open);
  const [busy, setBusy] = useState(false);
  const save = async (p: Promise<string | null>) => {
    setBusy(true);
    const refused = await p;
    setBusy(false);
    if (!refused) setEditing(false);
  };
  const editable =
    ("save" in data && !!data.save) || (data.kind === "choice" && !!data.choose);
  const hold = useHold(
    editable && data.kind !== "choice" && data.kind !== "number"
      ? () => setEditing(true)
      : undefined,
  );
  const style = (color ? { "--c": color } : {}) as CSSProperties;
  let value: ReactNode = <NumUnit v={shown} className="k-tilev" />;
  if (data.kind === "choice")
    value = (
      <span className="k-line g1 k-tword">
        {data.icon && <Glyph of={data.icon} size="s" />}
        {data.choose && level !== 0 ? (
          <ChoiceHold label={label} shown={shown} choose={data.choose} face="k-tilev" />
        ) : (
          <span className="k-tilev">{shown}</span>
        )}
      </span>
    );
  else if (data.kind === "number" && data.save && level !== 0)
    value = (
      <span className="k-line g1">
        {data.prefix && <span className="k-steppre">{data.prefix}</span>}
        <MisuraNumber
          value={data.v}
          shown={<span className="k-tilev">{F.n(data.v, 1)}</span>}
          label={label}
          save={data.save}
        />
      </span>
    );
  else if (data.kind === "flag")
    value = (
      <span className={"k-tflag" + (data.on ? " on" : "")}>
        <Glyph of={{ ui: data.on ? "done" : "level" }} size="s" />
        {level !== 0 && <span className="k-tilev">{shown}</span>}
      </span>
    );
  else if (data.kind === "note")
    value =
      editing && data.save ? (
        <textarea
          className="k-tnote edit"
          aria-label={label}
          defaultValue={data.text}
          disabled={busy}
          autoFocus
          rows={level === 2 ? 3 : 1}
          onBlur={(e) => void save(data.save!(e.currentTarget.value))}
          onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
        />
      ) : (
        <span className={"k-tnote" + (level === 2 ? " whole" : "")}>
          {level === 0 ? <Glyph of={{ ui: "edit" }} size="s" /> : data.text}
        </span>
      );
  const mark =
    data.kind === "scale" ? (
      <Points
        d={data}
        editing={editing}
        onPick={(n) => data.save && void save(data.save(n))}
      />
    ) : data.kind === "flag" && editing && data.save ? null : (
      <Mark d={data} level={level} ticks={ticks} />
    );
  const flagEdit =
    data.kind === "flag" && editing && data.save ? (
      <span className="k-tswitch" role="group" aria-label={label}>
        {[true, false].map((on) => (
          <button
            key={String(on)}
            type="button"
            className={"k-chip" + (on === data.on ? " on" : "")}
            aria-pressed={on === data.on}
            onClick={() => void save(data.save!(on))}
          >
            <Glyph of={{ ui: on ? "done" : "level" }} size="xs" />
          </button>
        ))}
      </span>
    ) : null;
  const words = data.kind === "note" && level !== 0;
  if (level === 0)
    return (
      <span
        className={"k-tile l0 " + data.kind}
        style={style}
        role="img"
        aria-label={label + ": " + shown}
      >
        {data.kind !== "choice" && data.kind !== "flag" && data.kind !== "note" && mark}
        {data.kind === "note" ? value : data.kind === "scale" ? null : value}
      </span>
    );
  return (
    <span
      className={
        "k-tile l" +
        level +
        " " +
        data.kind +
        (editable ? " k-hold" + (hold.holding ? " holding" : "") : "") +
        (editing ? " editing" : "")
      }
      style={style}
      role="group"
      aria-label={label + ": " + shown}
      {...hold.handlers}
    >
      <span className="k-ttop">
        <span className="k-tname">{label}</span>
        {level === 2 && !words && value}
      </span>
      {level === 1 && !words && value}
      {words && value}
      {flagEdit ??
        (data.kind === "flag" || data.kind === "choice" || words ? null : mark)}
      {level === 2 && data.kind === "choice" && data.choose && (
        <span className="k-topts" aria-hidden="true">
          {data.choose.options.map((o) => (
            <span key={o.value} className={o.value === data.choose!.value ? "on" : ""}>
              {o.label}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}
