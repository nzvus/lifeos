/**
 * features/day/meal-estimate-box.ts — a stima's box on the day (FD-92, W-56): what a hold types there — its
 * name on the title, every measure, limit, kind and micro, its price — each its one line's. Pure.
 */
import { F, type NutrientsData } from "@lifeos/kit";
import { typedField } from "@/features/box/typed-field";
import { common } from "@/i18n/common";
import { food } from "@/i18n/food";
import type { Details } from "./details";

/** An estimate's measures, as its toast names them (Q-277 (a)). */
const ESTIMATE_WORDS: Record<string, string> = {
  kcal: "Kcal",
  protein: "Proteine",
  carbs: "Carboidrati",
  fat: "Grassi",
  fibre: "Fibre",
  salt: "Sale",
  sugars: "Zuccheri",
  saturatedFat: "Saturi",
  carbs_free: "Zuccheri liberi",
};

type Save<T> = (field: string, label: string, value: T) => Promise<string | null>;

/** Undefined where the voce is not one line with no food; the numbers only once the day saves them. */
export function mealEstimateBox(
  entry: { details?: Details | null; l0?: NutrientsData | null },
  onField?: Save<number>,
  onChoice?: Save<string | boolean | null>,
) {
  const lines = entry.details?.lines ?? [];
  const [line] = lines;
  if (lines.length !== 1 || !line?.edit?.mealEstimate) return undefined;
  // what the box shows is for its porzioni, what the line holds for one
  const type = (field: string, label: string, n: number) =>
    onField!("stima:" + field, label, n / (line.edit?.servings || 1));
  const euros = line.cents === undefined ? NaN : line.cents / 100;
  return {
    ...(onChoice
      ? {
          onRename: (name: string) => onChoice("stima:name", food.make.mealName, name),
        }
      : {}),
    ...(onField
      ? {
          asks: true,
          save: (key: string, n: number) => {
            const field = typedField(key);
            // sodium is read from the salt (Q-550 (a))
            if (field === "na") return Promise.resolve(food.brands.sodium);
            const micro = entry.l0?.micros?.groups
              .flatMap((g) => g.items)
              .find((x) => x.key === field)?.name;
            const word = ESTIMATE_WORDS[field] ?? micro ?? common.slots["estimate"]!;
            return type(field, word, n);
          },
          price: {
            v: Number.isNaN(euros) ? "+ €" : F.num(euros, "€"),
            w: "",
            edit: {
              value: euros,
              asks: Number.isNaN(euros),
              label: common.doors.cost,
              save: (n: number) => type("cents", common.doors.cost, n * 100),
            },
          },
        }
      : {}),
  };
}
