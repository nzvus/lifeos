"use client";
/** A cibo's stati in its own box, out of `boxes.tsx` (its size; Q-336 (a)). */
import { useState } from "react";
import { factorsBy } from "@lifeos/kit";
import { RS_OWN } from "@/core/food/states";
import { statiTiles, type StatiEdit, type StatiOf } from "@/features/box/stati-row";
import { food as foodWords } from "@/i18n/food";

const W = foodWords.brands;

/**
 * A cibo's stati in its own box (Q-336 (a); W-93: «per i singoli ingredienti la modifica deve
 * avvenire solo nei singoli ingredienti»): one stato at a time lights the micro columns as eaten
 * after it, its factor beside each micro; a hold types the cibo's own, for every pasto using it
 * (a marca's stati are its cibo's).
 */
export function useCiboStati(
  name: string,
  st: StatiOf | undefined,
  save: (stato: string, micro: string, kept: number) => Promise<string | null> | null,
  edit?: StatiEdit,
) {
  const [on, setOn] = useState<readonly string[]>([]);
  if (!st) return null;
  const tiles = statiTiles(name, st, on, setOn, true, edit);
  const key = on[0];
  const o = st.options.find((x) => x.key === key);
  // his own for this cibo, marked (underlined) beside the micro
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
                // held, his own share for this cibo (Q-338 (a)); the micros' way, on the cibo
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
