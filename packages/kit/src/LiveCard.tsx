"use client";
/**
 * A live activity's card (PAT-63, round K; his W-111…W-113): two views on the lit part's ground —
 * its set as bars with the legend and its time chart; the session's blocks (the sessions'
 * cells, the week's bands, today's pairs). One piece for the gym and for a finished session's
 * box on the day (W-129 (23), his 6 Dec «riutilizzare gli stessi elementi grafici… identici»).
 */
import { Fragment, useState, type ComponentProps } from "react";
import { InfoTile } from "./InfoTile";
import {
  BandRows,
  BlockHead,
  LiveKeys,
  LiveSet,
  LiveSteps,
  LiveViews,
  PairTiles,
  StackCells,
  type LiveKey,
} from "./LiveRun";
import { Trend, type TrendData } from "./Trend";

export type LiveCardData = {
  /** The lit part's colour: the card's ground. */
  hue?: string | undefined;
  /** «Vista successiva». */
  label: string;
  serie?: Omit<ComponentProps<typeof LiveSet>, "open" | "only">;
  keys: Omit<ComponentProps<typeof LiveKeys>, "open" | "setOpen">;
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
  // the one thing touched, a bar (its place) or a key of the legend: its words under the legend,
  // one tile at a time (PAT-112, W-211). A done bar lit says its own while nothing else is
  const [touched, setTouched] = useState<LiveKey | number | null>(null);
  const bars = set?.bars ?? [];
  const at = touched ?? (set && bars[set.lit]?.done ? set.lit : null);
  const key = typeof touched === "string" ? touched : null;
  const says = typeof at === "number" ? bars[at]?.says : undefined;
  return (
    <LiveViews
      hue={hue}
      label={label}
      {...(start !== undefined ? { start } : {})}
      views={[
        <Fragment key="serie">
          {set && (
            <LiveSet
              {...set}
              open={says ? (at as number) : null}
              only={key}
              onPick={(i) => {
                setTouched((t) => (t === i ? null : i));
                set.onPick?.(i);
              }}
            />
          )}
          {steps && <LiveSteps {...steps}>{null}</LiveSteps>}
          <LiveKeys
            {...keys}
            open={key}
            setOpen={setTouched}
          />
          {says && (
            <div className="k-liveabout">
              <InfoTile
                key={at}
                {...says}
                explain={{}}
                {...(touched !== null
                  ? {
                      shut: {
                        run: () => setTouched(null),
                        keep: (t) =>
                          t.closest(".k-liveviews")?.querySelector(".k-liveserie"),
                      },
                    }
                  : {})}
              />
            </div>
          )}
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
