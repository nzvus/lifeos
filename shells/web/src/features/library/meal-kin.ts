/**
 * A meal's kinship rows in its Library box, as data for the box's kin band (PAT-103, MOD-23,
 * PAT-108: the kit's `KinRows` draws them): «Genitori» and «Figli» from its
 * row's kin, a chip's multiplier stepped by ¼ (a found link is stored first), its name showing that
 * meal in the list, «+ genitore» the add tile of the other meals (PAT-109, Q-380 (a)),
 * «+ figlio» a copy whose name then fills the list's search, so the new meal is in view.
 */
import { F, type AddResult, type KinChip, type PlanBand } from "@lifeos/kit";
import type { VerbServer } from "@/features/objects/use-object-verbs";
import { food } from "@/i18n/food";
import type { KinLink, MealKin } from "./kin";

const w = food.meal.kin;
const STEP = 0.25;

export function mealKin({
  id,
  kin,
  pasti: meals,
  server,
  onChild,
  onGo,
}: {
  id: string;
  kin: MealKin | undefined;
  /** Every meal of the list, for «+ genitore», each its row (Q-380 (a)). */
  pasti: readonly (AddResult & Pick<KinChip, "line">)[];
  server: NonNullable<VerbServer["kin"]>;
  onChild: (name: string) => void;
  /** A kin's name tapped: the list shows that meal (in place, PAT-30). */
  onGo: (name: string) => void;
}): PlanBand {
  const parents = kin?.parents ?? [];
  const children = kin?.children ?? [];
  // Both rows alike (his §160): the multiplier opens to step it, the name shows that meal in the list.
  // its own values from its row in the list, for a line down (W-214)
  const lines = new Map(meals.map((m) => [m.id, m.line]));
  const chip = (x: KinLink, parent: boolean): KinChip => {
    const line = lines.get(x.id);
    const set = (k: number) =>
      void (parent ? server.step(id, x.id, k) : server.step(x.id, id, k));
    return {
      key: x.id,
      name: x.name,
      k: F.input(x.k, 2),
      ...(line ? { line } : {}),
      onGo: () => onGo(x.name),
      step: {
        minus: w.less(x.name),
        plus: w.more(x.name),
        onMinus: () => {
          if (x.k > STEP) set(x.k - STEP);
        },
        onPlus: () => set(x.k + STEP),
        // typed by hand (W-48): any multiplier above 0, to the hundredth
        onSet: (k: number) => set(Math.round(k * 100) / 100),
      },
    };
  };
  const kinIds = new Set([
    id,
    ...parents.map((p) => p.id),
    ...children.map((c) => c.id),
    ...(kin?.near ? [kin.near.id] : []),
  ]);
  return {
    key: "kin",
    kin: {
      words: w,
      parents: [
        ...parents.map((p) => chip(p, true)),
        // the parent offered within ±10 %, linked on his tap (Q-193 (a))
        ...(kin?.near && server.linkNear
          ? [
              {
                key: "near:" + kin.near.id,
                name: kin.near.name,
                k: F.input(kin.near.k, 2),
                offer: {
                  label: w.offer(kin.near.name),
                  onTake: () => void server.linkNear!(id, kin.near!.id),
                },
              },
            ]
          : []),
      ],
      children: children.map((c) => chip(c, false)),
      candidates: meals.filter((p) => !kinIds.has(p.id)),
      onAddParent: (parent) => void server.addParent(id, parent),
      onAddChild: () =>
        void server.addChild(id).then((name) => {
          if (name) onChild(name);
        }),
    },
  };
}
