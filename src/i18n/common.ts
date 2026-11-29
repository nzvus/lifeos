/**
 * The words every area shares: the verbs of patterns.md §2 and the states of §7 (PAT-81,
 * DT-61). One catalogue per area joins this one as its type moves to the registry (phase 4);
 * a screen never writes a UI string inline. The glossary test reads every file here.
 */
export const common = {
  verbs: {
    add: "Aggiungi",
    open: "Apri",
    edit: "Modifica",
    save: "Salva",
    cancel: "Annulla",
    undo: "Annulla",
    done: "Fatto",
    skip: "Salta",
    startFrom: "Parti da…",
    merge: "Unisci",
    archive: "Archivia",
    restore: "Ripristina",
    trash: "Elimina",
    delete: "Elimina",
    saveAs: "Salva come…",
    more: "Altro",
    retry: "Riprova",
  },
  /** A list of the Elenco: its head and its empty states, the same in every list (W-21). */
  list: {
    search: "Cerca",
    none: "Nessun risultato con queste parole.",
    empty: "Ancora niente qui.",
  },
  /** The doors of an open voce («Oggi a livelli», VIS-40): one panel at a time. */
  doors: {
    nutrients: "Nutrienti",
    foods: "Ingredienti",
    cost: "Costo",
    details: "Dettagli",
    limits: "Limiti e micro",
    energy: "Energia e obiettivo",
  },
  /** A meal's bars at two levels, a tap between them (drill down · roll up; his 21 Nov, §143). */
  levels: { day: "Nella giornata", meal: "Il pasto" },
  /** A Box's slots by their key in the plan (`core/engines/view/box.ts`; Deliver ③, §132). */
  slots: {
    nutrients: "Nutrienti",
    nova: "NOVA",
    e1rm: "e1RM",
    facts: "Fatti",
    exercises: "Esercizi",
    lines: "Ingredienti",
    limits: "Nutrienti",
    context: "Contesto",
    servings: "Porzioni",
    compound: "Composti",
    // what every voce has (OBJ-79): its tiles' names
    estimate: "Stima",
    origin: "Origine",
  } as Record<string, string>,
  states: {
    saved: "Salvato",
    archived: "Archiviato",
    restored: "Ripristinato",
    deleted: "Eliminato",
    pending: "da inviare",
    unknown: "non so",
    why: "Perché?",
    archivedFilter: "Archiviati",
  },
} as const;
