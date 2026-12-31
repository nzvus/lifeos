/**
 * The words of «Un foglio per tipo» in Profilo and of what it gives (W-160, DT-40): the form's, the
 * columns' that no field of the day names, the cells' that the database keeps as a code.
 */
export const exported = {
  title: "Un foglio per tipo",
  help: "Le voci di un tipo come foglio di calcolo (CSV), o come testo da incollare in una chat. Un pasto ha una riga per cibo, una sessione una riga per serie.",
  kind: "Tipo",
  thing: "Solo",
  all: "Tutto",
  from: "Dal giorno",
  to: "Al giorno",
  range: "Vuoti: tutti i giorni.",
  backwards: "Il primo giorno viene dopo l’ultimo.",
  download: "Scarica",
  copy: "Copia come testo",
  copied: (rows: number) => "Copiato: " + (rows === 1 ? "1 riga" : rows + " righe"),
  none: "Nessuna voce in questi giorni.",
  failed: "Non copiato. Riprova.",
  bad: "Questo indirizzo non dice che cosa scaricare.",
  /** What a thing is, before its name in the list; an exercise and a food say only theirs. */
  catalogs: {
    routine: "Scheda",
    recipe: "Pasto salvato",
    recipe_way: "Ricetta",
  } as Record<string, string>,
  /** The first line of the text: what the rows are. */
  heading: (of: {
    kind: string;
    thing: string | null;
    from: string | null;
    to: string | null;
    rows: number;
  }) =>
    [
      of.kind + (of.thing ? ", solo " + of.thing : ""),
      of.from && of.from === of.to
        ? "il giorno " + of.from
        : [of.from && "dal " + of.from, of.to && "al " + of.to]
            .filter(Boolean)
            .join(" ") || "tutti i giorni",
      of.rows === 0 ? "nessuna voce" : of.rows === 1 ? "1 riga" : of.rows + " righe",
    ].join(" · "),
  columns: {
    session: "sessione",
    exercise: "esercizio",
    set: "serie",
    warmup: "riscaldamento",
    side: "lato",
    loadKg: "carico (kg)",
    loadText: "carico scritto",
    loadEntry: "carico contato",
    loadApprox: "carico circa",
    reps: "ripetizioni",
    rir: "RIR",
    durationS: "secondi",
    distanceM: "metri",
    speedKmh: "km/h",
    inclinePct: "pendenza (%)",
    startedAt: "inizio serie",
    endedAt: "fine serie",
    done: "fatta",
    exerciseStatus: "stato esercizio",
    exerciseNote: "nota esercizio",
    durationMin: "durata (min)",
    weightKg: "peso (kg)",
    protein: "proteine",
    carbs: "carboidrati",
    sugars: "zuccheri",
    fat: "grassi",
    saturatedFat: "grassi saturi",
    fibre: "fibre",
    salt: "sale",
  } as Record<string, string>,
  /** What a stored code is in words: an entry's state, a set's side and how its load was said. */
  states: { planned: "previsto", done: "fatto", skipped: "saltato" },
  sides: { left: "sinistro", right: "destro" },
  loads: { total: "totale", per_dumbbell: "per manubrio", per_side: "per lato" },
} as const;
