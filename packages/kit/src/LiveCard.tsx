"use client";
/**
 * A live activity's card (PAT-63, round K; his W-111…W-113): two views on the lit part's ground —
 * its set as bars with the legend and its time chart; the session's blocks (the sessions'
 * cells, the week's bands, today's pairs). One piece for the gym and for a finished session's
 * box on the day (W-129 (23), his 6 Dec «riutilizzare gli stessi elementi grafici… identici»).
 */
import { Fragment, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { F } from "./format";
import { Glyph } from "./Glyph";
import type { GlyphOf } from "./glyph";
import { useGrown } from "./grown";
import {
  judged,
  LiveKeys,
  LiveSet,
  LiveSteps,
  LiveViews,
  mu,
  pct,
  type Judged,
  WordsPart,
} from "./LiveRun";
import { LIST_STEP } from "./list";
import { useNext } from "./List";
import { Trend, type TrendData } from "./Trend";

/** What fits his phone's card, 360 × 649 (W-113): four muscles, one row of eight esercizi. */
const ROWS = 4;
const TILES = 8;

export type LiveCardData = {
  /** The lit part's colour: the card's ground. */
  hue?: string | undefined;
  /** «Vista successiva». */
  label: string;
  serie?: ComponentProps<typeof LiveSet>;
  keys: ComponentProps<typeof LiveKeys>;
  trend?: TrendData | null;
  session: {
    heads: readonly [
      ComponentProps<typeof BlockHead>,
      ComponentProps<typeof BlockHead>,
      ComponentProps<typeof BlockHead>,
    ];
    cells: ComponentProps<typeof StackCells>;
    rows: ComponentProps<typeof BandRows>["rows"];
    tiles: ComponentProps<typeof PairTiles>["tiles"];
  };
};

export function LiveCard({
  hue,
  label,
  serie: set,
  keys,
  trend,
  session,
  start,
  steps,
}: LiveCardData & {
  start?: number;
  /** The picked set's steppers, right under the bars' row, framed with their bar (PAT-13 «an
   * open piece», Q-468 (U)); the live screen keeps its own, under the card. */
  steps?: Omit<ComponentProps<typeof LiveSteps>, "children"> | undefined;
}) {
  const [h1, h2, h3] = session.heads;
  // the rest waits behind a «+N» in the block's head: the card has no room under the rows
  const rows = useNext(session.rows.length, ROWS, LIST_STEP, true);
  const tiles = useNext(session.tiles.length, TILES, LIST_STEP, true);
  return (
    <LiveViews
      hue={hue}
      label={label}
      {...(start !== undefined ? { start } : {})}
      views={[
        <Fragment key="serie">
          {set && <LiveSet {...set} />}
          {steps && <LiveSteps {...steps}>{null}</LiveSteps>}
          <LiveKeys {...keys} />
          {trend && <Trend d={trend} />}
        </Fragment>,
        <Fragment key="sessione">
          <BlockHead {...h1} />
          <StackCells {...session.cells} />
          <BlockHead {...h2} more={rows.more} />
          <BandRows rows={session.rows.slice(0, rows.shown)} />
          <BlockHead {...h3} more={tiles.more} />
          <PairTiles tiles={session.tiles.slice(0, tiles.shown)} />
        </Fragment>,
      ]}
    />
  );
}

/* ---------- the second view: every fact a tile (W-113) ---------- */

/** The head is its row's one tile that grows. */
const HEAD = "head";

/** A block's head, a tile each: icon · name · what its numbers are, if it has any. */
export function BlockHead({
  icon,
  name,
  unit,
  about,
  more,
}: {
  icon: GlyphOf;
  name: string;
  unit?: string;
  /** The block's «+N» (`useNext`), beside the head. */
  more?: ReactNode;
  /** Its «cos'è» (`AboutWords`' key): a tap grows the head into it (PAT-112, PAT-13). */
  about?: string;
}) {
  const grown = useGrown();
  const open = grown.key === HEAD;
  const inside = (
    <>
      <span className="i">
        <Glyph of={icon} size="s" />
      </span>
      <span className="n">{name}</span>
      {unit && <span className="u">{unit}</span>}
    </>
  );
  const head = about ? (
    <button
      type="button"
      className={"k-blockhead" + (open ? " k-grown" : "")}
      aria-expanded={open}
      onClick={() => grown.toggle(HEAD)}
      {...grown.tile(HEAD)}
    >
      {inside}
    </button>
  ) : (
    <div className="k-blockhead">{inside}</div>
  );
  return (
    <>
      {more ? (
        <div className="k-blockrow">
          {head}
          {more}
        </div>
      ) : (
        head
      )}
      {about && open && <WordsPart grown={grown} of={about} title={name} />}
    </>
  );
}

/** Columns in cells, each stacked by its parts' colours; the one of now ringed. */
export function StackCells({
  label,
  cols,
}: {
  label: string;
  cols: readonly {
    size: number;
    now?: boolean;
    parts: { hue?: string; share: number }[];
  }[];
}) {
  return (
    <div className="k-stackcells" role="img" aria-label={label}>
      {cols.map((c, i) => (
        <span key={i} className={"cell" + (c.now ? " now" : "")}>
          <span className="col" style={{ "--h": pct(c.size) } as CSSProperties}>
            {c.parts.map((p, j) => (
              <i
                key={j}
                className={mu(p.hue).trim()}
                style={{ "--g": p.share } as CSSProperties}
              />
            ))}
          </span>
        </span>
      ))}
    </div>
  );
}

/** Each thing three tiles: its name on its colour · its bar against a range, what is still
 * planned hatched after it · its number, the planned «+n» small. Judged only when `judged`. */
export function BandRows({
  rows,
}: {
  rows: readonly {
    key: string;
    name: string;
    hue?: string;
    value: number;
    plan: number;
    band: [number, number];
    judged?: Judged;
  }[];
}) {
  // one scale for the rows drawn, as the pair tiles
  const top =
    Math.max(...rows.map((r) => Math.max(r.value + r.plan, r.band[1])), 1) * 1.05;
  return (
    <div className="k-bandrows">
      {rows.map((r) => (
        <div key={r.key} className={"row" + mu(r.hue)}>
          <span className="n">{r.name}</span>
          <span className="t" aria-hidden="true">
            <i
              className="band"
              style={
                {
                  "--l": pct(r.band[0] / top),
                  "--w": pct((r.band[1] - r.band[0]) / top),
                } as CSSProperties
              }
            />
            <i
              className={"bar" + judged(r.judged)}
              style={{ "--w": pct(r.value / top) } as CSSProperties}
            />
            {r.plan > 0 && (
              <i
                className="pl"
                style={
                  {
                    "--l": pct(r.value / top),
                    "--w": pct(r.plan / top),
                  } as CSSProperties
                }
              />
            )}
          </span>
          <span className={"v" + judged(r.judged)}>
            <b>{F.n(r.value)}</b>
            {r.plan > 0 && <small>+{F.n(r.plan)}</small>}
          </span>
        </div>
      ))}
    </div>
  );
}

/** A tile per thing: its icon, the last time (grey) beside today (planned hatched, filled as
 * far as done, in its judged colour), today's number under. */
export function PairTiles({
  tiles,
}: {
  tiles: readonly {
    key: string;
    icon: GlyphOf;
    hue?: string;
    was: number;
    plan: number;
    done: number;
    judged?: Judged;
    shown: string;
    off?: boolean;
    aria: string;
  }[];
}) {
  const top = Math.max(...tiles.map((t) => Math.max(t.was, t.plan, t.done)), 1e-9);
  return (
    <div className="k-pairtiles">
      {tiles.map((t) => (
        <span
          key={t.key}
          className={"tile" + mu(t.hue) + (t.off ? " off" : "")}
          role="img"
          aria-label={t.aria}
        >
          <Glyph of={t.icon} size="s" />
          <span className="bars">
            <i className="was" style={{ "--h": pct(t.was / top) } as CSSProperties} />
            <i
              className="plan"
              style={{ "--h": pct(Math.max(t.plan, t.done) / top) } as CSSProperties}
            >
              <i
                className={"done" + judged(t.judged)}
                style={
                  {
                    "--h": pct(t.done / Math.max(t.plan, t.done, 1e-9)),
                  } as CSSProperties
                }
              />
            </i>
          </span>
          <b className={judged(t.judged).trim()}>{t.shown}</b>
        </span>
      ))}
    </div>
  );
}
