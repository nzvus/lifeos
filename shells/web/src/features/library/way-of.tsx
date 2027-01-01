"use client";
/**
 * Two saved meals that are one dish (MOD-21, W-159), from the open one's box, in place (rule 05),
 * with no question of what they are to each other: made alike they become one ricetta, made
 * otherwise two ricette of the dish (`joinMeal`). The join icon; one picked, the box is drawn as
 * it will be (`joined`) and the tick does it; the toast's «Annulla» puts all back (PAT-73).
 */
import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { PickInPlace, type PlanAction } from "@lifeos/kit";
import { heard, refusal, type VerbServer } from "@/features/objects/use-object-verbs";
import { food } from "@/i18n/food";
import type { LibraryRow, MealWay } from "./library";

const w = food.meal.ways;

/** A saved meal it may be joined to; one in the archive is never offered. */
type Dish = { id: string; name: string; node: ReactNode; archived?: true };

/** The letters a shut row shows of a name on the narrowest phone, beside its voto. */
const SHOWN = 14;
/**
 * A name in a list of the likely same dish, where the row would cut two alike: its first word and
 * the end that differs («Insalata… 2»), the whole name when it fits or is like no other. Pure.
 */
export function toldApart(name: string, others: readonly string[]): string {
  if (name.length <= SHOWN) return name;
  const same = (o: string) => {
    let i = 0;
    while (i < name.length && name[i]!.toLowerCase() === o[i]?.toLowerCase()) i++;
    return i;
  };
  const shared = Math.max(0, ...others.filter((o) => o !== name).map(same));
  // it differs within what is seen, or is itself the start of the others
  if (shared < SHOWN - 1 || shared === name.length) return name;
  const end = name.slice(name.lastIndexOf(" ", shared - 1) + 1 || shared);
  const first = name.split(" ")[0]!;
  return first.length + end.length + 2 < name.length ? first + "… " + end : name;
}

type Picked = Pick<Dish, "id" | "name">;
/** `ways`: its ricette, as they will be once one is picked. */
type Open = { id: string; title: string; ways: number };

/**
 * What a ricetta is made of, as said: the same foods in the same amounts, on the same marca and
 * confezione and with the same stati, one ricetta (core `sameFoods`); a rough one the same numbers and
 * weight (`sameNumbers`). Empty: nothing known, like no other.
 */
const said = ({ meal: m, values }: MealWay) =>
  (m.estimate
    ? Object.entries(values).map(String)
    : [
        ...(m.ingredients?.held ?? []).map((h) => h.id + "×" + h.k),
        ...(m.ingredients?.own ?? []).map((f) =>
          [f.key, f.quantity, f.pack?.id, f.gone, f.stati?.join("+")].join(":"),
        ),
      ]
  )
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

/**
 * The dish as it will be once `other` is in it, and the ricetta to look at: each of the other's made as
 * one of the dish's is that one (`joinMeal`). Pure.
 */
export function joined(
  r: LibraryRow,
  other: LibraryRow,
): { row: LibraryRow; on: string } {
  const mine = waysOf(r);
  const its = waysOf(other);
  const twins = its.map((x) => mine.find((y) => said(x) && said(y) === said(x)));
  const planned = true as const;
  const ways = [
    ...mine.map((x) => {
      const into = its.filter((_, i) => twins[i] === x);
      const uses = into.reduce((n, y) => n + (y.uses ?? 0), x.uses ?? 0);
      return into.length ? { ...x, planned, uses } : x;
    }),
    ...its.flatMap((x, i) => (twins[i] ? [] : [{ ...x, planned }])),
  ];
  return {
    row: { ...r, uses: r.uses + other.uses, meal: { ...r.meal!, ways } },
    on: (twins[0] ?? its[0]!).meal.id,
  };
}

export function useJoin(
  server: VerbServer,
  say: (text: string, undo?: () => unknown) => void,
) {
  const router = useRouter();
  // the box whose join is open; the meal picked, drawn in it and not joined yet
  const [open, setOpen] = useState<string | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  // the pair already sent: a second tap before the page is back would lose the first one's «Annulla»
  const sent = useRef<string | null>(null);
  const join = server.meal?.join;
  const shut = () => {
    setOpen(null);
    setPicked(null);
  };
  const doIt = async (dish: Open, other: Picked) => {
    const pair = other.id + ">" + dish.id;
    if (sent.current === pair) return;
    sent.current = pair;
    const r = await heard(join!(other.id, dish.id));
    if (!r.ok) {
      sent.current = null;
      // the name that is there already, when it is that (PA-07)
      return say((r.detail ? r.detail + " · " : "") + refusal(r.refused));
    }
    const { undo } = r;
    // drawn till the page brings it as it is: nothing jumps back in between
    say(
      r.did === "same" ? w.join.one(dish.title) : w.join.two(dish.title, dish.ways),
      undo
        ? async () => {
            shut();
            sent.current = null;
            const back = await server.revert(undo);
            router.refresh();
            return back.ok;
          }
        : undefined,
    );
    router.refresh();
  };
  const offered = (others: readonly Dish[]) =>
    others.filter((d) => !d.archived).map((d) => ({ ...d, type: "recipe" }));
  return {
    /** The meal drawn in the open box, not joined yet. */
    pickedIn: (id: string) => (open === id ? picked : null),
    /** The join icon; one picked, the tick and the cross alone. */
    actions(dish: Open, others: readonly Dish[]): PlanAction[] {
      if (!join || offered(others).length === 0) return [];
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
  };
}
