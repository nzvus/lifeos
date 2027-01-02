"use client";
/**
 * A cooked dish as an ingrediente, in the Library (Q-693 (a)): the key in a pasto's box, that redraws it
 * (`CookedBox`, its script only at that tap), and the two tiles of the ingrediente it makes, its ricetta
 * and its cooked weight, which typed again works it out anew (Q-691 (a)).
 */
import { lazy, startTransition, useState } from "react";
import { F, WORDS, type Fact, type PlanAction } from "@lifeos/kit";
import { askOnce, type Lost } from "@/features/day/ask-once";
import type { useObjectVerbs, VerbServer } from "@/features/objects/use-object-verbs";
import { cook as W } from "@/i18n/cook";
import type { LibraryRow, MealInBox } from "./library";
import { heldAs } from "./ways";

const loadBox = () => import("./CookedBox");
const CookedBox = lazy(loadBox);

/** By thing: the weights sent whose answer never came. */
const lost = new Map<string, { lost: Lost }>();

export function useCook(server: VerbServer, verbs: ReturnType<typeof useObjectVerbs>) {
  // the ricetta drawn as an ingrediente; left or made, the one whose box opens again
  const [on, setOn] = useState<string>();
  const [back, setBack] = useState<string>();
  const cook = server.meal?.cook;
  /** Sent, and sent again after a lost answer, as one (ADR-0070); a no in the person's words. */
  const send = async (id: string, grams: number, again: boolean) => {
    let no = "";
    const done = await askOnce(lost, id, { lost: [] }, String(grams), async (by) => {
      const r = await cook!.make(id, grams, again, by);
      if (!r.ok) no = r.refused;
      return r.ok ? r : null;
    });
    return done ?? { ok: false as const, refused: no };
  };
  return {
    /** The key of the ricetta `id`. */
    keys: (id: string): PlanAction[] =>
      cook
        ? [
            {
              key: "cook",
              label: W.make,
              icon: "ingredient",
              // its script first: with no network it says so, and the pasto's box stays
              onClick: () =>
                void loadBox().then(
                  () => startTransition(() => setOn(id)),
                  () => verbs.say(WORDS.form.failed, undefined),
                ),
            },
          ]
        : [],
    reopened: (dish: LibraryRow) => !!back && !!heldAs([dish], back),
    /**
     * The box of a dish drawn as the ingrediente one of its ricette would be; none: the pasto's own.
     * By the dish, never by the ricetta on: the pasto's box, as it goes, says it is shut, and then
     * none is on.
     */
    box: (dish: LibraryRow) => {
      const r = on ? heldAs([dish], on) : undefined;
      if (!cook || !on || !r) return null;
      return (
        <CookedBox
          name={r.name}
          foods={r.meal?.ingredients}
          pot={() => cook.pot(on)}
          make={(grams) => send(on, grams, false)}
          say={(text) => verbs.say(text, undefined)}
          told={verbs.told}
          onClose={() => {
            setBack(on);
            setOn(undefined);
          }}
        />
      );
    },
    /**
     * What the whole ricetta weighs cooked, typed where it is (W-159, Q-699 (a)): the same tile as its
     * ingrediente's. One no food could come to says what went in.
     */
    weight: ({ id, weighs: w }: MealInBox): Fact[] =>
      w
        ? [
            {
              key: "cooked",
              label: W.weight,
              shown: w.grams === null ? "—" : F.num(w.grams, "g"),
              ...(w.changed || w.odd
                ? { doubt: true, note: w.changed ? W.changed : W.raw(F.num(w.raw, "g")) }
                : {}),
              ...(cook
                ? {
                    edit: {
                      value: w.changed ? NaN : (w.grams ?? NaN),
                      digits: 0,
                      grouped: true,
                      save: (n: number) => verbs.said(cook.weigh(id, n)),
                    },
                  }
                : {}),
            },
          ]
        : [],
    /** What a cooked food says of its dish. */
    facts: ({ cooked: c, foodId }: LibraryRow): Fact[] =>
      c
        ? [
            {
              key: "usual:dish",
              label: W.from,
              shown: c.name,
              ...(c.href ? { href: c.href } : {}),
            },
            {
              key: "usual:cooked",
              label: W.weight,
              shown: F.num(c.grams, "g"),
              ...(c.changed ? { doubt: true, note: W.changed } : {}),
              ...(c.href && cook
                ? {
                    edit: {
                      // its ricetta changed: the same weight counts too, so the field opens empty
                      value: c.changed ? NaN : c.grams,
                      digits: 0,
                      grouped: true,
                      save: (n: number) => verbs.said(send(foodId!, n, true)),
                    },
                  }
                : {}),
            },
          ]
        : [],
  };
}
