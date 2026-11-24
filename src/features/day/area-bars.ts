import type { Area, DayBars } from "@lifeos/kit";

/** The week strip's bars of an area only (Corpo: training; Cibo: food and limits; Mente: habits). */
const AREA_BARS: Record<Area, (keyof DayBars)[]> = {
  oggi: ["food", "limits", "train", "habits"],
  corpo: ["train"],
  cibo: ["food", "limits"],
  mente: ["habits"],
  soldi: [],
};
export const areaBars = (bars: Record<string, DayBars>, area: Area) =>
  Object.fromEntries(
    Object.entries(bars).map(([d, b]) => [
      d,
      Object.fromEntries(AREA_BARS[area].map((k) => [k, b[k]])) as DayBars,
    ]),
  );
