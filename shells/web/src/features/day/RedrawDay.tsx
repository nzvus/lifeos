"use client";
/** TRIAL, never merged: the day's total and its closing as one tile; with no look, today's blocks.
 * Its tick writes nothing: a drawing to try, the verbs behind it are `closeDay` and `sayDay`. */
import type { ReactNode } from "react";
import { RedrawRange, type RedrawMeal } from "@lifeos/kit";
import type { Closure } from "@lifeos/core/day";
import type { RoughDay } from "@lifeos/core/engines/body/rough";
import { useRedraw } from "./redraw-look";

export function RedrawDay({
  eaten,
  past,
  meals,
  closed,
  said,
  children,
}: {
  eaten: number;
  past: number[];
  meals: RedrawMeal[];
  closed: Closure | null;
  said: RoughDay | null;
  children: ReactNode;
}) {
  const look = useRedraw("b");
  if (!look) return children;
  return (
    <RedrawRange
      key={look}
      look={look}
      eaten={eaten}
      past={past}
      meals={meals}
      said={closed ? "whole" : said}
      onSay={() => {}}
    />
  );
}
