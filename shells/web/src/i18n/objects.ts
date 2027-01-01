/**
 * The words of the generic object page (PAT-04, PAT-30) and of the registry's declared fields
 * (MOD-01): a field shows its own `label` (a user kind) or its word here; one is required for
 * every declared field (objects.test.ts). PAT-93.
 */
import { WORDS } from "@lifeos/kit";
import { EXERCISE_FIELDS } from "./training";

/** A food's or product's label values per 100 (FD-04): the words of the registry's LABEL_FIELDS. */
const LABEL = {
  kcal: "Energia",
  protein: "Proteine",
  carbs: "Carboidrati",
  sugars: "di cui zuccheri",
  fat: "Grassi",
  saturatedFat: "di cui saturi",
  fibre: "Fibre",
  salt: "Sale",
  nova: "NOVA",
  cents: "Prezzo per 100 (centesimi)",
  edible: "Parte edibile (%)",
};

export const objects = {
  /** A route's box: its map, a link in its actions row. */
  route: {
    maps: "Mappa",
    /** «+» on the percorsi (W-42): its name, then its values on its box's tiles. */
    make: {
      add: "Nuovo percorso",
      name: "Nome del percorso",
      noName: "Un nome di 2–60 caratteri, per esempio Casa → palestra.",
      taken: "Hai già un percorso con questo nome.",
    },
    noMap: "Un link di Google Maps (maps.app.goo.gl o google.com/maps).",
    hasMap: "Google Maps",
  },
  values: "Valori",
  name: "Nome",
  yes: "sì",
  no: "no",
  archived: "archiviato",
  refused: {
    in_use: "È usato altrove: puoi archiviarlo",
    // archived, still a part of a meal or a ciclo (Q-466 (a))
    held: "È ancora in un pasto o in un ciclo: toglilo da lì",
    name_taken: "Esiste già con questo nome",
    not_found: "Non c'è più",
    lost: WORDS.form.unanswered,
    other: "Non riuscito",
  },
  /** The same, with the meal that holds it. */
  heldIn: (name: string) => `È ancora in «${name}»: toglilo da lì`,
  merged: "Uniti",
  find: (type: string) => `Cerca ${type}`,
  /** «Unisci» (PAT-18): what moves, as [one, many] for F.plural, then the kept one's name. */
  merge: {
    entries: ["voce passa a", "voci passano a"],
    lines: [
      "riga di un pasto o di una scheda passa a",
      "righe di pasti o schede passano a",
    ],
    plans: ["posto nel Piano passa a", "posti nel Piano passano a"],
    nothing: (gone: string) =>
      `«${gone}» non è usato da nessuna parte: non si sposta niente.`,
    after: (gone: string, keep: string) =>
      `«${keep}» prende i valori che gli mancano e il nome «${gone}» come alias; «${gone}» va negli archiviati.`,
  },
  fields: {
    exercise: EXERCISE_FIELDS,
    block: {
      area: "Area",
      when: "Quando",
      at: "Ora",
      anchor: "Rispetto a",
      offsetMin: "Scarto",
      durationMin: "Durata",
      recurrence: "Ogni quanto",
      kind: "Tipo",
      defaults: "Valori di partenza",
    },
    cycle: { advance: "Avanza", onSkip: "Se salti", start: "Dal giorno" },
    recipe: { way: "Nome della prima ricetta" },
    food: {
      ...LABEL,
      dose: "Di solito (tuo)",
      doseName: "Nome della dose",
      group: "Gruppo",
      origin: "Origine",
      start: "Comprato",
    },
    product: LABEL,
    format: LABEL,
    route: {
      // one word with the day's tile (`day/words.ts`, the ORCA row «modo»)
      mode: "Modo",
      distanceKm: "Distanza",
      durationMin: "Durata",
      walkingM: "A piedi",
      mapsUrl: "Link alla mappa",
    },
  } as Record<string, Record<string, string>>,
} as const;
