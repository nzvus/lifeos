"use client";
/**
 * Tile (proposal §361–§365; VIS-101…103, VIS-111, R-311): the one tile, a grammar taken from the
 * pieces he approved (the pasto's misure tiles, the criteria tiles):
 * - a **head row** — icon (the name is an icon, the word only for a screen reader), the marks
 *   that ride on the number (× porzioni, ≈ stima, the scale's dots), the number with its unit a
 *   size smaller, the verdict's chevrons; flags and a note sit in the corner;
 * - up to **two instruments** under it that share the head (his «condenserei anche più tipi»,
 *   §365): 10 kinds — bar, fan, line, cells, rail, tank, parts, rows, band, skyline — each able
 *   to carry another on its own axis (a ghost, a goal, a band behind a rail);
 * - three levels: 0 the head row inline, no ground; 1 a tile of the box's grid, at most three
 *   rows (his R1); 2 the band, spanning 2 columns or the whole row, its scale written.
 * Roles: a number he typed is edited on a hold (R-311); a composite's members are tiles of
 * their own — a tap lights one everywhere (`PartLight`), a hold edits its amount.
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
  /** Its identity's hue (a macro); none: the tile's. */
  color?: string;
  edit?: { value: number; save: (v: number) => Promise<string | null> };
};

export type TileData =
  | { kind: "bar"; v: number; max: number; target?: number; tone?: TileTone }
  | {
      kind: "fan";
      done: number;
      plan: number;
      spread: number;
      max: number;
      target?: number;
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
  | { kind: "skyline"; parts: { w: number; s: number }[] };

export type TileKind = TileData["kind"];

/** What rides on the head (VIS-101: a fact takes a free channel before a tile of its own). */
export type TileMarks = {
  /** The whole's multiplier, quieter before the number (porzioni). */
  times?: string;
  /** A stima: «≈» before the number and the fill see-through. */
  estimate?: boolean;
  /** A point on a scale, as dots beside the number (qualità, RIR, NOVA). */
  scale?: { at: number; of: number; save?: (at: number) => Promise<string | null> };
  /** On or off facts, a corner glyph each (a digiuno, da controllare). */
  flags?: { key: string; icon: GlyphOf; label: string }[];
  /** His words: a corner ✎, the words themselves at level 2. */
  note?: string;
  /** Last time, or what it is set against: an outline on a bar, a level on a line. */
  ghost?: number;
};

const clamp = (x: number) => Math.max(0, Math.min(100, x));
const pct = (v: number, max: number) =>
  clamp(max > 0 ? (v / max) * 100 : 0).toFixed(1) + "%";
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
 * A composite's members at level 2, one per line by name (a member is a thing he can point at):
 * a tap lights it everywhere, a hold edits its amount. Rows are scaled on the first, parts on
 * the whole they share.
 */
function Members({ members, ordered }: { members: TileMember[]; ordered: boolean }) {
  const light = usePartLight();
  const top = Math.max(...members.map((m) => m.v)) || 1;
  const sum = members.reduce((a, m) => a + m.v, 0) || 1;
  const lit = light?.lit ?? null;
  return (
    <span className="k-tmembers" role="list">
      {members.map((m) => (
        <span
          key={m.key}
          role="listitem"
          className={"k-tmember" + (lit && lit !== m.key ? " dim" : "")}
          style={(m.color ? { "--c": m.color } : {}) as CSSProperties}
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
          <span className="bar">
            <span style={{ width: pct(m.v, ordered ? top : sum) }} />
          </span>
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

/** One instrument, at level 1 (a row of the tile) or 2 (grown, its scale written). */
function Instrument({
  d,
  big,
  ticks,
  ghost,
}: {
  d: TileData;
  big: boolean;
  ticks: TileTick[];
  ghost?: number;
}) {
  const light = usePartLight();
  switch (d.kind) {
    case "bar":
    case "fan": {
      // one track on one scale: done, then the plan hatched and its fan; a ghost outlined
      const v = d.kind === "fan" ? d.done : d.v;
      const tone = d.kind === "bar" && d.tone ? { background: TONE[d.tone] } : {};
      return (
        <span className="k-ti bar">
          <span className="track">
            <span className="fill" style={{ width: pct(v, d.max), ...tone }} />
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
            {ghost !== undefined && (
              <span className="ghost" style={{ width: pct(ghost, d.max) }} />
            )}
            {d.target !== undefined && (
              <span className="tgt" style={{ left: pct(d.target, d.max) }} />
            )}
          </span>
          {big && <Ticks ticks={ticks} lo={0} hi={d.max} />}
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
      const last = d.ys[d.ys.length - 1]!;
      const x0 = (((d.ys.length - 1) / (n - 1)) * 100).toFixed(1);
      const y = (v: number) => (100 - ((v - lo) / (hi - lo || 1)) * 100).toFixed(1);
      return (
        <span className={"k-ti line" + (big ? " big" : "")}>
          <svg viewBox="0 -8 100 116" preserveAspectRatio="none" aria-hidden="true">
            {ahead && (
              <path
                className="fanarea"
                d={`M${x0} ${y(last)} L100 ${y(ahead.to + ahead.spread)} L100 ${y(ahead.to - ahead.spread)} Z`}
              />
            )}
            {d.goal !== undefined && (
              <path
                className="goal"
                d={`M0 ${y(d.goal)} L100 ${y(d.goal)}`}
                vectorEffect="non-scaling-stroke"
              />
            )}
            {ghost !== undefined && (
              <path
                className="ghostline"
                d={`M0 ${y(ghost)} L100 ${y(ghost)}`}
                vectorEffect="non-scaling-stroke"
              />
            )}
            <path
              className="ln"
              d={pathOf(d.ys, lo, hi, n)}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {big && (
            <span className="k-tedge" aria-hidden="true">
              <span>{F.n(hi, 1)}</span>
              <span>{F.n(lo, 1)}</span>
            </span>
          )}
          {big && <Ticks ticks={ticks} lo={0} hi={n - 1} />}
        </span>
      );
    }
    case "cells":
      return (
        <span className={"k-ti cells" + (big && d.cells.length > 7 ? " month" : "")}>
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
        <span className={"k-ti rail" + (big ? " big" : "")}>
          {spans.map((s, i) => (
            <span key={i} className={"lane" + (i === 0 ? " now" : "")}>
              {d.usual && (
                <span
                  className="usual"
                  style={{
                    left: pct(d.usual.from - d.usual.sd, d.axis),
                    width: pct(2 * d.usual.sd, d.axis),
                  }}
                />
              )}
              <span
                className="span"
                style={{ left: pct(s.from, d.axis), width: pct(s.to - s.from, d.axis) }}
              />
            </span>
          ))}
          {big && <Ticks ticks={ticks} lo={0} hi={d.axis} />}
        </span>
      );
    }
    case "tank":
      return (
        <span className={"k-ti tank" + (big ? " big" : "")}>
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
      const sum = d.members.reduce((a, m) => a + m.v, 0) || 1;
      if (big && d.kind === "rows") return <Members members={d.members} ordered />;
      return (
        <>
          <span className={"k-ti parts" + (big ? " big" : "")}>
            {d.members.map((m, i) => (
              <span
                key={m.key}
                className={light?.lit && light.lit !== m.key ? "dim" : ""}
                style={
                  {
                    width: pct(m.v, sum),
                    ...(m.color ? { "--c": m.color } : {}),
                    "--o": m.color ? 1 : Math.max(0.3, 1 - i * 0.14),
                  } as CSSProperties
                }
              />
            ))}
          </span>
          {big && <Members members={d.members} ordered={false} />}
        </>
      );
    }
    case "band": {
      const [a, b] = d.axis;
      const at = (v: number) => pct(v - a, b - a);
      return (
        <span className={"k-ti band" + (big ? " big" : "")}>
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
          {big && <Ticks ticks={ticks} lo={a} hi={b} />}
        </span>
      );
    }
    case "skyline":
      return (
        <span className={"k-sky k-ti sky" + (big ? " big" : "")} aria-hidden="true">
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
  }
}

/** The scale's dots in the head row; held, each a button that saves it (R-311). */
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
  /** One instrument, or two sharing the head (the second under the first). */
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
  /** Level 2's written scale, for the first instrument. */
  ticks?: TileTick[];
  marks?: TileMarks;
  /** The number he typed, edited where it is on a hold (R-311). */
  edit?: { value: number; save: (v: number) => Promise<string | null> };
}) {
  const [editing, setEditing] = useState(false);
  const scale = marks.scale;
  const hold = useHold(scale?.save && level !== 0 ? () => setEditing(true) : undefined);
  const rows: readonly TileData[] = "kind" in data ? [data] : data;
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
  if (level === 0)
    return (
      <span
        className={"k-tile l0" + (marks.estimate ? " est" : "")}
        style={style}
        role="img"
        aria-label={aria}
      >
        {head}
        {corner}
      </span>
    );
  const wide = big && rows.some((r) => WIDE.includes(r.kind));
  return (
    <span
      className={
        "k-tile l" +
        level +
        " " +
        rows.map((r) => r.kind).join(" ") +
        (rows.length > 1 ? " duo" : "") +
        (wide ? " wide" : "") +
        (marks.estimate ? " est" : "") +
        (scale?.save ? " k-hold" + (hold.holding ? " holding" : "") : "")
      }
      style={style}
      role="group"
      aria-label={aria}
      {...hold.handlers}
    >
      <span className="k-ttop">
        {/* the head's own room, so FitLine measures it without the corner (his flags, a note) */}
        <span className="k-tleft">{head}</span>
        {corner}
      </span>
      {rows.map((r, i) => (
        <Instrument
          key={r.kind + i}
          d={r}
          big={big}
          ticks={i === 0 ? ticks : []}
          {...(marks.ghost !== undefined && i === 0 ? { ghost: marks.ghost } : {})}
        />
      ))}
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
