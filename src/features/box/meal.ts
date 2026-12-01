/**
 * A meal's slots for the one `MealBox` beyond its bars (PAT-102, §139–§141): its cibi (ATT-06) and
 * nutrients (ATT-07) are the bars and the mode's panel now; what is left is the context (where it
 * comes from and his note, as words) and the porzioni where no stepper says them. The cost is
 * level 2 (ATT-11): on its page, not in the box. Shared by the day, a pasto's page and the Elenco.
 */
import type { BoxDetails, Fact, PlanBand, PlanSlot } from "@lifeos/kit";
import { common } from "@/i18n/common";
import { hands, planBox, type At, type Planned } from "./plan";

type MealGiven = {
  details?: BoxDetails | null | undefined;
  /** The place edits the porzioni itself (the day's − × +): no `servings` word then. */
  stepper?: boolean;
};

/**
 * What a pasto's box hands beyond its bars, through the one door (PAT-108, Q-75 (a)): its
 * doors and its own bands, by slot key. `type`: «meal» on the day, «recipe» in the Elenco.
 */
export function mealPlan(
  type: "meal" | "recipe",
  { bands, facts, ...given }: MealGiven & { bands?: At<PlanBand>[]; facts?: At<Fact>[] },
): Pick<Planned, "slots" | "bands" | "facts"> {
  return planBox(type, {
    // the day's pasto is a voce: its stima, origine, contesto are tiles, its nota a band
    // (ATT-144, rule 07), never words in a chip row
    doors: mealDoors(given, hands(type)["context"] === "words"),
    ...(bands ? { bands } : {}),
    ...(facts ? { facts } : {}),
  });
}

/** Its doors alone, as a day's pasto (the gallery's sample, the tests). */
export const mealSlots = (given: MealGiven): PlanSlot[] => mealPlan("meal", given).slots;

function mealDoors({ details, stepper = false }: MealGiven, words$ = true) {
  const d = details ?? { stats: [], lines: [], foot: "" };
  const serving = d.stats.find((s) => s.label === common.slots["servings"]);
  const words = [
    ...d.stats
      .filter((s) => s !== serving && s.label !== common.doors.cost)
      .map((s) => s.label + " " + s.value),
    ...(d.foot ? [d.foot] : []),
  ];
  return {
    ...(serving && !stepper ? { servings: { word: serving.value } } : {}),
    ...(words$ && words.length > 0 ? { context: { words } } : {}),
  };
}

/** The cost a box no longer shows (ATT-11, level 2): for the page that holds the box. */
export const mealCost = (details?: BoxDetails | null) =>
  details?.stats.find((s) => s.label === common.doors.cost) ?? null;
