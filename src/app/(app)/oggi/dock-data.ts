/**
 * What the day's dock holds (PAT-99; change 2026-11-29-movimento): his pins first, then the
 * «assunzioni» taken most in 28 days, the passi, the water. What is done for the day leaves
 * the row in the page (`dockLeft`). Server only.
 */
import { DOCK_STEPS, dockRow, readDock } from "@/core/account/dock";
import type { Db } from "@/core/db/db";
import { addDays, type IsoDate } from "@/core/engines/time";
import { readIntakeDays } from "@/core/food/catalog";
import type { FoodChoice } from "@/core/food/choices";
import type { Owner } from "@/core/identity/owner";
import { doseWords } from "@/features/day/intake-words";

export async function readDayDock(
  db: Db,
  owner: Owner,
  at: {
    today: IsoDate;
    /** The day is today or before: a future day has no dock. */
    past: boolean;
    food: boolean;
    area: string | undefined;
    choices: FoodChoice[];
  },
) {
  const { today, past, food, area, choices } = at;
  // «Al volo» (FOOD-44): his most used «assunzioni», one tap each, on Oggi and Cibo.
  const intakeDays =
    food && past ? await readIntakeDays(db, owner, addDays(today, -28)) : null;
  const taken = intakeDays && new Map<string, number>();
  for (const d of intakeDays ?? [])
    taken!.set(d.itemId, (taken!.get(d.itemId) ?? 0) + d.n);
  const dock = past && (food || area === "corpo") ? await readDock(db, owner) : null;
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
    // an area's Diario holds its own things only: the passi are not Cibo's
  ).filter((id) => id !== DOCK_STEPS || area !== "cibo");
  return { dock, intakeDays, intakes, whole };
}
