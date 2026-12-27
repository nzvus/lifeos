"use client";
/**
 * The days missing in «Con quali dati», under the box that says how many: a chip a day, the newest first, the last six; a «+N»,
 * the last chip of the row, brings the ones before them (PAT-40).
 */
import { ChipRow, useNext } from "@lifeos/kit";
import type { QualityLine } from "./quality";

export function MissingDays({ text, days = [] }: Pick<QualityLine, "text" | "days">) {
  const { shown, more } = useNext(days.length, 6);
  return (
    <ChipRow
      label={text}
      items={days
        .slice(-shown)
        .reverse()
        .map((d) => ({ key: d, label: d }))}
      more={more}
    />
  );
}
