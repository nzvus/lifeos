/**
 * features/food/meal-form.ts — a meal already written as its composer's starting values (the
 * form's names, its foods under `lines`), the same for the page that opens it and the action that
 * saves it; and what of a posted composer was typed there (`mealOver`, MOD-11). Pure.
 */
import { F } from "@lifeos/kit";
import type { DayItem } from "@lifeos/core/day";
import type { RecipeChoice } from "@lifeos/core/food/choices";
import { everyWay } from "@lifeos/core/food/ways";
import { typedEstimate, type LineInput } from "@lifeos/core/food/meal";
import { formOf } from "@/features/day/entry-form";
import { saysNumber, typedOver, type Says } from "../typed-over";
import { draftLine, estimateDraft, parseLines } from "./composer";

/** Under it and a line's key, the food the line is of: "<food>" or "<food>:<product>". */
const FOOD = "food.";

export type MealForm = { lines: LineInput[]; values: Record<string, string> };

/** A logged meal: its lines each a choice of its own; one typed as an estimate opens as typed. */
export function loggedMeal(item: DayItem, timeZone: string): MealForm {
  const { role, servings } = item.values;
  const est = typedEstimate(item.values, item.lines);
  return {
    lines: (est ? [] : item.lines).map((l) => draftLine("line:" + l.id, l.quantity)),
    values: {
      ...formOf(item, timeZone),
      role: typeof role === "string" ? role : "",
      kind: item.kind.key,
      ...Object.fromEntries(
        item.lines.map((l) => [
          FOOD + "line:" + l.id,
          l.itemId ? l.itemId + (l.productId ? ":" + l.productId : "") : l.name,
        ]),
      ),
      servings: typeof servings === "string" ? F.input(Number(servings), 4) : "1",
      ...(est
        ? { estimate: "yes", estName: est.name, ...estimateDraft(est.totals) }
        : {}),
    },
  };
}

/**
 * A saved meal's foods or typed totals; `named`: under its own name (a dish keeps its own,
 * whatever its first way is called), else under none.
 */
export function savedMeal(
  dishes: RecipeChoice[],
  id: string | null,
  named: boolean,
): MealForm {
  const r = everyWay(dishes).find((x) => x.recipeId === id);
  const name = (named && (dishes.find((x) => x.recipeId === id) ?? r)?.name) || "";
  return {
    lines: (r && !r.estimate ? r.parts : []).map((p) => draftLine(p.key, p.quantity)),
    values: {
      recipeName: name,
      ...(r?.estimate ? { estimate: "yes", ...estimateDraft(r.estimate) } : {}),
    },
  };
}

/** A line to save; `at`: its place among the lines drawn, when it was drawn. */
type Kept = LineInput & { at?: number };

/**
 * The foods one by one: a quantity typed here, a food added or taken off here; the rest as now.
 * A food is told by what it is, never by its line: each save of a meal writes its lines anew.
 */
export function linesOver(
  was: MealForm,
  typed: readonly LineInput[],
  now: MealForm,
): Kept[] {
  const seen = new Map<string, number>();
  // the same food twice: the second apart
  const nth = (food: string) => {
    const n = seen.get(food) ?? 0;
    seen.set(food, n + 1);
    return food + "#" + n;
  };
  const foods = (m: MealForm) =>
    m.lines.map((l) => [nth(m.values[FOOD + l.key] ?? l.key), l] as const);
  const opened = foods(was);
  const left = [...opened];
  const here = typed.map((l, at) => {
    const i = left.findIndex(([, x]) => x.key === l.key);
    return [i < 0 ? nth(l.key) : left.splice(i, 1)[0]![0], { ...l, at }] as const;
  });
  seen.clear();
  const [before, drawn, is] = [new Map(opened), new Map(here), new Map(foods(now))];
  return [
    ...here.flatMap(([food, l]) => {
      const line = is.get(food);
      const had = before.get(food);
      if (had && amount(had) === amount(l)) return line ? [{ ...line, at: l.at }] : [];
      return [{ ...l, key: line && had ? line.key : l.key }];
    }),
    ...[...is].flatMap(([food, l]) => (before.has(food) || drawn.has(food) ? [] : [l])),
  ];
}

/** A line's amount, however it is written: g and ml, «1.000» a thousand. */
const amount = (l: LineInput) => saysNumber(l.quantity, true);

/** What a composer's field says, its numbers as the save reads them. */
const says: Says = (k, text) => {
  if (k === "lines")
    return JSON.stringify(parseLines(text).map((l) => [l.key, amount(l)]));
  return k === "servings" || k.startsWith("est.")
    ? saysNumber(text, k === "est.kcal")
    : text;
};

/** The fields that say what the meal is made of: its foods, or an estimate's totals. */
const made = (k: string) =>
  ["lines", "recipe", "estimate", "estName"].includes(k) || k.startsWith("est.");

/**
 * A composer's form as it is to be saved: what was typed on it, the rest as the meal is now. Made
 * an estimate (or of foods) elsewhere since, what it is made of is taken whole: this form's when
 * something of it was typed here, else the meal's.
 */
export function mealOver(
  prev: { values: Record<string, string>; n: number },
  typed: Record<string, string>,
  meal: MealForm & { recipe?: string },
): { form: Record<string, string>; lines: Kept[]; opened: string } {
  const now: Record<string, string> = {
    ...meal.values,
    recipe: meal.recipe ?? "",
    lines: JSON.stringify(meal.lines),
  };
  const { form, opened } = typedOver(prev, typed, now, says);
  const was = JSON.parse(opened) as Record<string, string>;
  const linesOf = (f: Record<string, string>) => parseLines(f["lines"] ?? "");
  if ((now["estimate"] ?? "") === (was["estimate"] ?? ""))
    return {
      form,
      opened,
      lines: linesOver({ lines: linesOf(was), values: was }, linesOf(typed), meal),
    };
  const mine = Object.keys(typed).some(
    (k) => made(k) && says(k, typed[k]!) !== says(k, was[k] ?? ""),
  );
  const of = mine ? typed : now;
  for (const k of Object.keys({ ...typed, ...now })) if (made(k)) form[k] = of[k] ?? "";
  return { form, opened, lines: linesOf(of).map((l, at) => (mine ? { ...l, at } : l)) };
}

/** The errors of the lines saved («line.<i>») at the lines drawn. */
export function errorsAt(
  errors: Record<string, string>,
  saved: readonly Kept[],
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(errors).map(([k, why]) => {
      const line = /^line\.(\d+)$/.exec(k);
      if (!line) return [k, why];
      const at = saved[Number(line[1])]?.at;
      return [at === undefined ? "form" : "line." + at, why];
    }),
  );
}
