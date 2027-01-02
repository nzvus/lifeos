/**
 * The day's sky by the hour (VIS-61's colours): shared by the day's card and the band at the
 * top (`PartsBand`), so both read as one piece (his §267 (c)). A plain module: a server page calls it.
 */
import type { CSSProperties } from "react";

/** The sky's two colours and the body by the hour (DayPart's table, VIS-61). */
export function skyAt(h: number): { a: string; b: string; sun: boolean } {
  if (h >= 6 && h < 12) return { a: "--macro-carbs", b: "--moment-breakfast", sun: true };
  if (h >= 12 && h < 18) return { a: "--macro-fat", b: "--warn", sun: true };
  if (h >= 18 && h < 21) return { a: "--warn", b: "--moment-dinner", sun: true };
  return { a: "--moment-dinner", b: "--moment-dinner", sun: false };
}

/** The sky's colours as the custom properties every piece of the day reads. */
export const skyStyle = (now: number | null) => {
  const sky = skyAt(now === null ? 13 : Math.floor(now / 60) % 24);
  return { "--sky-a": `var(${sky.a})`, "--sky-b": `var(${sky.b})` } as CSSProperties;
};
