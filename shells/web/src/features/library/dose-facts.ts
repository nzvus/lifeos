/**
 * How much of a food is taken at once, as tiles of its box: «Di solito» (PAT-107), and an
 * assunzione's dose (FD-64, FD-65). Pure: the caller hands the saves.
 */
import { per100Of, perDose } from "@lifeos/core/food/intake";
import { F, type Fact } from "@lifeos/kit";
import { food as foodWords } from "@/i18n/food";
import type { FoodView, LibraryRow } from "./library";

const W = foodWords.brands;
type Save = (key: string, value: number) => Promise<string | null>;

/**
 * «Di solito» (PAT-107, his §311): his usual quantity first, then each meal's when they differ;
 * any of them typed sets his own, which then wins in every meal (MOD-51).
 */
export function usualFacts(
  usual: LibraryRow["usual"],
  unit: string,
  save: Save | undefined,
): Fact[] {
  if (!usual) return [];
  const edit = (value: number) =>
    save ? { edit: { value, grouped: true, save: (n: number) => save("dose", n) } } : {};
  return [
    {
      key: "usual",
      label: usual.set ? W.facts.mine : W.facts.usual,
      shown: F.num(usual.value, unit),
      ...edit(usual.value),
    },
    ...usual.roles.map((r) => ({
      key: "usual:" + r.role,
      label: W.facts.roles[r.role],
      shown: F.num(r.value, unit),
      ...edit(r.value),
    })),
  ];
}

/** «Caffeina», «Creatina» of an assunzione's dose: each with its unit (FD-65). */
const CARRIED = [
  ["caffeine", "mg"],
  ["creatine", "g"],
] as const;

/**
 * An assunzione's dose (FD-64, W-42), after «Di solito», which is what one weighs: what it is
 * called, and what it carries, typed for one dose and kept per 100.
 */
export function doseFacts(
  intake: NonNullable<FoodView["food"]["intake"]>,
  dose: number,
  edible: number | undefined,
  save: {
    name?: (name: string) => Promise<string | null>;
    carried?: (field: string, per100: number) => Promise<string | null>;
  },
): Fact[] {
  return [
    {
      key: "doseName",
      label: W.facts.doseName,
      shown: intake.doseName ?? "—",
      ...(save.name ? { text: { value: intake.doseName ?? "", save: save.name } } : {}),
    },
    ...CARRIED.map(([key, unit]): Fact => {
      const per100 = intake.per100[key];
      const now = per100 === undefined ? undefined : perDose(per100, dose, edible);
      return {
        key,
        label: W.facts.inDose[key],
        shown: now === undefined ? "—" : F.num(now, unit),
        ...(save.carried
          ? {
              edit: {
                value: now ?? NaN,
                grouped: unit === "mg",
                save: (n: number) => save.carried!(key, per100Of(n, dose, edible)),
              },
            }
          : {}),
      };
    }),
  ];
}
