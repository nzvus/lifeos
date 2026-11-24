"use client";
/** The box's actions row in the gallery (PAT-101): a time (PAT-13, §241 (j)), a stepped value, a verb, the trash last. */
import { useState } from "react";
import { ActionRow, F } from "@lifeos/kit";

export function ActionSample() {
  const [n, setN] = useState(0.5);
  const [at, setAt] = useState<string | null>("13:05");
  return (
    <ActionRow
      actions={[
        { key: "time", label: "Ora", aria: "Ora del pranzo", time: at, onTime: setAt },
        { key: "delete", label: "Elimina", danger: "delete", onClick: () => setN(1) },
        {
          key: "servings",
          label: "Porzioni",
          step: {
            value: F.input(n, 2),
            prefix: "×",
            minus: "Meno porzioni",
            plus: "Più porzioni",
          },
          onMinus: () => setN((x) => Math.max(0.25, x - 0.25)),
          onPlus: () => setN((x) => x + 0.25),
        },
        { key: "save", label: "Salva come pasto", href: "#azioni-box" },
      ]}
    />
  );
}
