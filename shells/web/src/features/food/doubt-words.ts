/**
 * features/food/doubt-words.ts — a doubt in words, after «Da controllare» (FD-08, his §227 (2)): in an
 * ingrediente's box, and in the toast of a save whose box marks none (a typed pasto, a rough food). Pure.
 */
import type { Doubt } from "@lifeos/core/food/plausible";
import { OFF_EXTRAS, type OffExtra } from "@lifeos/core/food/off";
import { F, MACRO_KINDS } from "@lifeos/kit";
import { food } from "@/i18n/food";

const W = food.brands.doubt;

/** A kind's word from its field: «fibre_pectin» → «pectine». */
const kindWord = (field: string): string => {
  const [macro, kind] = field.split("_");
  const of = MACRO_KINDS[macro === "fibre" ? "fiber" : (macro as "protein")];
  return of.find(([k]) => k === kind)?.[1] ?? field;
};

export function doubtWords(d: Doubt): string {
  switch (d.why) {
    case "sugars":
      return W.sugars;
    case "saturated":
      return W.saturated;
    case "fish":
      return W.fish(d.fields[1] === "fat_n3" ? "omega-3" : W.macros["fat"]!);
    case "over100":
      return W.over100(F.num(d.total, "g"));
    case "kcal":
      return W.kcal(F.num(d.expected, "kcal"));
    case "micro":
      return W.micro(OFF_EXTRAS[d.micro as OffExtra]?.[3] ?? d.micro, d.times);
    case "kinds":
      return (
        (d.of ? d.of + ": " : "") +
        W.kinds(
          d.fields.slice(1).map(kindWord).join(" + "),
          F.num(d.total, "g"),
          F.num(d.grams, "g"),
          W.macros[d.macro]!,
        )
      );
  }
}

/** What a save's toast adds to «salvato» when its numbers cannot be; nothing when they can. */
export const savedDoubt = (ds: readonly Doubt[]): { doubt?: string } =>
  ds.length > 0 ? { doubt: W.saved(ds.map(doubtWords).join(" · ")) } : {};
