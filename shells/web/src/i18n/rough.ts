/** The words of a day said roughly (BD-46, PAT-81). */
import type { RoughLevel } from "@lifeos/core/engines/body";

export const rough = {
  ask: "Quanto hai mangiato in tutto, più o meno?",
  levels: {
    usual: "Come al solito",
    more: "Più del solito",
    feast: "Abbuffata",
    huge: "Abbuffata enorme",
  } satisfies Record<RoughLevel, string>,
  said: "In tutto, più o meno",
  wide: (range: string) =>
    range + ". Stima larga: vale per il dispendio, non per il voto.",
  typed: "O un numero, in kcal",
  write: "Segna",
  drop: "Togli",
  number: "Kcal di tutta la giornata",
  under: (logged: string) => "Ne hai già segnate " + logged,
  digits: "Solo un numero, in kcal",
  over: "È troppo: controlla il numero",
  failed: "Non è stato salvato. Riprova.",
};
