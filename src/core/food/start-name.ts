/**
 * core/food/start-name.ts — a food's start as bought, guessed from its name (stato §3c (iii)). Pure.
 */
import type { Start } from "./states";

/**
 * The start guessed from the name (§3c (iii)): a short list of stems, Italian and English, the
 * strongest first; null when none says it (the caller then reads the numbers, §3c (ii), else
 * «crudo»). Accents are folded first (PAT-41's rule).
 */
const STEMS: readonly [RegExp, Start][] = [
  [
    /\b(lessat|bollit|cott|precott|grigliat|arrost|in scatola|al naturale|boiled|cooked|canned|roasted)/,
    "giàCotto",
  ],
  // things sold ready: baked, canned, cooked sauces and dishes (his 155 foods, 4 Dec)
  [/\b(pane|pan |filone|gallett|sformat|hummus|concentrat|tonno)/, "giàCotto"],
  [/\b(surgelat|congelat|frozen)/, "surgelato"],
  [
    /\b(secc|disidratat|essiccat|fiocchi(?! di latte)|farin|semol|amido|crusca|dried|dry|oats|flour)/,
    "secco",
  ],
  [/\b(crud|fresc|raw|fresh)/, "crudo"],
];

export function startFromName(name: string): Start | null {
  const n = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return STEMS.find(([rx]) => rx.test(n))?.[1] ?? null;
}
