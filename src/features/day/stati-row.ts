/**
 * A riga's stati as the kit's `StatoTiles` (change 2026-12-04-stato §3b, round): the words from
 * the catalogue, each micro's family for its colour, one stato per group. Pure.
 */
import type { StatoOption } from "@lifeos/kit";
import { food } from "@/i18n/food";
import { useState } from "react";
import type { Start, StatoKey, Touched } from "@/core/food/states";

/** A cibo's stati on the day: the start as bought and those that apply. */
export type StatiOf = {
  start: Start;
  /** Not said by its name: the default, a stima. */
  guessed: boolean;
  options: readonly {
    key: StatoKey;
    group: string;
    touches: readonly { field: Touched; kept: number }[];
    /** The cibo's voto with this stato alone (W-83 (1)). */
    voto?: number;
  }[];
  /** The stati on by default (the preparazione: FD-09 applies the share today). */
  on?: readonly StatoKey[];
  /** The cibo's voto as bought. */
  voto?: number;
};

const MINERALS = new Set(["ca", "fe", "mg", "k", "na"]);
const familyOf = (f: Touched) =>
  f === "weight" ? "water" : f === "all" ? "all" : MINERALS.has(f) ? "min" : "vit";

export function statiTiles(
  name: string,
  st: StatiOf,
  on: readonly string[],
  set: (on: readonly string[]) => void,
) {
  const w = food.meal.ingredients.stati;
  const groupOf = (k: string) => st.options.find((o) => o.key === k)?.group;
  const options: StatoOption[] = st.options.map((o) => ({
    key: o.key,
    label: w.names[o.key],
    group: o.group,
    touches: o.touches.map((t) => ({
      key: t.field,
      label: w.micro[t.field],
      family: familyOf(t.field),
      kept: t.kept,
    })),
    ...(o.voto !== undefined ? { voto: o.voto } : {}),
  }));
  return {
    label: w.label(name),
    start: {
      label: w.starts[st.start],
      guessed: st.guessed,
      ...(st.voto !== undefined ? { voto: st.voto } : {}),
    },
    options,
    value: on,
    // one per group: a tap sets it and clears its group's other, a second tap clears it
    onToggle: (key: string) => {
      const rest = on.filter((k) => groupOf(k) !== groupOf(key));
      set(on.includes(key) ? rest : [...rest, key]);
    },
  };
}

/** Each riga's stati held by the voce (round: not saved), as `StatoTiles` props by line. */
export function useStatiRows() {
  const [stati, setStati] = useState<Record<string, readonly string[]>>({});
  return (lineId: string, name: string, st: StatiOf) =>
    statiTiles(name, st, stati[lineId] ?? st.on ?? [], (on) =>
      setStati((all) => ({ ...all, [lineId]: on })),
    );
}
