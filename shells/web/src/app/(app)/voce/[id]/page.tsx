/**
 * A logged entry opened from Today's «›» (`/voce/<id>`): a meal in its
 * composer with its own lines, a plain kind in its sheet, both filled with
 * what was logged. The other kinds' editors (a session, a movement) come
 * with their slices.
 */
import { notFound } from "next/navigation";
import { F } from "@lifeos/kit";
import { ownerClock } from "@/app/_server/clock";
import { toItsDay } from "@/app/_server/gone";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { dayMinute, loadDay, readPersonTargets } from "@lifeos/core/day";
import { readTargetsFor } from "@lifeos/core/energy";
import { readEntry } from "@lifeos/core/entries";
import {
  readFoodChoices,
  readFoodEstimates,
  readRecipeChoices,
} from "@lifeos/core/food/catalog";
import { everyWay } from "@lifeos/core/food/ways";
import { lineChoices } from "@lifeos/core/food/choices";
import { EntrySheet } from "@/features/day/EntrySheet";
import { entryForm, formOf } from "@/features/day/entry-form";
import { foodIds } from "@lifeos/core/day/food-ids";
import { presentDay } from "@/features/day/nutrients";
import { Composer } from "@/features/food/Composer";
import { loggedMeal } from "@/features/food/meal-form";
import { addContext } from "../../aggiungi/kinds";
import { isEaten } from "@lifeos/core/kinds";
import { updateMeal, updateSheet } from "./actions";
import { changeMovement, removeMovement } from "../../aggiungi/spesa/actions";
import { readCategories } from "@lifeos/core/money";
import { MovementForm } from "@/features/money/MovementForm";
import { movementForm } from "@/features/money/movement-form";
import { categoryOptions } from "@/features/money/options";
import { UUID } from "@lifeos/core/shapes";

export default async function EntryEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const owner = await requireOwner();
  const db = await getDb();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const item = await readEntry(db, owner, id);
  if (!item) return toItsDay(db, owner, id);
  const ctx = await addContext(db, owner, item.day);
  const dayHref = item.day === ctx.today ? "/oggi" : "/oggi/" + item.day;
  const dayLabel = item.day === ctx.today ? "Oggi" : F.Day(item.day);

  if (isEaten(item.kind.key)) {
    const [choices, dayData, targets, { micros, alcoholLine }] = await Promise.all([
      readFoodChoices(db, owner, ctx.today),
      loadDay(db, owner, item.day, ctx),
      readTargetsFor(db, owner, item.day, ctx.today, ctx.clock),
      readPersonTargets(db, owner, item.day),
    ]);
    // The day without this meal, so the preview adds it once.
    const others = {
      ...dayData,
      timed: dayData.timed.filter((i) => i.id !== id),
      untimed: dayData.untimed.filter((i) => i.id !== id),
    };
    // by the page's choices, as the day reads them (ADR-0068): the same numbers in both places
    const kinds = await readFoodEstimates(db, owner, foodIds(dayData), choices);
    const recipes = everyWay(await readRecipeChoices(db, owner, ctx.today, choices));
    const meal = loggedMeal(item, ctx.clock.timeZone);
    return (
      <Composer
        when={{
          today: ctx.today,
          clock: ctx.clock,
          slackMin: ctx.timing.slackMin,
          planned: item.status === "planned",
        }}
        choices={choices}
        recipes={recipes}
        initialRecipe={item.item?.id ?? ""}
        extraChoices={lineChoices(item.lines, kinds)}
        initialLines={meal.lines}
        title="Modifica pasto"
        repeatHref={"/aggiungi/pasto?da=" + id}
        backLabel={dayLabel}
        day={item.day}
        dayLabel={dayLabel}
        dayNutrients={
          presentDay(others, targets, kinds, micros, null, false, alcoholLine)
            ?.nutrients ?? null
        }
        refs={{ targets, micros, weights: (await ownerClock()).weights }}
        roleBounds={ctx.roleBounds}
        initial={meal.values}
        backHref={dayHref}
        action={updateMeal.bind(null, id)}
      />
    );
  }

  // A movement opens its own form (V-11), with what it holds and «Elimina».
  if (item.kind.key === "movement" && item.money) {
    return (
      <MovementForm
        categories={categoryOptions(
          await readCategories(db, owner, item.money.categoryId),
        )}
        initial={{
          day: item.day,
          ...movementForm(item, item.money, ctx.clock.timeZone),
        }}
        backHref={dayHref}
        backLabel={dayLabel}
        action={changeMovement.bind(null, id)}
        remove={removeMovement.bind(null, id, item.day)}
      />
    );
  }
  const kind = ctx.kinds.find((k) => k.key === item.kind.key);
  if (!kind) notFound();
  return (
    <EntrySheet
      form={entryForm(kind)}
      day={item.day}
      dayLabel={dayLabel}
      initial={formOf(item, ctx.clock.timeZone)}
      closeHref={dayHref}
      action={updateSheet.bind(null, id)}
      boundaryMin={ctx.clock.boundaryMin}
      nowMin={item.day === ctx.today ? dayMinute(new Date(), item.day, ctx.clock) : null}
    />
  );
}
