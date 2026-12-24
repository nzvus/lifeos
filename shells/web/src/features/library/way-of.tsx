"use client";
/**
 * Two saved meals that are one dish (MOD-21, W-159; change 2026-12-24-recipe-rough), from the open
 * one's box, in place (rule 05), with no question of what they are to each other: made alike they
 * become one ricetta, made otherwise two ricette of the dish (`joinMeal`).
 * R1: the join icon; one picked, the box is drawn as it will be (`joined`), the tick does it.
 * R2: «+» at the head of the dish's ricette, as a food's brands: his own meals, or a new name.
 * Either way the toast's «Annulla» puts all back (PAT-73).
 */
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AddTile, PickInPlace, WORDS, type PlanAction } from "@lifeos/kit";
import { refusal, type VerbServer } from "@/features/objects/use-object-verbs";
import type { RoughLook } from "@/features/box/rough-look";
import { food } from "@/i18n/food";
import type { LibraryRow, MealWay } from "./library";

const w = food.meal.ways;

/** A saved meal it may be joined to; one in the archive is never offered. */
type Dish = { id: string; name: string; node: ReactNode; ways: number; archived?: true };

type Picked = Pick<Dish, "id" | "name" | "ways">;
type Open = { id: string; title: string; ways: number };

/** A meal's own lines as said: the same foods in the same amounts, one ricetta. */
const said = (m: MealWay["meal"]) =>
  [
    ...(m.ingredients?.held ?? []).map((h) => h.id + "×" + h.k),
    ...(m.ingredients?.own ?? []).map((f) => f.key + ":" + f.quantity),
  ]
    .sort()
    .join("|");

/** A row's ricette; a dish made one way, itself. */
export const waysOf = (r: LibraryRow): MealWay[] =>
  r.meal!.ways ?? [
    {
      name: r.name,
      values: r.values,
      ...(r.score ? { score: r.score } : {}),
      ...(r.unscored ? { unscored: r.unscored } : {}),
      meal: r.meal!,
      uses: r.uses,
    },
  ];

/** The share of their foods two meals have in common, 0 to 1: the likely ricette of one dish. */
export function likeness(a: LibraryRow, b: LibraryRow): number {
  const foods = (r: LibraryRow) =>
    new Set(
      r.meal
        ? waysOf(r).flatMap(
            (x) => x.meal.ingredients?.own.map((f) => f.key.split(":")[0]!) ?? [],
          )
        : [],
    );
  const [x, y] = [foods(a), foods(b)];
  const both = [...x].filter((f) => y.has(f)).length;
  return both ? both / (x.size + y.size - both) : 0;
}

/** The dish as it will be once `other` is in it, and the ricetta to look at. Pure. */
export function joined(
  r: LibraryRow,
  other: LibraryRow,
): { row: LibraryRow; on: string } {
  const mine = waysOf(r);
  const its = waysOf(other);
  const twin =
    its.length === 1 ? mine.find((x) => said(x.meal) === said(its[0]!.meal)) : undefined;
  const ways = twin
    ? mine.map((x) =>
        x === twin
          ? { ...x, planned: true as const, uses: (x.uses ?? 0) + other.uses }
          : x,
      )
    : [...mine, ...its.map((x) => ({ ...x, planned: true as const }))];
  return {
    row: { ...r, uses: r.uses + other.uses, meal: { ...r.meal!, ways } },
    on: twin ? twin.meal.id : its[0]!.meal.id,
  };
}

export function useJoin(
  server: VerbServer,
  say: (text: string, undo?: () => void) => void,
  look: RoughLook["r"],
) {
  const router = useRouter();
  // the box whose join is open; the meal picked, drawn in it and not joined yet
  const [open, setOpen] = useState<string | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [busy, setBusy] = useState(false);
  const join = server.meal?.join;
  const shut = () => {
    setOpen(null);
    setPicked(null);
  };
  const doIt = async (dish: Open, other: Picked) => {
    setBusy(true);
    const r = await join!(other.id, dish.id);
    setBusy(false);
    if (!r.ok) return say(refusal(r.refused));
    const { undo } = r;
    // drawn till the page brings it as it is: nothing jumps back in between
    if (look === "r2") shut();
    say(
      r.did === "same"
        ? w.join.one(dish.title)
        : w.join.two(dish.title, dish.ways + other.ways),
      undo
        ? () => {
            shut();
            void server.revert(undo).then(() => router.refresh());
          }
        : undefined,
    );
    router.refresh();
  };
  const offered = (others: readonly Dish[]) =>
    others.filter((d) => !d.archived).map((d) => ({ ...d, type: "recipe" }));
  const toggle = (id: string) => {
    setPicked(null);
    setOpen((at) => (at === id ? null : id));
  };
  return {
    /** The meal drawn in the open box, not joined yet (R1). */
    pickedIn: (id: string) => (open === id ? picked : null),
    /** R1: the join icon; one picked, the tick and the cross alone. */
    actions(dish: Open, others: readonly Dish[]): PlanAction[] {
      if (!join || look !== "r1" || offered(others).length === 0) return [];
      // joined, it is no meal of its own any more: the box is itself again
      const there = !!picked && others.some((o) => o.id === picked.id);
      const on = open === dish.id && (!picked || there);
      if (on && picked)
        return [
          {
            key: "join",
            label: w.join.do,
            icon: "done",
            pressed: true,
            disabled: busy,
            onClick: () => void doIt(dish, picked),
          },
          { key: "leave", label: w.join.leave, icon: "close", onClick: shut },
        ];
      return [
        {
          key: "join",
          label: w.join.key,
          icon: "merge",
          pressed: on,
          onClick: () => {
            setPicked(null);
            setOpen(on ? null : dish.id);
          },
          ...(on
            ? {
                opened: (
                  <PickInPlace
                    candidates={offered(others)}
                    add={w.join.key}
                    search={w.join.find}
                    onPick={setPicked}
                    onClose={shut}
                  />
                ),
              }
            : {}),
        },
      ];
    },
    /** R2: «+» on the dish's ricette: one of his meals moves in, or a new one is made. */
    find(
      dish: Open,
      others: readonly Dish[],
      onMake: (name: string) => Promise<string | null>,
      came: (id: string) => void,
    ) {
      if (!join || look !== "r2") return undefined;
      return {
        open: open === dish.id,
        onToggle: () => toggle(dish.id),
        node: (
          <AddTile
            results={offered(others)}
            busy={busy}
            onPick={(d) => {
              came(d.id);
              void doIt(dish, d);
            }}
            onMake={async (name) => {
              const no = await onMake(name);
              if (no === null) shut();
              return no;
            }}
            onClose={shut}
            words={{
              add: w.add,
              search: w.join.find,
              name: w.name,
              close: WORDS.close,
              none: WORDS.noMatch,
            }}
          />
        ),
      };
    },
  };
}
