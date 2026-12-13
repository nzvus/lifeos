"use client";
/**
 * The day's card from a held list of its fields (DT-62, change 2026-12-13-send-changed task 3):
 * a tap's answer brings again only the fields that changed (a glass of water: not the hours, 15
 * KB, nor the nutrients). The weather is apart: its panel is drawn by the server.
 */
import { useMemo } from "react";
import { DayCard, useHeld, type DayCardData, type Held } from "@lifeos/kit";

export type CardFields = Omit<DayCardData, "weather">;
export type CardField = {
  [K in keyof CardFields]: readonly [K, CardFields[K]];
}[keyof CardFields];

export function HeldDayCard({
  fields,
  weather,
}: {
  fields: Held<CardField>;
  weather?: DayCardData["weather"];
}) {
  const list = useHeld(fields);
  const d = useMemo(
    () => ({ ...(Object.fromEntries(list) as CardFields), weather }),
    [list, weather],
  );
  return <DayCard d={d} />;
}
