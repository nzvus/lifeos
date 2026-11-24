"use client";
/**
 * A box whose title is renamed on a long press (his §241 (e), PAT-13): a tap opens it, a hold
 * closes its outline round and makes the title a field where it was.
 */
import { useState } from "react";
import { ThingBox } from "@lifeos/kit";

export function RenameSample() {
  const [title, setTitle] = useState("Porridge proteico");
  return (
    <ThingBox
      entry={{ fam: "food", title, value: "528 kcal" }}
      doors={[]}
      lead={false}
      onRename={async (name) => {
        setTitle(name);
        return null;
      }}
    >
      <p className="k-meta">Tieni premuto il titolo per rinominarlo.</p>
    </ThingBox>
  );
}
