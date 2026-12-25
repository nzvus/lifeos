/**
 * The meal composer (V-04) for a day: `/aggiungi/pasto?giorno=…`, starting
 * from a saved meal (`&pasto=`), a logged one (`&da=`) or one food (`&cibo=`,
 * from ⊕'s search: at the quantity of its last time). The
 * server reads the person's foods as choices, the day as it is (its
 * Nutrients against the targets in force) and the role bounds; the client
 * composes and posts to `saveMeal`.
 */
import { F } from "@lifeos/kit";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { loadDay, readMicroTargets } from "@lifeos/core/day";
import { readTargetsFor } from "@lifeos/core/energy";
import { localParts } from "@lifeos/core/engines/time";
import {
  readFoodChoices,
  readFoodEstimates,
  readRecipeChoices,
} from "@lifeos/core/food/catalog";
import { everyWay } from "@lifeos/core/food/ways";
import { foodIds } from "@lifeos/core/day/food-ids";
import { presentDay } from "@/features/day/nutrients";
import { Composer } from "@/features/food/Composer";
import { readEntry } from "@lifeos/core/entries";
import { typedEstimate } from "@lifeos/core/food/meal";
import { repeatLines } from "@/features/food/composer";
import { addContext } from "../kinds";
import { usualQty } from "@lifeos/core/food/choices";
import { saveMeal } from "./actions";
import { UUID } from "@lifeos/core/shapes";

const ROLES = new Set(["breakfast", "lunch", "snack", "dinner"]);

export default async function MealPage({
  searchParams,
}: {
  searchParams: Promise<{
    giorno?: string | string[];
    pasto?: string | string[];
    da?: string | string[];
    /** From the Piano on Today (a blocco's time) or a meal group: its role and time. */
    ruolo?: string | string[];
    ora?: string | string[];
    cibo?: string | string[];
    /** From ⊕'s switch: planned, or done earlier (the time to say). */
    stato?: string | string[];
    /** «assunzione»: coffee, creatine, a supplement, not a meal (capture.md §4). */
    per?: string | string[];
  }>;
}) {
  const owner = await requireOwner();
  const db = await getDb();
  const {
    giorno: dayParam,
    pasto: meal,
    da,
    ruolo,
    ora: hour,
    cibo: food,
    stato: prep,
    per,
  } = await searchParams;
  const when = prep === "previsto" || prep === "prima" ? prep : null;
  const { clock, roleBounds, timing, day, today } = await addContext(db, owner, dayParam);
  const [choices, dayData, targets, micros] = await Promise.all([
    readFoodChoices(db, owner, today),
    loadDay(db, owner, day, { clock, roleBounds, timing }),
    readTargetsFor(db, owner, day, today, clock),
    readMicroTargets(db, owner, day),
  ]);
  const whole = presentDay(
    dayData,
    targets,
    await readFoodEstimates(db, owner, foodIds(dayData), choices),
    micros,
  );
  const recipes = everyWay(await readRecipeChoices(db, owner, today, choices));
  // `?pasto=<recipe>` (a saved meal's «Registra»): the composer starts with its foods.
  const from = recipes.find((r) => r.recipeId === meal);
  // `?da=<entry>` (a logged meal's «Registra di nuovo»): its foods at today's values.
  const again =
    !from && typeof da === "string" && UUID.test(da)
      ? await readEntry(db, owner, da)
      : null;
  const typed =
    again?.kind.key === "meal" ? typedEstimate(again.values, again.lines) : null;
  const repeat =
    again?.kind.key === "meal" && !typed
      ? repeatLines(again.lines, new Set(choices.map((c) => c.key)))
      : null;
  // `?cibo=<food>` (⊕'s search): the composer starts with that food.
  const one = !from && !again ? choices.find((c) => c.key === food) : undefined;
  const asked = typeof ruolo === "string" && ROLES.has(ruolo) ? ruolo : null;
  // «Registra di nuovo» keeps a chosen role; one taken from the time follows the new time.
  const role =
    (again?.values["roleSource"] === "auto" ? undefined : again?.values["role"]) ?? asked;
  const at = typeof hour === "string" && /^\d{2}:\d{2}$/.test(hour) ? hour : null;
  const now = F.time(localParts(new Date(), clock.timeZone).minute);
  return (
    <Composer
      when={{ today, clock, slackMin: timing.slackMin }}
      choices={choices}
      recipes={recipes}
      {...(from?.estimate
        ? { initialRecipe: from.recipeId }
        : from
          ? {
              initialRecipe: from.recipeId,
              initialLines: from.parts.map((p) => ({
                key: p.key,
                quantity: F.input(Number(p.quantity), 2),
              })),
            }
          : one
            ? {
                initialLines: [
                  {
                    key: one.key,
                    // his usual (MOD-51): his own, else the median of his last 8
                    quantity: usualQty(one) ? F.input(usualQty(one)!.value, 2) : "100",
                  },
                ],
              }
            : repeat
              ? {
                  initialLines: repeat.lines,
                  ...(again?.item ? { initialRecipe: again.item.id } : {}),
                }
              : typed && again?.item
                ? { initialRecipe: again.item.id }
                : {})}
      day={day}
      dayLabel={day === today ? "Oggi" : F.Day(day)}
      dayNutrients={whole?.nutrients ?? null}
      refs={{ targets, micros, weights: (await ownerClock()).weights }}
      roleBounds={roleBounds}
      initial={{
        // A blocco still to come is planned at its time; else now, eaten.
        status:
          when === "previsto" ||
          (when === null && (day > today || (at !== null && day === today && at > now)))
            ? "planned"
            : "done",
        ...(at !== null
          ? { start: at }
          : day === today && when === null
            ? { start: now }
            : {}),
        ...(per === "assunzione"
          ? { kind: "intake" }
          : typeof role === "string"
            ? { role }
            : {}),
        ...(typeof again?.values["servings"] === "string"
          ? { servings: F.input(Number(again.values["servings"]), 2) }
          : {}),
        ...(from?.estimate
          ? {
              estimate: "yes",
              estName: from.name,
              ...Object.fromEntries(
                Object.entries(from.estimate).map(([f, t]) => [
                  "est." + f,
                  F.input(Number(t), 2),
                ]),
              ),
            }
          : {}),
        ...(typed
          ? {
              estimate: "yes",
              estName: typed.name,
              ...Object.fromEntries(
                Object.entries(typed.totals).map(([f, t]) => [
                  "est." + f,
                  F.input(Number(t), 2),
                ]),
              ),
            }
          : {}),
      }}
      backHref={`/oggi/${day}`}
      action={saveMeal}
    />
  );
}
