"use client";
/**
 * A voce's nota typed in its band (Q-387 (a), PAT-13; `InfoTile` `edit`), in a box as on Oggi.
 * Refused as it stands (his W-134, 5 Dec: a label appears, the box grows): it is here so the
 * edit check (`e2e/edit.spec.ts`) measures it; its photo comes with the look he picks.
 */
import { useState } from "react";
import { InfoTile } from "@lifeos/kit";

export function NotaSample() {
  const [text, setText] = useState("");
  return (
    <div className="k-box body bands">
      <div className="k-stack g1">
        <InfoTile
          text={text}
          edit={{
            label: "Nota",
            save: async (t) => {
              setText(t);
              return null;
            },
          }}
        />
      </div>
    </div>
  );
}
