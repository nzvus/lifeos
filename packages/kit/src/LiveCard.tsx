"use client";
/**
 * A live activity's card (PAT-63, round K; his W-111…W-113): two views on the lit part's ground —
 * its serie as bars with the legend and its time chart; the sessione's blocks (the sessions'
 * cells, the week's bands, today's pairs). One piece for the gym and for a finished sessione's
 * box on the day (W-129 (23), his 6 Dec «riutilizzare gli stessi elementi grafici… identici»).
 */
import { Fragment, type ComponentProps } from "react";
import {
  BandRows,
  BlockHead,
  LiveKeys,
  LiveSerie,
  LiveSteps,
  LiveViews,
  PairTiles,
  StackCells,
} from "./LiveRun";
import { Trend, type TrendData } from "./Trend";

export type LiveCardData = {
  /** The lit part's colour: the card's ground. */
  hue?: string | undefined;
  /** «Vista successiva». */
  label: string;
  serie?: ComponentProps<typeof LiveSerie>;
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
  serie,
  keys,
  trend,
  session,
  start,
  steps,
}: LiveCardData & {
  start?: number;
  /** The picked serie's steppers, right under the bars' row, framed with their bar (PAT-13 «an
   * open piece», Q-468 (U)); the live screen keeps its own, under the card. */
  steps?: Omit<ComponentProps<typeof LiveSteps>, "children"> | undefined;
}) {
  const [h1, h2, h3] = session.heads;
  return (
    <LiveViews
      hue={hue}
      label={label}
      {...(start !== undefined ? { start } : {})}
      views={[
        <Fragment key="serie">
          {serie && <LiveSerie {...serie} />}
          {steps && <LiveSteps {...steps}>{null}</LiveSteps>}
          <LiveKeys {...keys} />
          {trend && <Trend d={trend} />}
        </Fragment>,
        <Fragment key="sessione">
          <BlockHead {...h1} />
          <StackCells {...session.cells} />
          <BlockHead {...h2} />
          <BandRows rows={session.rows} />
          <BlockHead {...h3} />
          <PairTiles tiles={session.tiles} />
        </Fragment>,
      ]}
    />
  );
}
