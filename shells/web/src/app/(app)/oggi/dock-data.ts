/**
 * What the day's dock holds (PAT-99; change 2026-11-29-movimento): his pins first, then the
 * «assunzioni» taken most in 28 days, the steps, the water. What is done for the day leaves
 * the row in the loader (`dockLeft`). Read by the server's page and the device (`day-load.ts`);
 * the add's actions are the page's.
 */
import { DOCK_STEPS, dockRow } from "@lifeos/core/account/dock";
import type { UserKindRow } from "@lifeos/core/kinds";
import type { Db } from "@lifeos/core/db/db";
import { addDays, type IsoDate } from "@lifeos/core/engines/time";
import { readIntakeDays } from "@lifeos/core/food/catalog";
import type { FoodChoice } from "@lifeos/core/food/choices";
import type { Owner } from "@lifeos/core/identity/owner";
import { isLine } from "@lifeos/core/things";
import { doseWords } from "@/features/day/intake-words";
import { readAddThings, type Known } from "./add-things";
import type { MealRefs } from "./elenco/meal-box";

export async function readDayDock(
  db: Db,
  owner: Owner,
  at: {
    today: IsoDate;
    /** The day shown: the add logs on it. */
    date: IsoDate;
    food: boolean;
    area: string | undefined;
    choices: FoodChoice[];
    /** What the day judges its lines with: the add's rows judged the same (Q-291 (a)). */
    judge?: MealRefs;
    /** The clock row the page read (`readClock`): his dock, his rules; no read of its own (5e). */
    known: Known;
    now: Date;
    /** His kinds as the page's week read them (`readWaterWeek`): not read again (5e). */
    kinds?: readonly UserKindRow[] | undefined;
  },
) {
  const { today, date, food, area, choices, judge } = at;
  // the day is today or before: a future day has no dock
  const past = date <= today;
  // «Al volo» (FOOD-44): his most used «assunzioni», one tap each, on Today and Food.
  const intakeDays =
    food && past ? await readIntakeDays(db, owner, addDays(today, -28)) : null;
  const taken = intakeDays && new Map<string, number>();
  for (const d of intakeDays ?? [])
    taken!.set(d.itemId, (taken!.get(d.itemId) ?? 0) + d.n);
  const dock = past && (food || area === "corpo") ? at.known.dock : null;
  const pins = dock?.pins ?? [];
  const intakes =
    taken && (taken.size > 0 || pins.length > 0)
      ? choices
          .filter((c) => c.intake && c.foodId)
          .map((c) => ({
            foodId: c.foodId!,
            name: c.name,
            dose: doseWords(c.intake!.dose, c.unit, c.intake!.doseName),
            ...(c.drawing ? { of: c.drawing } : {}),
          }))
          .sort((a, b) => a.name.localeCompare(b.name, "it"))
      : [];
  const guesses = intakes
    .filter((c) => taken!.has(c.foodId))
    .sort((a, b) => taken!.get(b.foodId)! - taken!.get(a.foodId)!)
    .map((c) => c.foodId);
  const whole = dockRow(
    pins,
    guesses,
    new Set(intakes.map((c) => c.foodId)),
    dock?.off ?? [],
    // an area's Diario holds its own things only: the steps are not Food's
  ).filter((id) => id !== DOCK_STEPS || area !== "cibo");
  // the add, the dock open (PAT-99, Q-265 (a)): its things come with the page
  const adds = {
    ...(await readAddThings(db, owner, date, choices, dock?.pins ?? [], judge, {
      kinds: at.kinds,
      known: at.known,
      now: at.now,
    })),
    day: date,
  };
  // the foods an entry's open box adds from (his §261): the add's own rows (PAT-109, S5)
  const foods = adds.things.filter(isLine);
  return { dock, intakeDays, intakes, whole, adds, cibi: foods };
}
