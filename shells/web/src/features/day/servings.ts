import { F, type PlanAction } from "@lifeos/kit";

type StepAction = Omit<Extract<PlanAction, { step: unknown }>, "key" | "label">;

/**
 * The day's −/+ on a meal's servings, as v1 stepped them (S-T10, ledger
 * KEEP-06): quarters below 1, halves up to 4, whole numbers after; never
 * under ¼ or over 20.
 */
const MIN = 0.25;
const MAX = 20;

export function stepServings(current: string, dir: 1 | -1): string {
  const n = Number(current);
  const v = Number.isFinite(n) && n > 0 ? n : 1;
  const step = (x: number) => (x < 1 ? 0.25 : x < 4 ? 0.5 : 1);
  // Going down, the step is the one of the value below (4 → 3,5, 1 → 0,75).
  const next = dir === 1 ? v + step(v) : v - step(v - 0.001);
  const snapped = Math.round(next / 0.25) * 0.25;
  return String(Math.min(MAX, Math.max(MIN, snapped)));
}

/** Servings typed by hand (W-48): kept as typed to the hundredth, within ¼ … 20. */
export function typedServings(n: number): string {
  return String(Math.min(MAX, Math.max(MIN, Math.round(n * 100) / 100)));
}

/** Grams on the plate of a dish weighed cooked (W-159), one «× 1» of it `plate` grams, as servings. */
const ofGrams = (grams: number, plate: number): string =>
  String(Math.min(MAX, Math.max(1e-4, +(grams / plate).toFixed(4))));
const gramsOf = (served: string, plate: number) => Math.round(Number(served) * plate);
/** −/+ on the grams: to the next ten. */
const TEN = 10;

/** How much of a dish is on the plate, as its row and its toast say it: «× 1,5», or its grams. */
export const servedWords = (served: string, plate?: number): string =>
  plate
    ? F.num(gramsOf(served, plate), "g")
    : "×" + "\u00a0" + F.input(Number(served), 2);

/**
 * The step tile of what is on the plate: «× 1,5», the sign back, the tile drawn better (his §215; was
 * bare, §163), typed by hand too (W-48); of a dish weighed cooked, its grams in the same place.
 */
export function servedStep(
  served: string,
  plate: number | undefined,
  name: string,
  serve: (servings: string) => void,
): StepAction {
  const words = { minus: "Meno porzioni di " + name, plus: "Più porzioni di " + name };
  if (!plate)
    return {
      step: { value: F.input(Number(served), 2), prefix: "×", ...words },
      onMinus: () => serve(stepServings(served, -1)),
      onPlus: () => serve(stepServings(served, 1)),
      typed: {
        value: F.input(Number(served), 2),
        onSet: (n) => serve(typedServings(n)),
      },
    };
  const now = gramsOf(served, plate);
  const to = (grams: number) => serve(ofGrams(Math.max(TEN, grams), plate));
  return {
    step: { value: servedWords(served, plate), ...words },
    onMinus: () => to((Math.ceil(now / TEN) - 1) * TEN),
    onPlus: () => to((Math.floor(now / TEN) + 1) * TEN),
    typed: {
      value: F.input(now, 0),
      unit: "g",
      onSet: (n) => serve(ofGrams(n, plate)),
    },
  };
}
