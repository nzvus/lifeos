"use client";
/**
 * An entry's note (PAT-13 R9, Q-392 (a); his W-134): a key in the actions row beside «?» and the
 * bin — empty and written — in a box as on Today; tapped, the row is the field. The edit check
 * (`e2e/edit.spec.ts`) measures it.
 */
import { useState } from "react";
import { ActionRow } from "@lifeos/kit";

export function NoteSample() {
  const [text, setText] = useState(["", "bilancia nuova, dopo la corsa del mattino"]);
  const act = () => {};
  return (
    <div className="k-box body weight is-open bands fam-food">
      <div className="k-bin">
        <div className="k-zones">
          {text.map((t, i) => (
            <ActionRow
              key={i}
              actions={[
                {
                  key: "tick",
                  label: "Fatto",
                  icon: "done",
                  pressed: true,
                  onClick: act,
                },
                { key: "why", label: "Come valutiamo", icon: "why", href: "#nota" },
                {
                  key: "note",
                  label: "Nota",
                  note: {
                    text: t,
                    save: async (n) => {
                      setText((all) => all.map((o, j) => (j === i ? n : o)));
                      return null;
                    },
                  },
                },
                { key: "del", label: "Elimina", danger: "delete", onClick: act },
              ]}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
