import { common } from "./common";

/** The words of adding (PAT-10, PAT-81): the old Aggiungi page and the add in place (Q-58 (a)). */
export const add = {
  search: {
    section: "Cerca",
    label: (n: number) => `Cerca tra ${n} cose`,
  },
  /** The add's sort keys on its band (PAT-110): «Adesso» first. */
  sorts: [
    { key: "adesso", label: "Adesso" },
    { key: "use", label: "Uso" },
    { key: "name", label: "Nome" },
  ],
  inPlace: {
    title: "Aggiungi",
    close: "Chiudi l’aggiunta",
    loading: "Carico cosa aggiungere",
    ranked: (time: string) => `Per te alle ${time}`,
    all: "Tutti i tipi",
    trip: "tragitto",
    failed: "Non è stato salvato. Riprova.",
    /** A scheda or an esercizio tapped that is gone (Q-296 (a)). */
    startGone: "Questa scheda o questo esercizio non c’è più.",
    logged: "aggiunto",
    name: "Nome del nuovo",
    // the Elenco's own words for an empty search: one phrase for one idea (Q-274 (a))
    none: common.list.none,
    /** The type chips (PAT-43), the glossary's words (product.md §3). */
    types: {
      food: "Ingredienti",
      intake: "Assunzioni",
      recipe: "Pasti salvati",
      route: "Percorsi",
      // a scheda and an esercizio: a tap starts the session (Q-296 (a))
      train: "Allenamenti",
      kind: "Voci",
    },
  },
} as const;
