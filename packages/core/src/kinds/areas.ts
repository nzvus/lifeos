/** core/kinds/areas.ts — the app's areas, his words (product.md §3): what the declarations name of
 *  `catalog-type.ts` without its schema. */
export const AREAS = ["Corpo", "Cibo", "Oggi", "Mente", "Soldi"] as const;
export type Area = (typeof AREAS)[number];
