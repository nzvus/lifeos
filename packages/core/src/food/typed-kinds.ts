/**
 * core/food/typed-kinds.ts — which of a food's kinds the person typed (Q-689 (a), W-56): those are
 * grams, never shares of their macro (`macroKinds`). The list goes with the estimates as one more
 * text, only on a food that has some: «fibre_pectin,fat_n3». Pure.
 */
type Texts = Readonly<Record<string, string>>;

/** The fields typed by hand among a food's estimates; absent when none is. */
export const TYPED_KINDS = "@typedKinds";

export const typedKindsOf = (est: Texts | undefined): readonly string[] =>
  est?.[TYPED_KINDS]?.split(",") ?? [];

/** The list, as the estimates carry it; nothing for an empty one. */
export const typedMark = (fields: readonly string[]): Record<string, string> =>
  fields.length > 0 ? { [TYPED_KINDS]: fields.join() } : {};

/** A brand's estimates over its food's: a kind the brand has is the brand's, typed or not. */
export function overFood(food: Texts | undefined, brand: Texts): Record<string, string> {
  if (!food?.[TYPED_KINDS]) return { ...food, ...brand };
  const { [TYPED_KINDS]: _, ...both } = { ...food, ...brand };
  const left = typedKindsOf(food).filter((f) => brand[f] === undefined);
  return { ...both, ...typedMark([...left, ...typedKindsOf(brand)]) };
}
