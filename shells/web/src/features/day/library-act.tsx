"use client";
/**
 * «Nell'Elenco» of a voce whose foods are not its saved meal's any more (W-159; change
 * 2026-12-24-recipe-rough). R1: it asks nothing, the foods pick (`toLibrary` «auto»), the toast says
 * which. R2: the dish's own row of ricette opens in place under the icon (rule 05), as in its box in
 * the Elenco: a chip takes these foods, «+» is a new one.
 */
import { useState } from "react";
import { brandTint, VariantRow } from "@lifeos/kit";
import { wayLabels, type NamedWay } from "@lifeos/core/food/ways";
import { useRoughLook } from "@/features/box/rough-look";
import { food } from "@/i18n/food";
import { libraryAct, type ToLibrary } from "./entry-acts";

const w = food.meal.ways;

export function useLibraryAct(type: string | undefined, save: ToLibrary | undefined) {
  const look = useRoughLook();
  const [asked, setAsked] = useState<Asked | null>(null);
  const put = (as?: "new", to?: string) =>
    void save!(as ?? "this", to).then(() => setAsked(null));
  const labels = asked && wayLabels(asked.dish, asked.ways);
  const order = asked ? asked.ways.map((x) => x.id).sort() : [];
  return libraryAct(
    type,
    save &&
      (() =>
        asked
          ? setAsked(null)
          : void save(look.r === "r1" ? "auto" : "ask").then((a) => setAsked(a ?? null))),
    asked && save && (
      <VariantRow
        kind="meals"
        items={asked.ways.map((x) => ({
          key: x.id,
          label: labels!.get(x.id) ?? x.name,
          tint: brandTint(order.indexOf(x.id)),
        }))}
        on={asked.on}
        onPick={(id) => put(undefined, id)}
        find={{ open: false, onToggle: () => put("new") }}
        words={{ row: w.row(asked.dish), add: w.add, name: w.name }}
      />
    ),
  );
}
export type Asked = { dish: string; on: string; ways: NamedWay[] };
