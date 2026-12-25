/**
 * Oggi drawn to HTML in the device's worker (W-237, `app/device/painted.ts`): the page's own
 * piece (`day-drawn.tsx`) on the loader's answer, as the device's page draws it at a page load,
 * with nothing to press yet. A file of its own (`scripts/device-worker.mjs`), read by the worker
 * only when it draws: a start never waits for it.
 */
import { renderToString } from "react-dom/server.browser";
import { heldHere, levelsFrom } from "@lifeos/kit";
import type { Looks } from "@lifeos/app/device/looks";
import { weatherAsked } from "@lifeos/core/engines/environment";
import type { DayActs } from "@/features/day/day-acts";
import { WATER_SAY } from "@/features/day/score";
import { DayDrawn, dayLists, type HeldLists } from "./day-drawn";
import type { DayRead } from "./day-load";

/** The actions' place: any name of them, bound or not, never called by a drawing. */
const NONE: DayActs = new Proxy(function () {} as never, {
  get: (_, name) =>
    name === "bind" ? () => NONE : typeof name === "symbol" ? undefined : NONE,
});

export default function dayHtml(day: unknown, looks: Looks): string {
  const d = day as DayRead;
  const lists = Object.fromEntries(
    Object.entries(dayLists(d, NONE, WATER_SAY)).map(([name, list]) => [
      name,
      heldHere<unknown>(list),
    ]),
  ) as HeldLists;
  levelsFrom((key) => looks[key] ?? null);
  return renderToString(
    <DayDrawn
      d={d}
      lists={lists}
      actions={NONE}
      acts={NONE}
      // its room, as while the network is asked: the page has the one it kept (`weather-here.ts`)
      weather={d.place && weatherAsked(d.date, d.today) ? "awaited" : null}
      arrived={null}
      band={null}
    />,
  );
}
