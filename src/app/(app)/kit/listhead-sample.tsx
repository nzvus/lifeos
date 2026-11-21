"use client";
/** A list's head in the gallery (VIS-110, his §233): its search, then «+», then a camera. */
import { useState } from "react";
import { Glyph, ListHead } from "@lifeos/kit";

const WORDS = {
  search: "Cerca in cibi",
  add: "Nuovo cibo",
  name: "Nome, o codice a barre",
};

export function ListHeadSample() {
  const [q, setQ] = useState("");
  return (
    <ListHead
      query={q}
      onQuery={setQ}
      onMake={async () => null}
      words={WORDS}
      tiles={
        <button
          type="button"
          className="k-chip k-hchip k-bartile"
          aria-label="Fotocamera"
        >
          <Glyph of={{ ui: "scan" }} decorative />
        </button>
      }
    />
  );
}
