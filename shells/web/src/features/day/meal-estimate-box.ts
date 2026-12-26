/**
 * features/day/meal-estimate-box.ts — a stima's box on the day (FD-92, W-56): what a hold types there — its
 * name on the title, every measure, limit, kind and micro, its price — each its one line's. Pure.
 */
import { F, MACRO_KINDS, WORDS, type NutrientsData } from "@lifeos/kit";
import { GRAMS_FIELD, mealEstimateMax } from "@lifeos/core/food/meal-estimate";
import { numberSources } from "@/features/box/number-source";
import { typedField } from "@/features/box/typed-field";
import { weightFact } from "@/features/box/weight-fact";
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
};
/** A kind's, from its cell's key («kind:fiber:pectin» → «Pectine»). */
const kindWord = (key: string): string | undefined => {
  const [, macro, kind] = key.split(":");
  const word = MACRO_KINDS[macro as keyof typeof MACRO_KINDS]?.find(
    ([k]) => k === kind,
  )?.[1];
  return word && word[0]!.toUpperCase() + word.slice(1);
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
  const onRename =
    onChoice && ((name: string) => onChoice("stima:name", food.make.mealName, name));
  // foods in a rough food's place, or beside it: its name is still typed (W-56)
  if (lines.length !== 1 || !line?.edit?.mealEstimate)
    return entry.details?.named && onRename ? { onRename } : undefined;
  // what the box shows is for all its porzioni: core divides it (estimates-3)
  const { servings } = line.edit;
  const type = (field: string, label: string, n: number, unit: string, per = 1) => {
    // over what one field holds: refused with the bound, for the porzioni shown
    const most = mealEstimateMax(field) * servings;
    return n > most
      ? Promise.resolve(WORDS.form.between("0", F.num(most / per, unit)))
      : onField!("stima:" + field, label, n);
  };
  // where each number comes from, said in its open tile (MOD-12)
  const source = numberSources(
    entry.l0?.sources,
    onChoice &&
      ((field, to) => onChoice("stima:source:" + field, food.brands.source.label, to)),
  );
  const euros = line.cents === undefined ? NaN : line.cents / 100;
  return {
    ...(onRename ? { onRename } : {}),
    ...(source ? { source } : {}),
    ...(onField
      ? {
          asks: true,
          save: (key: string, n: number) => {
            const field = typedField(key);
            // sodium is read from the salt (Q-550 (a))
            if (field === "na") return Promise.resolve(food.brands.sodium);
            const micro = entry.l0?.micros?.groups
              .flatMap((g) => g.items)
              .find((x) => x.key === field);
            const word = ESTIMATE_WORDS[field] ?? micro?.name ?? kindWord(key) ?? field;
            return type(field, word, n, field === "kcal" ? field : (micro?.unit ?? "g"));
          },
          weight: weightFact(entry.details?.grams ?? null, (n) =>
            type(GRAMS_FIELD, food.brands.facts.weight, n, "g"),
          ),
          price: {
            v: Number.isNaN(euros) ? "+ €" : F.num(euros, "€"),
            w: "",
            edit: {
              value: euros,
              asks: Number.isNaN(euros),
              label: common.doors.cost,
              save: (n: number) => type("cents", common.doors.cost, n * 100, "€", 100),
            },
          },
        }
      : {}),
  };
}
