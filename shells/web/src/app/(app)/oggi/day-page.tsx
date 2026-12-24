/**
 * V-01, Today (screens.md): one logical day, `/oggi` for today and
 * `/oggi/2026-10-15` for any other. The server reads and composes the day
 * (core/day), presents each item as a kit Box (features/day) and hands the
 * client plain rows and the row actions (./actions.ts); the client holds the
 * filters, the rail's mode and the toast. Drawn by `day-drawn.tsx`, the device's page too.
 * So far: the day as a Box (Nutrients L1 against the targets in force),
 * the filters by domain and state, the timeline (water as one box in it,
 * drunk of the need with its score and +250/+500 ml) and the untimed items; meals,
 * weigh-ins and the night scored (features/day/score.ts); the day's own
 * score behind its box and on the week strip (features/day/day-score.ts,
 * dossiers/ranges.md). The week is read once, up to today: each day's
 * score is computed from it, never stored.
 */
import { notFound } from "next/navigation";
import type { Area } from "@lifeos/kit";
import { bandUser } from "@/app/_server/band";
import { ownerClock } from "@/app/_server/clock";
import { BandDay } from "@/features/band/Band";
import { requireOwner } from "@/app/_server/owner";
import { held } from "@/app/_server/held";
import { getDb } from "@/app/_server/runtime";
import { localParts, logicalDay } from "@lifeos/core/engines/time";
import { weatherChips } from "@/app/_server/weather";
import { WATER_SAY } from "@/features/day/score";
import type { DayActs } from "@/features/day/day-acts";
import { startGym } from "../palestra/actions";
import { skipStep } from "./[[...day]]/plan-actions";
import {
  addWater,
  setDrinkMl,
  closeDay,
  logIntake,
  logSteps,
  saveDockPins,
} from "./[[...day]]/actions";
import { dayActions } from "./day-actions";
import { loadDay } from "./day-load";
import { DayDrawn, dayLists, type HeldLists } from "./day-drawn";
import { ADD_PICK } from "../aggiungi/add-acts";

/** What the day writes, by the server (the device's: `features/day/device-acts.ts`). */
const ACTS: DayActs = {
  ...dayActions,
  addWater,
  setDrinkMl,
  closeDay,
  logIntake,
  logSteps,
  saveDockPins,
  skipStep,
  startGym,
  add: ADD_PICK,
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * One day's Diario (map D, ADR-0059): Today shows every area; Body, Food,
 * Mind and Money show only their own kinds, with the same week, times and
 * actions. The day's nutrition box, water, weather, the plan bar, «Salva come
 * modello» and the day's closing belong to Today (and Food for food and water).
 */
export async function DayPage({
  area = "oggi",
  params,
  searchParams,
}: {
  area?: Area;
  params: Promise<{ day?: string[] }>;
  /** `fatto=<id>`: a thing logged from ⊕, its toast with «Annulla», the token `undo`
   *  (capture.md §6, Q-544 (a)); `apri=<type>`: its row open and in sight (`band/door`). */
  searchParams: Promise<{
    fatto?: string | string[];
    undo?: string | string[];
    previsto?: string | string[];
    apri?: string | string[];
  }>;
}) {
  const owner = await requireOwner();
  const db = await getDb();
  const { day: segments = [] } = await params;
  if (segments.length > 1 || (segments[0] !== undefined && !ISO.test(segments[0])))
    notFound();
  const known = await ownerClock();
  const { clock } = known;
  const now = new Date();
  const today = logicalDay(now, clock);
  const date = segments[0] ?? today;
  // The hour the weather card speaks of: now today, midday on another day.
  const wxHour =
    date === today ? Math.floor(localParts(now, clock.timeZone).minute / 60) : 12;
  const {
    fatto: done,
    undo,
    previsto: plannedParam,
    apri: openType,
  } = await searchParams;
  const [d, weather, band] = await Promise.all([
    // everything the day is drawn from, the device's too (`day-load.ts`)
    loadDay(db, owner, {
      date,
      now,
      area,
      known,
      write: true,
      arrivedId: typeof done === "string" ? done : undefined,
      openType,
    }),
    // The weather and the air of the day where the person lives (E11), when a city is set.
    Promise.resolve(known.place).then((p) =>
      p
        ? weatherChips(p, date, today, clock.timeZone, wxHour).then((w) =>
            w ? { p, w, hour: wxHour } : null,
          )
        : null,
    ),
    area === "oggi" && date <= today ? bandUser() : null,
  ]);
  // A thing logged from ⊕: its toast on arrival, with «Annulla» of its token.
  const arrived =
    d.arrivedTitle !== null
      ? {
          text: d.arrivedTitle + " · fatto",
          undo: typeof undo === "string" ? undo : null,
        }
      : plannedParam === "1"
        ? // MOD-15: saved as «fatto» at a time or on a day after now.
          { text: "Salvato come previsto: è dopo adesso" }
        : null;
  const lists = dayLists(d, ACTS, WATER_SAY);
  const kept = Object.entries(lists).map(
    async ([name, list]) => [name, await held<unknown>(list)] as const,
  );
  // called, not mounted: what this page answers is the drawing itself, as when it stood here
  return DayDrawn({
    d,
    lists: Object.fromEntries(await Promise.all(kept)) as HeldLists,
    actions: dayActions,
    acts: ACTS,
    weather,
    arrived,
    band: band && <BandDay {...band} />,
  });
}
