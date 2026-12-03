/** The words of adding (PAT-10, PAT-81): the old Aggiungi page and the add in place (Q-58 (a)). */
export const add = {
  search: {
    section: "Cerca",
    label: (n: number) => `Cerca tra ${n} cose`,
  },
  inPlace: {
    title: "Aggiungi",
    close: "Chiudi l’aggiunta",
    loading: "Carico cosa aggiungere",
    ranked: (time: string) => `Per te alle ${time}`,
    all: "Tutti i tipi",
    trip: "tragitto",
    failed: "Non è stato salvato. Riprova.",
    logged: "aggiunto",
    name: "Nome del nuovo",
    none: "Niente con questo nome",
    /** The type chips (PAT-43), the glossary's words (product.md §3). */
    types: {
      food: "Ingredienti",
      intake: "Assunzioni",
      recipe: "Pasti salvati",
      route: "Percorsi",
      kind: "Voci",
    },
  },
} as const;
