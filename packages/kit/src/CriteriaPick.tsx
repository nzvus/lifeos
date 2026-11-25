"use client";
/**
 * CriteriaPick (PAT-51, VIS-43; his §298) — a voto's criteria tiles where one can be picked, for
 * every voto, as the pasto's: a tap widens the criterion, says what it measures and what it is
 * judged against; a second tap closes it. The pasto keeps its own filter (`MealBox`), lit by its
 * misure; every other voto uses this.
 */
import { useState } from "react";
import { CriteriaTiles, type CriteriaData, type RefLook } from "./Criteria";

export function CriteriaPick({
  data,
  planned = false,
  initial = null,
  refLook,
}: {
  data: CriteriaData;
  planned?: boolean;
  /** The criterion picked at first (the gallery's photo); null: none. */
  initial?: string | null;
  /** How a tile shows its reference (§300–§302); the kit's default when absent. */
  refLook?: RefLook;
}) {
  const [picked, setPicked] = useState<string | null>(initial);
  return (
    <CriteriaTiles
      data={data}
      planned={planned}
      {...(refLook ? { refLook } : {})}
      filter={{
        lit: null,
        wide: picked ? [picked] : [],
        picked,
        onPick: (k) => setPicked((p) => (p === k ? null : k)),
      }}
    />
  );
}
