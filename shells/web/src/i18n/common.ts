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
  /** What asks the network, with none (W-237): the page says so and stays. */
  net: { none: "La rete non risponde." },
  /** A list of the Library: its head and its empty states, the same in every list (W-21). */
  list: {
    search: "Cerca",
    none: "Nessun risultato con queste parole.",
    empty: "Ancora niente qui.",
    /** The filter of what he hardly uses (MOD-20, Q-300 (a)): out of the list until it is on. */
    disused: "Disusati",
    /** A row's mark said in words (Q-314 (a), VIS-20): its star, its dimmed look. */
    mark: { fav: "preferito", disused: "disusato", archived: "archiviato" },
  },
  /** The dock, «Al volo» (PAT-99): its chips' words and what he edits. */
  dock: {
    title: "Al volo",
    edit: "Modifica",
    steps: "Passi",
    water: "Acqua",
    failed: "Non è stato salvato. Riprova.",
    eachTap: "A ogni tocco",
    stepsStep: "Passi a tocco",
    inside: "Nel dock",
    outside: "Fuori dal dock",
    backOf: (name: string) => "Sposta " + name + " un posto prima",
    outOf: (name: string) => "Togli " + name + " da Al volo",
    putOf: (name: string) => "Metti " + name + " in Al volo",
    less: (label: string, by: number) => label + ": meno " + by,
    more: (label: string, by: number) => label + ": più " + by,
    intakeTap: (name: string, dose: string) => "Segna " + name + ", " + dose,
    waterTap: (ml: number) => "Aggiungi " + ml + " ml di acqua",
    stepsTap: (count: number | null, step: number) =>
      "Passi" + (count === null ? "" : " " + count) + ": aggiungi " + step,
  },
  /** The doors of an open entry («Oggi a livelli», VIS-40): one panel at a time. */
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
    step: "Da prima",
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
    // what every entry has (OBJ-79): its tiles' names
    estimate: "Stima",
    origin: "Origine",
    note: "Nota",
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
