/**
 * An open entry's details as data: its numbers, its lines, where it comes from. A box draws them
 * through its plan's slots (`PlanBox`, PAT-108); the piece that wrote them as a sentence
 * (`EntryDetails`) went with the day's third box (types-left §4, VIS-111).
 */
export type BoxDetails = {
  stats: { label: string; value: string }[];
  lines: { label: string; value: string }[];
  foot: string;
};
