"use client";
/**
 * A live activity's card (PAT-63, round K; his W-111…W-113): two views on the lit part's ground —
 * its set as bars with the legend and its time chart; the session's blocks (the sessions'
 * cells, the week's bands, today's pairs). One piece for the gym and for a finished session's
 * box on the day (W-129 (23), his 6 Dec «riutilizzare gli stessi elementi grafici… identici»).
 */
import { Fragment, type ComponentProps } from "react";
import {
  BandRows,
  BlockHead,
  LiveKeys,
  LiveSet,
  LiveSteps,
  LiveViews,
  PairTiles,
  StackCells,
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
