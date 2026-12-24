/**
 * A score drawn large (VIS-43): a column for each criterion, as wide as its weight, as full as
 * its mark; the dashes stand at 70. The small ones are `RowScore`'s and `Score`'s.
 */
import type { CSSProperties } from "react";

export function Skyline({
  fam,
  sub,
  parts,
}: {
  /** What is judged: its family, and its kind when it has a colour of its own. */
  fam: string;
  sub?: string;
  parts: readonly { name: string; weight: number; score: number }[];
}) {
  return (
    <div className={"fam-" + fam + (sub ? " sub-" + sub : "")}>
      <span className="k-sky big" aria-hidden="true">
        {parts.map((q) => (
          <span
            key={q.name}
            className="col"
            style={
              {
                flexGrow: q.weight,
                "--mix": Math.round(22 + q.score * 40) + "%",
              } as CSSProperties
            }
          >
            <span className="fill" style={{ height: Math.round(q.score * 100) + "%" }} />
            <span className="w">{q.name + " " + Math.round(q.weight * 100) + " %"}</span>
          </span>
        ))}
        <span className="line" />
      </span>
    </div>
  );
}
