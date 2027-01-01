"use client";
/**
 * A pasto's box drawn as the ingrediente it would make (Q-693 (a), PAT-73's way: seen before it is
 * written): its cooked weight typed, and 100 g of it at each figure, hatched till the tick does it.
 * «—» while the weight cannot hold the dish, and for what its foods do not all say (FD-06).
 */
import { useEffect, useRef, useState } from "react";
import {
  energyStrip,
  F,
  PlanBox,
  SHUT_ROW,
  typedNumber,
  WORDS,
  type Fact,
  type NutrientsData,
} from "@lifeos/kit";
import { per100Of, weighs, type Pot } from "@lifeos/core/food/cooked";
import { planBox } from "@/features/box/plan";
import { boxNutrients } from "@/features/food/composer";
import { heard, type Answer } from "@/features/objects/use-object-verbs";
import { cook as DISH } from "@/i18n/cook";
import { food } from "@/i18n/food";
import { objects } from "@/i18n/objects";
import type { MealInBox } from "./library";
import { mealFoods } from "./MealIngredients";

const W = food.brands.facts;

/** 100 g of the dish, its micros left to the box it makes: here they would push the field down. */
function shown(pot: Pot, grams: number): NutrientsData {
  const { sums, kinds } = per100Of(pot, grams);
  const known = { protein: {}, carbs: {}, fat: {}, fibre: {}, ...kinds };
  return unsaid(boxNutrients(sums, known), sums);
}
/** A macro no one says is «—», never 0. */
const unsaid = (d: NutrientsData, sums: Record<string, number>): NutrientsData => ({
  ...d,
  macros: d.macros.map((m) =>
    sums[m.key === "fiber" ? "fibre" : m.key] === undefined
      ? { key: m.key, v: 0, unknown: true }
      : m,
  ),
});

export default function CookedBox({
  name,
  foods,
  pot: read,
  make,
  say,
  told,
  onClose,
}: {
  /** The ingrediente's name: the pasto's. */
  name: string;
  foods: MealInBox["ingredients"];
  /** What the whole dish holds. */
  pot: () => Promise<Pot | null>;
  make: (grams: number) => Promise<Answer>;
  say: (text: string) => void;
  told: (text: string, token: string | null) => void;
  onClose: () => void;
}) {
  const [pot, setPot] = useState<Pot | null>(null);
  const [typed, setTyped] = useState<number | null>(null);
  // the one the field was left with: what its tile says
  const [kept, setKept] = useState<number | null>(null);
  // one tick, one ingrediente: a second tap waits for the first's answer
  const sent = useRef(false);
  useEffect(() => {
    let here = true;
    const leave = (why: string) => {
      if (!here) return;
      say(why);
      onClose();
    };
    read().then(
      (p) => (p ? here && setPot(p) : leave(W.notTurned.gone)),
      () => leave(WORDS.form.failed),
    );
    return () => {
      here = false;
    };
    // read once, as it opens
  }, []);
  const grams = pot && weighs(pot, typed) ? typed : null;
  const data = pot && grams ? shown(pot, grams) : null;
  const cents = pot && grams ? per100Of(pot, grams).sums["cents"] : undefined;
  const kcal = data?.kcal?.v;
  const raw =
    pot?.raw ?? (foods ? mealFoods(foods).reduce((n, f) => n + f.quantity, 0) : null);
  const facts: Fact[] = [
    {
      key: "usual:cooked",
      label: DISH.weight,
      // while it is typed, its hidden text keeps the field one width, four figures wide
      shown: kept ? F.num(kept, "g") : "0000",
      ...(raw === null ? {} : { note: DISH.raw(F.num(raw, "g")) }),
      edit: {
        value: NaN,
        digits: 0,
        grouped: true,
        open: true,
        save: async (n) => (setTyped(n), setKept(n), null),
      },
    },
    {
      key: "price",
      label: W.price,
      shown: cents === undefined ? "—" : F.num(cents / 10, "€"),
    },
  ];
  const doIt = async () => {
    if (sent.current || !grams) return;
    sent.current = true;
    const r = await heard(make(grams));
    sent.current = false;
    if (!r.ok) return say(r.refused === "lost" ? objects.refused.lost : r.refused);
    told(name + W.turned.food, r.undo);
    onClose();
  };
  return (
    <div
      // each figure as it is typed, not once the field is left
      onInput={(e) => setTyped(typedNumber((e.target as HTMLInputElement).value, true))}
    >
      <PlanBox
        {...SHUT_ROW}
        startOpen
        entry={{
          ...{ fam: "food", kind: "ingredient", of: {}, title: name, planned: true },
          value: kcal === undefined ? "—" : F.num(Math.round(kcal), "kcal") + "/100",
          ...(data ? { strip: energyStrip(data) } : {}),
        }}
        {...planBox("food", {
          misure: { slot: "nutrients", nutrients: data ?? unsaid(boxNutrients({}), {}) },
          facts: facts.map((f) => ({ ...f, slot: f.key.split(":")[0]! })),
        })}
        factsLabel={W.row}
        actions={[
          ...(grams
            ? [
                {
                  ...{ key: "do", label: DISH.make, icon: "done" as const },
                  ...{ pressed: true, onClick: () => void doIt() },
                },
              ]
            : []),
          {
            key: "leave",
            label: food.meal.ways.join.leave,
            icon: "close",
            onClick: onClose,
          },
        ]}
      />
    </div>
  );
}
