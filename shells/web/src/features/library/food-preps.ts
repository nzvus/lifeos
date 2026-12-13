"use client";
/** A food's preps in its own box, out of `boxes.tsx` (its size; Q-336 (a)). */
import { useState } from "react";
import { factorsBy } from "@lifeos/kit";
import { RS_OWN } from "@lifeos/core/food/states";
import { prepsTiles, type PrepsEdit, type PrepsOf } from "@/features/box/preps-row";
import { food as foodWords } from "@/i18n/food";

const W = foodWords.brands;

/**
 * A food's preps in its own box (Q-336 (a); W-93: «per i singoli ingredienti la modifica deve
 * avvenire solo nei singoli ingredienti»): one prep at a time lights the micro columns as eaten
 * after it, its factor beside each micro; a hold types the food's own, for every meal using it
 * (a brand's preps are its food's).
 */
export function useFoodPreps(
  name: string,
  st: PrepsOf | undefined,
  save: (prep: string, micro: string, kept: number) => Promise<string | null> | null,
  edit?: PrepsEdit,
) {
  const [on, setOn] = useState<readonly string[]>([]);
  if (!st) return null;
  const tiles = prepsTiles(name, st, on, setOn, true, edit);
  const key = on[0];
  const o = st.options.find((x) => x.key === key);
  // his own for this food, marked (underlined) beside the micro
  const own = Object.fromEntries(
    (o?.touches ?? []).flatMap((t) => (t.own ? [[t.field, t.kept]] : [])),
  );
  const rs = o?.touches.find((t) => t.field === "resistant");
  const lit =
    key && o
      ? {
          of: "self",
          self: W.stati.asEaten(
            name,
            tiles.options.find((x) => x.key === key)?.label ?? key,
          ),
          by: factorsBy(tiles.options, on, own),
          // the grams it moves (resistant starch: carbs → fibre, kcal), its share of the starch
          // beside the fibre's kind (Q-337 (a), stato §16)
          ...(o.moves?.length ? { moves: o.moves } : {}),
          ...(rs
            ? {
                movesNote: W.stati.ofStarch(rs.kept),
                // held, his own share for this food (Q-338 (a)); the micros' way, on the food
                share: {
                  kept: rs.kept,
                  ...(rs.own ? { own: true } : {}),
                  save: (pct: number) => save(key, RS_OWN, pct) ?? Promise.resolve(null),
                },
              }
            : {}),
          save: (micro: string, kept: number) =>
            save(key, micro, kept) ?? Promise.resolve(null),
        }
      : null;
  return { ...tiles, columns: true, lit };
}
