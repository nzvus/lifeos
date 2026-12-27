"use client";
/**
 * Where a thing's days stand in its box (W-219): the same in every box of the Library, first under
 * the title (kit `PlanBox` `time`). `ThingDays` and what a day draws are asked for once the list is
 * drawn, or as a box opens (W-237); till then their place waits.
 */
import type { ReactNode } from "react";
import { useLater } from "@/features/later";
import type { DaysServer } from "./thing-day";
import type { ThingDaysProps } from "./ThingDays";

const loadDays = () => import("./ThingDays");

/** Its days' server side and the toast of their keys, from its list; none: they are not drawn. */
export type DaysGiven = { days?: DaysServer; told?: ThingDaysProps["told"] };
/** The same from a page's server and its verbs. */
export const daysGiven = (
  server: { days?: DaysServer },
  verbs: { told: ThingDaysProps["told"] },
): DaysGiven => (server.days ? { days: server.days, told: verbs.told } : {});

type Place = { time?: ((waiting: ReactNode) => ReactNode) | null };
const NONE = () => {};

export function useDaysPlace(
  { days, told }: DaysGiven,
  {
    open,
    off = false,
    onRead = NONE,
    onWrote = NONE,
    ...thing
  }: Pick<ThingDaysProps, "id" | "title" | "empty" | "as"> &
    Partial<Pick<ThingDaysProps, "onRead" | "onWrote">> & {
      /** The box is open. */
      open: boolean;
      /** Not drawn, for now. */
      off?: boolean;
    },
): Place {
  const late = useLater(loadDays, { wanted: !!days && !off, now: open });
  if (!days || !told || off) return {};
  return {
    time: late
      ? (waiting) => (
          <late.ThingDays
            {...thing}
            {...{ server: days, told, onRead, onWrote, waiting }}
          />
        )
      : null,
  };
}
