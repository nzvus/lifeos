/**
 * A meal's forms (PAT-04, PAT-62; change 2026-11-07-food-meal): the composer as the editor of
 * a saved meal, new (`/cibo/pasto/nuovo`; «Parti da…» `?da=`, a copy that keeps `based_on`)
 * or its lines changed
 * (`/cibo/pasto/<id>/componi`). His foods and saved meals as choices, today's targets for the
 * meal's score, no day around it.
 */
import { F } from "@lifeos/kit";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { readMicroTargets } from "@lifeos/core/day";
import { readTargetsFor } from "@lifeos/core/energy";
import { readFoodChoices, readRecipeChoices } from "@lifeos/core/food/catalog";
import { everyWay } from "@lifeos/core/food/ways";
import type { RecipeChoice } from "@lifeos/core/food/choices";
import { Composer, type MealState } from "@/features/food/Composer";
import { addContext } from "../../../aggiungi/kinds";
import type { NewFormRender } from "./new-forms";
import { createSaved, replaceSaved } from "./recipe-actions";

/** A saved meal's foods or typed totals as the composer's starting values. */
function startFrom(r: RecipeChoice | undefined, name: string) {
  if (!r) return { lines: [], values: { recipeName: name } };
  if (r.estimate)
    return {
      lines: [],
      values: {
        recipeName: name,
        estimate: "yes",
        ...Object.fromEntries(
          Object.entries(r.estimate).map(([f, t]) => ["est." + f, F.input(Number(t), 2)]),
        ),
      },
    };
  return {
    lines: r.parts.map((p) => ({ key: p.key, quantity: F.input(Number(p.quantity), 2) })),
    values: { recipeName: name },
  };
}

async function SavedComposer({
  from,
  editing,
  backHref,
  action,
}: {
  /** The saved meal it starts from (its own, when editing). */
  from: string | null;
  /** Editing `from` itself: keeps its name; else a new meal named by the person. */
  editing: boolean;
  backHref: string;
  action: (state: MealState, data: FormData) => Promise<MealState>;
}) {
  const owner = await requireOwner();
  const db = await getDb();
  const { clock, roleBounds, today } = await addContext(db, owner, undefined);
  const [choices, targets, micros] = await Promise.all([
    readFoodChoices(db, owner, today),
    readTargetsFor(db, owner, today, today, clock),
    readMicroTargets(db, owner, today),
  ]);
  const dishes = await readRecipeChoices(db, owner, today, choices);
  const recipes = everyWay(dishes);
  const base = recipes.find((r) => r.recipeId === from);
  // a dish keeps its own name, whatever its first way is called
  const name = (dishes.find((r) => r.recipeId === from) ?? base)?.name;
  const start = startFrom(base, editing && name ? name : "");
  return (
    <Composer
      choices={choices}
      recipes={recipes}
      initialLines={start.lines}
      day={today}
      dayLabel="Oggi"
      dayNutrients={null}
      refs={{ targets, micros, weights: (await ownerClock()).weights }}
      roleBounds={roleBounds}
      initial={start.values}
      backLabel={editing ? (name ?? "Pasto") : "Pasti salvati"}
      backHref={backHref}
      action={action}
      saved={{ name: start.values.recipeName }}
    />
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LIST = "/cibo/elenco?vista=pasti";

/**
 * `/cibo/pasto/nuovo`: «+ Nuovo pasto», «Parti da…» (`?da=`). No «Variante» any more (his §333,
 * R-333): another way to make it is a ricetta, made in its box (MOD-21).
 */
export const newRecipe: NewFormRender = (_back, q) => {
  const from = q["da"] && UUID.test(q["da"]) ? q["da"] : null;
  return (
    <SavedComposer
      from={from}
      editing={false}
      backHref={from ? "/cibo/pasto/" + from : LIST}
      action={createSaved.bind(null, from)}
    />
  );
};

/** `/cibo/pasto/<id>/componi`: its name and lines (or totals) composed again (PAT-62). */
export const composeRecipe = (id: string) => (
  <SavedComposer
    from={id}
    editing
    backHref={"/cibo/pasto/" + id}
    action={replaceSaved.bind(null, id)}
  />
);
