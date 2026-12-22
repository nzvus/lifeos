/**
 * A named thing as a line (Q-291 (a), Q-272 (a); W-214): name · value · score, the ingredient
 * line's own cells, one column down a list — no box in the box. `lead`: a small cell before the
 * name (a multiplier); `strip`: where its energy comes from, as under a shut row (VIS-40); `named`:
 * the name's own tap. The kit knows no type (PAT-81).
 */
import type { ReactNode } from "react";
import { RowScore, type BoxEntry } from "./Box";

export function LineCells({
  name,
  value,
  score,
  lead,
  strip,
  named,
  className = "",
}: {
  name: string;
  value?: string | null | undefined;
  score?: BoxEntry["score"] | undefined;
  lead?: ReactNode;
  strip?: BoxEntry["strip"] | undefined;
  /** The name as a key or a link; none: plain words. */
  named?: ReactNode;
  className?: string;
}) {
  return (
    <span className={"k-itable voted" + className} role="table">
      <span className={"k-irow" + (lead ? " led" : "")} role="row">
        {lead && (
          <span className="k-ilead" role="cell">
            {lead}
          </span>
        )}
        <span className="k-iname" role="cell">
          {named ?? <span className="k-clip">{name}</span>}
        </span>
        <span className="k-iqty" role="cell">
          <span className="k-iamount fixed">{value ?? ""}</span>
        </span>
        <span className="k-ivoto" role="cell">
          {score && <RowScore score={score} />}
        </span>
        {strip && strip.length > 0 && (
          <span className="k-ribbon k-istrip" role="presentation">
            {strip.map((g, i) => (
              <span key={i} style={{ width: g.w + "%", background: g.c }} />
            ))}
          </span>
        )}
      </span>
    </span>
  );
}
