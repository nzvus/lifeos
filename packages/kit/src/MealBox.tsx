"use client";
/**
 * The one box of a meal (PAT-30, PAT-102; target.md B1–B2): the same on the day, on a saved
 * pasto's page and in the Elenco. Closed: the head and the strip of where its energy comes from.
 * Open (his 21 Nov, §146): only the meal's level — its four macros on one row, each bar always
 * full, showing only the proportions of its parts (its ingredients, or its kinds), each number
 * with its verdict's arrow; then one row of actions (PAT-101), then its other slots.
 */
import { useState, type ReactNode } from "react";
import type { BoxEntry } from "./Box";
import { KCAL, MICRO, Nutrients } from "./Nutrients";
import { energyStrip, type NutrientsData } from "./nutrient-rows";
import { PlanBox, type PlanAction, type PlanSlot } from "./PlanBox";
import { PartLightContext } from "./part-light";
import { WORDS } from "./words";
import type { ThingBoxPlace } from "./ThingBox";

export function MealBox({
  entry,
  data,
  slots,
  actions = [],
  children,
  between,
  ingredients,
  words = { foods: "Ingredienti", kinds: "Nutrienti" },
  sources,
  ...place
}: ThingBoxPlace & {
  entry: BoxEntry;
  /** The meal's nutrients, each ingredient a part (`foods`), each macro with its zones. */
  data: NutrientsData;
  /** Its plan's other level-1 slots (context, porzioni), from the caller. */
  slots: PlanSlot[];
  /** What can be done to it here (PAT-101). */
  actions?: PlanAction[];
  /** Open, after everything (a place's own line). */
  children?: ReactNode;
  /** Open, after the voto and above the actions (its kin, PAT-103). */
  between?: ReactNode;
  /** The «Ingredienti» band's content (its foods, edited in place, §169); none: no two halves. */
  ingredients?: ReactNode;
  /** The two halves' words, from the caller (PAT-81). */
  words?: { foods: string; kinds: string };
  /**
   * Each criterion's misure, the most important first, from the caller's model (PAT-81; his
   * §181, §189, §191): a misura picked lights the criteria it feeds and widens the two that weigh
   * most; a criterion picked widens its first two misure and lights the rest.
   */
  sources?: Record<string, string[]>;
}) {
  // One state for the bars and the last band (his §170, §172): a macro picked in the bars shows
  // its kinds — in the bars and in «Nutrienti»; none picked, the bars show the ingredients. A tap
  // on the picked one puts it back; a tap on a half opens or shuts its band.
  const [picked, setPicked] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [crit, setCrit] = useState<string | null>(null);
  // the ingredient touched or edited: its pieces lit in every bar, the rest dimmed (A4)
  const [part, setPart] = useState<string | null>(null);
  // A misura picked: the criteria it feeds, and the two of them that weigh most (his §191)
  const fed =
    picked && sources
      ? Object.keys(sources).filter((c) => sources[c]!.includes(picked))
      : [];
  const fedWide = (entry.score?.parts ?? [])
    .filter((q) => q.key && fed.includes(q.key))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 2)
    .map((q) => q.key!);
  // «Micro» or the kcal picked keep the bars by ingredient; a macro picked shows its kinds (§174)
  const view = picked && picked !== MICRO && picked !== KCAL ? "kinds" : "foods";
  // «Nutrienti» opened with nothing picked starts from the first cell, the kcal (§178)
  const first = KCAL;
  return (
    <PartLightContext.Provider value={{ lit: part, set: setPart }}>
      <PlanBox
        {...place}
        entry={{ ...entry, strip: energyStrip(data) }}
        slots={slots}
        actions={actions}
        before={
          <Nutrients
            data={data}
            part="main"
            chips={false}
            inline
            by={view}
            lit={part}
            note={
              picked && fed.length > 0
                ? WORDS.countsIn(
                    (entry.score?.parts ?? [])
                      .filter((q) => q.key && fed.includes(q.key))
                      .map((q) => q.name),
                  )
                : null
            }
            {...(ingredients
              ? {
                  picked,
                  onPick: (k: string) => {
                    setCrit(null);
                    setPicked((p) => (p === k ? null : k));
                  },
                }
              : {})}
            {...(sources && crit
              ? {
                  cells: {
                    lit: sources[crit] ?? [],
                    wide: (sources[crit] ?? []).slice(0, 2),
                  },
                }
              : {})}
          />
        }
        {...(sources
          ? {
              voto: {
                lit: picked ? fed : null,
                wide: crit ? [crit] : fedWide,
                picked: crit,
                part,
                onPick: (k: string) => {
                  setPicked(null);
                  setCrit((c) => (c === k ? null : k));
                },
              },
            }
          : {})}
        between={between}
        {...(ingredients
          ? {
              xor: {
                items: [
                  { key: "kinds", label: words.kinds },
                  { key: "foods", label: words.foods },
                ],
                current: picked ? "kinds" : "foods",
                open,
                onPick: (k: string) => {
                  if (k === (picked ? "kinds" : "foods")) setOpen((o) => !o);
                  else {
                    setPicked(k === "kinds" ? first : null);
                    setOpen(true);
                  }
                },
                panel:
                  picked === MICRO || picked === KCAL ? (
                    <Nutrients key={picked} data={data} chips={false} focus={picked} />
                  ) : picked ? (
                    <Nutrients
                      key={picked}
                      data={data}
                      part="main"
                      chips={false}
                      focus={picked}
                    />
                  ) : (
                    ingredients
                  ),
              },
            }
          : {})}
      >
        {children}
      </PlanBox>
    </PartLightContext.Provider>
  );
}
