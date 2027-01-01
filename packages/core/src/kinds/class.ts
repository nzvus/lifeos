/** core/kinds/class.ts — a kind's class (MOD-57), apart from what checks a kind (`kind.ts`, zod): the
 *  pages draw by it. */
import type { Family, Kind, KindClass } from "./kind";

/** A tracker's class when it does not say one: from its family (MOD-57). */
const FAMILY_CLASS: Record<Family, KindClass> = {
  food: "intake",
  drink: "intake",
  train: "activity",
  habit: "activity",
  sleep: "state",
  body: "measurement",
  mind: "measurement",
  money: "exchange",
};

/** A kind's class: its own, else its family's (MOD-57). */
export const classOf = (k: Pick<Kind, "class" | "family">): KindClass =>
  k.class ?? FAMILY_CLASS[k.family];
