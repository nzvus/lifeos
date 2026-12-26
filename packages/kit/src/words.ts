/**
 * The kit's own words (PAT-81, DT-61): the verbs and states every piece says, whatever the
 * type. A type's words come from the caller's catalogue (`shells/web/src/i18n/`); the glossary
 * test reads this file too, so no «Not» word of product.md §3 reaches a piece.
 */
export const WORDS = {
  /** An about text: before what it changes in the app («cosa tocca», Q-304 (a)). */
  touches: "Conta in",
  /** The «?» of an about text: where it is judged (W-116). */
  how: "Come valutiamo",
  /** The vitamins-and-minerals cell among the macros (his §174). */
  micro: "Micro",
  /** «Nutrienti» band: the side labels (his §174). */
  fromWhere: "da dove",
  /** The kcal's band: its side label for the share of each macro (his §178). */
  byMacro: "macro",
  /** «Micro»'s band: the limits' side label (his §183). */
  limits: "limiti",
  /** A picked cell's name (his §184). */
  energy: "Energia",
  ofKcal: (pct: number) => `${pct} % kcal`,
  /** The day card's legend (Q-480 (a); W-142 «un po' più una legenda»). */
  legend: { done: "fatto", planned: "previsto", need: "fabbisogno", limit: "limite" },
  undo: "Annulla",
  /** An «Annulla» refused: what it puts back changed since. */
  undone: "Non si può più annullare: è cambiato dopo.",
  cancel: "Annulla",
  close: "Chiudi",
  more: "Altro",
  actions: "Azioni",
  retry: "Riprova",
  save: "Salva",
  why: "Perché?",
  unknown: "non so",
  missing: "Manca",
  showNext: (n: number, rest: number) => `Mostra altri ${n} (ne restano ${rest})`,
  noMatch: "Nessun risultato",
  choiceSearch: (what: string) => `Cerca: ${what.toLowerCase()}`,
  sortBy: "Ordina per",
  sortWay: { down: "dal più alto", up: "dal più basso" },
  refresh: "Aggiorna ai valori attuali",
  sections: { progress: "Andamento", usedIn: "Usato in" },
  less: "Meno",
  mean: "media",
  score: "Voto",
  fine: "A posto",
  scoreHow: "Come valutiamo ›",
  plus: "Di più",
  status: { planned: "previsto", done: "fatto", skipped: "saltato" },
  /** A yes / no day with nothing logged or planned (Done). */
  missed: "niente",
  doneOf: (n: number, of: number) => `fatto ${n} su ${of}`,
  streak: (n: number) => `${n} di fila`,
  /** The 24-hour clock (his §244). */
  clock: {
    hours: "Ora",
    save: "Salva",
    clear: "Senza orario",
    cancel: "Annulla",
    earlier: "15 minuti prima",
    later: "15 minuti dopo",
    type: "Scrivi l'ora",
  },
  /** «Ripeti» on an entry (PL-44): said by its icons, read by a screen reader. */
  repeat: {
    block: "Ripeti",
    days: "In che giorni",
    hour: (time: string) => "A un’ora, " + time,
    parts: { morning: "Mattina", afternoon: "Pomeriggio", evening: "Sera" },
    amounts: "Con le quantità di qui",
    save: "Ripeti",
    stop: "Si ripete: tocca per smettere",
  },
  /** The days of one thing (W-219): its month, its row, what a day says to a screen reader. */
  time: {
    again: "Si ripete",
    row: "I giorni: scorri per vedere prima e dopo",
    month: "Il mese: scorri per quello prima o dopo",
    toMonth: "Tocca per aprire il mese",
    toRow: "Tocca per tornare alla riga",
    prev: "Mese prima",
    next: "Mese dopo",
    /** Over the number of empty days folded in one tile. */
    days: "giorni",
    today: "oggi",
    times: (n: number) => (n === 1 ? "fatto" : `fatto ${n} volte`),
    more: {
      before: (n: number) => `Mostra di più, prima: altri ${n}`,
      after: (n: number) => `Mostra di più, dopo: altri ${n}`,
    },
  },
  /** The day's whole food (BD-46): said by its bar, read by a screen reader. */
  dayTotal: {
    name: "Il cibo di tutta la giornata",
    low: "Almeno",
    high: "Al massimo",
    whole: "Chiudi la giornata: ho segnato tutto",
    rough: (kcal: string) => `Segna circa ${kcal} kcal`,
    open: "Riapri la giornata",
  },
  verbs: {
    startFrom: "Parti da…",
    merge: "Unisci",
    archive: "Archivia",
    restore: "Ripristina",
    delete: "Elimina",
    trash: "Elimina",
    saveAs: "Salva come…",
    edit: "Modifica",
  },
  whySheet: {
    formula: "Come si calcola",
    inputs: "Con quali dati",
    coverage: "Quanti dati",
    band: "La fascia",
    version: "Versione della formula",
  },
  context: "Contesto",
  capture: {
    title: "Aggiungi",
    search: "Cosa aggiungi?",
    types: "Tipi",
  },
  composer: {
    remove: "Togli",
    quantity: (name: string) => `Quantità di ${name}`,
    up: "Su",
    down: "Giù",
    moveUp: (name: string) => `Sposta su ${name}`,
    moveDown: (name: string) => `Sposta giù ${name}`,
  },
  elenco: {
    active: "Attivi",
    archived: "Archiviati",
    twins: (n: number) => (n === 1 ? "1 possibile doppione" : `${n} possibili doppioni`),
    see: "Guarda",
  },
  merge: {
    /** The first step's title: the one kept. */
    into: (keep: string) => `Unisci a «${keep}»`,
    pick: "Quale è la stessa cosa?",
    /** The second step's title: which goes into which. */
    which: (gone: string, keep: string) => `«${gone}» in «${keep}»`,
    once: "Non si può annullare.",
    other: "Scegli un altro",
  },
  /** «Ogni quanto» (PAT-61, PL-20). */
  recurrence: {
    kinds: {
      daily: "Ogni giorno",
      weekdays: "Certi giorni",
      everyN: "Ogni N giorni",
      timesPerWeek: "N volte a settimana",
      onDates: "In certe date",
      inCycle: "Nel ciclo",
    },
    days: ["lun", "mar", "mer", "gio", "ven", "sab", "dom"],
    daysLong: [
      "lunedì",
      "martedì",
      "mercoledì",
      "giovedì",
      "venerdì",
      "sabato",
      "domenica",
    ],
    daily: "ogni giorno",
    every: "Ogni quanti giorni",
    from: "Dal giorno",
    times: "Quante volte a settimana",
    date: "Data",
    addDate: "+ data",
    removeDate: (d: string) => `Togli ${d}`,
    everyText: (n: number, from: string) =>
      n === 1 ? `ogni giorno dal ${from}` : `ogni ${n} giorni dal ${from}`,
    timesText: (n: number) =>
      n === 1 ? "1 volta a settimana" : `${n} volte a settimana`,
    onText: (dates: string) => `il ${dates}`,
    inCycle: "nel ciclo",
    inCycleHelp:
      "Nel Piano quando il passo del ciclo che lo tiene è di turno, o con il blocco a cui è legato",
    invalid: "Scegli ogni quanto",
  },
  form: {
    required: "Serve un valore",
    number: "Scrivi un numero",
    time: "Scrivi un’ora, come 8:30",
    whole: "Scrivi un numero intero",
    date: "Scegli un giorno",
    between: (min: string, max: string) => `Scrivi un valore tra ${min} e ${max}`,
    yes: "Sì",
    no: "No",
    failed: "Non è stato salvato. Riprova.",
  },
  /** What a «cos'è» says of a food's number, left out where the numbers are a portion's or a day's. */
  per100: ", per 100 g",
  /** Held where a value is worked out, not kept (W-251). */
  micros: {
    ask: "+ micro",
    sum: "Una somma: si cambia nel cibo",
    prep: "Con una preparazione: spegnila per cambiarlo",
  },
  /** The same for a macro of a meal or a day. */
  summed: "È la somma dei cibi: si cambia nel cibo",
  confidence: {
    typed: "scritto da te",
    weighed: "pesato",
    label: "dall'etichetta",
    estimate: "stima",
    assumed: "ipotizzato, da confermare",
  },
} as const;
