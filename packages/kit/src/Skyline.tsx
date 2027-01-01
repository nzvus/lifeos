"use client";
/**
 * A score drawn large (VIS-43): a column for each criterion, as wide as its weight, as full as
 * its mark; the dashes stand at 70. A column tapped grows and says where it stands against them
 * (PAT-115). The small ones are `RowScore`'s and `Score`'s.
 */
import type { CSSProperties } from "react";
import { MET } from "./format";
import { useGrown } from "./grown";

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
  const grown = useGrown();
  const { inside } = grown;
  const on = parts.find((q) => q.name === grown.key);
  return (
    <div className={"fam-" + fam + (sub ? " sub-" + sub : "")}>
      <div className="k-sky big">
        {parts.map((q) => (
          <button
            key={q.name}
            type="button"
            className={"col" + (on === q && inside ? " k-grown" : "")}
            aria-expanded={on === q}
            {...grown.tile(q.name)}
            onClick={() => grown.toggle(q.name)}
            style={
              {
                flexGrow: q.weight,
                "--mix": Math.round(22 + q.score * 40) + "%",
              } as CSSProperties
            }
          >
            <span className="fill" style={{ height: Math.round(q.score * 100) + "%" }} />
            <span className="w">{q.name + " " + Math.round(q.weight * 100) + " %"}</span>
          </button>
        ))}
        <span className="line" aria-hidden="true" />
      </div>
      {on && inside && (
        <inside.SignPart
          // each column's part is drawn anew, joined to its own
          key={on.name}
          grown={grown}
          said={inside.scoreSaid(on, { name: on.name, lines: [MET] })}
        />
      )}
    </div>
  );
}
