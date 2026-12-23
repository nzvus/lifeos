"use client";
/**
 * A box whose title is renamed on a long press (his §241 (e), PAT-13): a tap opens it, a hold
 * closes its outline round and makes the title a field where it was.
 */
import { useState } from "react";
import { ThingBox } from "@lifeos/kit";

export function RenameSample() {
  const [title, setTitle] = useState("Porridge proteico");
  const [long, setLong] = useState("Cracker integrali ai semi di girasole");
  return (
    <>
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
      {/* an Elenco's row: a name longer than its tile, a number right after it. Typed, it stays in
          its tile (the user's 23 Dec: it ran over the «82») */}
      <ThingBox
        entry={{ fam: "food", title: long, value: "82 volte" }}
        doors={[]}
        bands
        onRename={async (name) => {
          setLong(name);
          return null;
        }}
      >
        <p className="k-meta">Un nome lungo.</p>
      </ThingBox>
    </>
  );
}
