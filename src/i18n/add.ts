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
  },
} as const;
