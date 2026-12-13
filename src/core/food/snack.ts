/**
 * core/food/snack.ts — a pasto that is a protein snack before sleep (Q-504 (a), his «yc» 13 Dec;
 * ISSN 2017: 30–40 g casein ≈ 30 min before sleep): ≥ 30 g protein and ≥ half its kcal from protein
 * (4 kcal a gram). On his export (5): «MERLUZZO al sugo» 262 kcal, 38 g is one; the Porridge proteico
 * 533 kcal, 31 g is not.
 */
export const SNACK_PROTEIN_G = 30;
export const SNACK_PROTEIN_SHARE = 0.5;

export const isProteinSnack = (proteinG: number, kcal: number): boolean =>
  proteinG >= SNACK_PROTEIN_G && kcal > 0 && (proteinG * 4) / kcal >= SNACK_PROTEIN_SHARE;
