/**
 * Sideways or down (W-214; fleet P-104 table D): a row of a person's own named things goes down,
 * one a line, when each carries two values or more beside its name, or when a name is past 14
 * letters and the names do not all fit a phone's width. Short chips stay one sideways row; one
 * thing alone is a tile. Pure: read from the words, so the server and the phone draw the same.
 */
export type Named = {
  name: string;
  /** How many values stand beside the name (a price, a score); its drawing is none. */
  values: number;
};

/** The longest name a chip holds whole (the dock's own cut, fleet P-104 D). */
export const CHIP_LETTERS = 14;
/** What a chip row holds at 360 px, in letters: a chip's own padding and gap count as 4. */
export const ROW_LETTERS = 52;
const CHIP_PAD = 4;

export function goesDown(items: readonly Named[]): boolean {
  if (items.length < 2) return false;
  if (items.some((i) => i.values >= 2)) return true;
  const letters = items.reduce((n, i) => n + i.name.length + CHIP_PAD, 0);
  return items.some((i) => i.name.length > CHIP_LETTERS) && letters > ROW_LETTERS;
}
