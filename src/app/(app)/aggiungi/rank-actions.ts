"use server";
/**
 * ⊕'s one-tap rows (capture.md §5–§6): a planned entry of the day ticked done
 * (no second entry; «ora della spunta» as on Oggi), water added. Both close
 * the sheet on the day they were for. A tragitto along a percorso (ACT-18, BD-43) is logged
 * where he is: the day redraws under the open panel, which says it with «Annulla».
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { addDays, logicalDay } from "@/core/engines/time";
import { logTrip, readRoutes, tripEnd } from "@/core/movement/routes";
import { logActivity, readExercises } from "@/core/training";
import { addWater, changeStatus } from "../oggi/[[...day]]/actions";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const back = (day: string, today: boolean) => (today ? "/oggi" : "/oggi/" + day);

export async function tickPlanned(
  id: string,
  day: string,
  today: boolean,
): Promise<void> {
  await changeStatus(id, "done");
  // Oggi shows «… · fatto» with «Annulla» (capture.md §6).
  redirect(back(day, today) + "?fatto=" + id);
}

export async function waterNow(
  day: string,
  ml: 250 | 500,
  today: boolean,
): Promise<void> {
  await addWater(day, ml);
  redirect(back(day, today));
}

/**
 * One tap on a percorso logs its tragitto (ACT-18; BD-43: a shortcut and a span). `at`: the
 * minute it starts — the empty time of the rail the panel was opened on; none: it ends now
 * (on another day, at this same hour of it). Answers the voce's id, null when refused.
 */
export async function tripNow(
  routeId: string,
  day: string,
  at: number | null,
): Promise<string | null> {
  if (!ISO.test(day) || !UUID.test(routeId)) return null;
  if (at !== null && !(Number.isInteger(at) && at >= 0 && at < 1440)) return null;
  const owner = await requireOwner();
  const db = await getDb();
  const { clock } = await ownerClock();
  const today = logicalDay(new Date(), clock);
  const route = (await readRoutes(db, owner, addDays(today, -90))).find(
    (r) => r.id === routeId,
  );
  if (!route) return null;
  // A run along a route is an activity on that route, not a trip (TRAIN-37, ADR-0060):
  // one entry, its km from the route, its energy by ACSM like any run; never twice.
  const run =
    route.mode === "run"
      ? (await readExercises(db, owner)).find((e) =>
          ["corsa", "run"].includes(e.name.trim().toLowerCase()),
        )
      : undefined;
  const minutes = route.durationMin ?? (run ? 30 : 15);
  const end = tripEnd({ day, today, at, minutes, now: new Date(), clock });
  const id = run
    ? await logActivity(db, owner, {
        day,
        exerciseId: run.id,
        label: run.name,
        end,
        activity: { minutes, km: route.distanceKm, rpe: null },
        routeId: route.id,
      })
    : await logTrip(db, owner, route, day, end, minutes);
  revalidatePath("/", "layout");
  return id;
}

/** The same from the old Aggiungi page: logged, then back on the day it was for. */
export async function tripThenBack(
  routeId: string,
  day: string,
  today: boolean,
): Promise<void> {
  await tripNow(routeId, day, null);
  redirect(back(day, today));
}
