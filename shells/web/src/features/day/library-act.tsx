"use client";
/**
 * «Nell'Elenco» of a voce that asks (Q-568 (a), W-159): the voce of a saved meal whose lines changed
 * opens, in place under its actions row (rule 05), the kit's own choice (`ChoiceList`, PAT-111): two
 * tiles, «Questa ricetta» (its lines become the day's) and «Nuova ricetta» (a new one of the same
 * dish). A tap saves; a tap outside or Esc shuts it, nothing written.
 */
import { useState } from "react";
import { ChoiceList } from "@lifeos/kit";
import { food } from "@/i18n/food";
import { libraryAct, type ToLibrary, type Which } from "./entry-acts";

const w = food.library.which;
const TILES: readonly { value: Which; label: string }[] = [
  { value: "this", label: w.this },
  { value: "new", label: w.new },
];

export function useLibraryAct(type: string | undefined, save: ToLibrary | undefined) {
  const [asking, setAsking] = useState(false);
  return libraryAct(
    type,
    save && (() => void save().then((asks) => setAsking(!!asks))),
    asking && save && (
      <ChoiceList
        label={w.label}
        value=""
        options={TILES}
        save={(as) => save(as as Which).then(() => null)}
        onShut={() => setAsking(false)}
      />
    ),
  );
}
