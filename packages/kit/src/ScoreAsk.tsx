"use client";
/**
 * What a criterion's row grows into in an open score (PAT-51, PAT-13; W-273 (5)), on its own
 * colour: its points of its weight and what it is judged against, where it stands on the chart
 * (PAT-115), then its words, two lines that a tap shows whole (`InfoTile`).
 */
import type { CSSProperties } from "react";
import { F } from "./format";
import type { Grown } from "./grown";
import { GrownPart, ReadTile } from "./GrownPart";
import { InfoTile } from "./InfoTile";
import type { SignSaid } from "./sign-says";

export function ScoreAsk({
  grown,
  tint,
  of,
  said,
}: {
  grown: Grown;
  /** The criterion's colour. */
  tint: string;
  of: {
    name: string;
    weight: number;
    score: number;
    against?: string | undefined;
    why?: string | undefined;
  };
  /** Its lines and the other voto, where a chart draws them (`scoreSaid`). */
  said: SignSaid | null;
}) {
  const { cls, tone } = F.judge(of.score * 100);
  return (
    <GrownPart grown={grown} label={of.name} tint={tint}>
      <ReadTile>
        {/* the judged number with its VIS-21 mark and colour (Q-473 (C), W-131) */}
        <b className="k-term" style={{ "--term": tone } as CSSProperties}>
          <span className={cls} aria-hidden="true" />
          {F.n(of.weight * 100 * of.score, 0) + " su " + F.n(of.weight * 100, 0)}
        </b>
        {of.against}
      </ReadTile>
      {said && <InfoTile {...said} explain={{ open: true }} />}
      {of.why && <InfoTile title={of.name} text={of.why} explain={{ tone: tint }} />}
    </GrownPart>
  );
}
