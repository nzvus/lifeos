/**
 * The pieces a sign's sentence is made of (PAT-115, `sign-says.ts`): apart from `words.ts`, which is in
 * every page's first load, since only a tap says them (W-237).
 */
import { F } from "./format";

export const SIGNS = {
  and: " e ",
  all: "In tutto",
  state: {
    done: "fatto",
    planned: "previsto",
    late: "da segnare",
    expected: "atteso",
    half: "fatto in parte",
    skipped: "saltato",
  },
  about: "a stima",
  rough: "Detto a grandi linee",
  going: "la giornata non è finita",
  today: "oggi",
  was: (v: string) => `era ${v}`,
  /** What it is held against, where it has no name of its own. */
  against: {
    goal: "il tuo obiettivo",
    worked: "il valore calcolato",
    norm: "la fascia consigliata",
    usual: "il tuo solito",
    mean: "la media della settimana",
    line: "la linea",
    other: "l’altro voto",
  },
  /** The same after its name: whose number it is. */
  by: {
    goal: "scelto da te",
    worked: "stimato",
    norm: "consigliato",
    usual: "di solito",
    mean: "",
    line: "",
    other: "qui",
  },
  noRef: (name: string) => `${name} non si sa`,
  sure: (sd: string) => `${sd} in più o in meno`,
  /** What is still to come, after a value of now. */
  then: (each: string) => `poi ${each}`,
  /** The day's energy (`energy-says.ts`). */
  energy: {
    eaten: "mangiato",
    spent: "consumato",
    use: "il consumo",
    useByNow: "il consumo fin qui",
    useAtEnd: "il consumo a fine giornata",
    way: "l’intervallo del tuo obiettivo",
    target: "l’obiettivo del giorno",
    /** Whose it is, after its number. */
    whose: {
      weight: "calcolato dal tuo obiettivo di peso",
      deficit: "calcolato dal deficit che hai scelto",
      use: "calcolato dal tuo consumo",
      unknown: "non si sa come è stato scelto",
    },
    even: "Pari al consumo",
    counts: (v: string) => `comprende ${v} da mangiare`,
  },
  /** The day's water by the hour (`energy-says.ts`). */
  water: {
    now: "acqua fin qui",
    end: "acqua del giorno",
    need: "il bisogno del giorno",
    needNow: "il bisogno fin qui",
    needEnd: "il bisogno a fine giornata",
  },
  /** A row of the day's hours, by its name: its key shuts it, or opens it again. */
  lane: {
    shut: (name: string) => `${name}: nascondi la riga`,
    open: (name: string) => `${name}: mostra la riga`,
  },
  /** The charts over time (`charts-says.ts`). */
  charts: {
    band: "la fascia",
    line: "la linea",
    thin: "linea sottile",
    before: (v: string) => `la volta prima ${v}`,
    hollow: "punto vuoto, quel giorno la linea non ha un valore",
    last: (day: string) => `ultimo punto il ${day}`,
    ahead: (when: string, v: string) =>
      `${when} atteso ${v}, e il ventaglio dice solo che non è certo.`,
    usual: (span: string, of: string) => `di solito ${span}, ${of}.`,
    noUsual: "il tuo solito non si sa.",
  },
  /** A night against the usual one (`time-says.ts`). */
  night: {
    name: "Notte",
    bed: "a letto",
    wake: "sveglia",
    asUsual: (band: string) => `come al solito (${band})`,
    fromUsual: (gap: string, late: boolean, band: string) =>
      `${gap} più ${late ? "tardi" : "presto"} del solito (${band})`,
  },
  gap: (v: string, over: boolean) => `${v} ${over ? "sopra" : "sotto"}`,
  same: "pari",
  inside: "dentro",
  atLeast: "è il minimo, di qualche cibo non si sa",
  /** A vitamin's, a mineral's, a macro's (`nutrient-says.ts`). */
  nutrient: {
    vitamin: (letter: string) => `vitamina ${letter}`,
    need: "il fabbisogno del giorno",
    limit: "il limite del giorno",
    least: "il minimo",
    littleUse: (v: string) => `Oltre ${v} l’utilità è poco dimostrata.`,
    before: "prima della preparazione",
    week: (days: number | undefined) =>
      "la media della settimana" + (days === undefined ? "" : ` (${days} giorni)`),
  },
  /** A session's sets, runs and sessions over time (`cube-says.ts`). */
  cube: {
    done: "Fatto",
    toDo: "Da fare",
    warmup: "Riscaldamento",
    notCounted: "non conta nel totale né per il record",
    reps: (n: number) => F.plural(n, "ripetizione", "ripetizioni"),
    sets: "serie",
    planned: (v: string) => `previsto ${v}`,
    asPlanned: "come previsto",
    last: (v: string) => `l’ultima volta ${v}`,
    asLast: "come l’ultima volta",
    times: (n: number) => `${n} volte `,
    record: (before: string) => `è un record, prima era ${before}`,
    isRecord: "è un record",
    noRecord: "prima di oggi nessun record",
    recordUnknown: "il record di prima non si sa",
    ofRecord: (share: number, before: string | undefined) =>
      `${share}\u00a0% del record di prima` + (before ? `, ${before}` : ""),
    atRecord: (before: string) => `pari al record di prima, ${before}`,
    line: (before: string) => `il record di prima è ${before}`,
    /** An exercise, or a session's work, over its sessions. */
    trend: (n: number) => `Tendenza in ${n} sessioni`,
    noTrend: "meno di due sessioni, nessuna tendenza",
    noLoad: "nessun carico da contare",
    fromTo: (a: string, b: string) => `da ${a} a ${b}`,
    flat: (v: string) => `ferma a ${v}`,
    of: (what: string) => ` di ${what}`,
    recordBy: (gap: string) => `oggi è il record, ${gap} sopra il migliore di prima`,
    today: (gap: string | null, over: boolean) =>
      gap === null
        ? "oggi pari al migliore di prima"
        : `oggi ${gap} ${over ? "sopra" : "sotto"} il migliore di prima`,
    /** The three runs: each one's name, and its name after «sotto». */
    run: { done: "fatto", plan: "previsto", last: "l’ultima volta" },
    than: { done: "quanto fatto", plan: "il previsto", last: "l’ultima volta" },
    week: (name: string) => `${name} in 7 giorni`,
  },
  /** A voto's two lines, the voto beside it (`line-says.ts`). */
  line: {
    score: "voto",
    name: (word: string) => `«${word}»`,
    other: (label: string, all: string) => `«${label}» (${all} in tutto)`,
  },
  /** With no variant picked in a row (`VariantRow`). */
  pickOff: {
    brands: {
      own: "Valori del cibo",
      many: "marche",
      one: "una marca",
      none: "nessuna marca scelta",
    },
    packs: {
      own: "Valori della marca",
      many: "confezioni",
      one: "una confezione",
      none: "nessuna confezione scelta",
    },
    meals: {
      own: "Valori del pasto",
      many: "ricette",
      one: "una ricetta",
      none: "nessuna ricetta scelta",
    },
  },
  mean: (n: number, many: string) => `Media di ${n} ${many}`,
  none: (none: string, each: string) => `${none} (${each})`,
  weighed: "Conta di più quella che usi di più.",
  alone: (one: string) => `Tocca ${one} per vederla sola.`,
} as const;

/** The live activity's own (`live-says.ts`, W-211); what it shares with the cube is in `SIGNS.cube`. */
export const LIVE_SIGNS = {
  on: (day: string) => `, il ${day}`,
  sides: (sx: number | null | undefined, dx: number) =>
    `lato 1 ${sx ?? "–"}, lato 2 ${dx}`,
  sideLeft: "il lato 2 è da fare",
  /** `by`: the reps over his most at that load. */
  record: (kg: string | null, by: number, best: number) =>
    by > 0
      ? `record${kg ? " a " + kg : ""}, ${by} in più di prima (${best})`
      : `pari al tuo record${kg ? " a " + kg : ""}`,
  reach: (kg: string | null, by: number, best: number) =>
    by > 0
      ? `con queste batti di ${by} il tuo record${kg ? " a " + kg : ""} (${best})`
      : `con queste pareggi il tuo record${kg ? " a " + kg : ""}`,
  gap: (v: string, done: boolean, plan: string | undefined, was: string | undefined) => {
    // in a sentence «′» is a word
    const min = (x: string) => x.replace("′", "\u00a0min");
    const than = [
      plan && `prevista ${min(plan)}`,
      was && `l’ultima volta ${min(was)}`,
    ].filter(Boolean);
    return (
      (done ? "pausa prima " : "pausa prima, prevista ") +
      min(v) +
      (than.length ? ` (${than.join(", ")})` : "")
    );
  },
  session: "questa sessione",
  nothingYet: "Questa sessione, ancora niente",
  before: "la volta prima",
  noBefore: "nessuna sessione prima con cui confrontarla",
  then: (plan: string, to: string, how: string) =>
    `Con ${plan === "1" ? "la serie" : `le ${plan} serie`} ancora da fare oggi arrivi a ${to}, ${how}.`,
  toDo: (plan: string) => `a serie finite ${plan}`,
  /** The head's strip: the time left, how far all of it is. */
  left: (min: string) => `Mancano circa ${min}`,
  noLeft: "Niente da fare",
  work: (min: number, sets: number, pace: string | null) =>
    `${min} di lavoro (${sets} serie` + (pace ? `, ${pace}\u00a0s a ripetizione)` : ")"),
  waits: (min: number) => `${min} di pause`,
  changes: (min: number) => `${min} per cambiare esercizio`,
  made: (n: number, of: number) => `fatte ${n} serie su ${of}`,
  nowOn: (name: string, n: number, of: number) => `adesso ${name}, ${n} su ${of}`,
  outOf: (n: number) =>
    n === 1 ? "un esercizio saltato non conta" : `${n} esercizi saltati non contano`,
  noWarmups: "riscaldamento escluso",
  leftOut: "Saltato",
  off: "saltato, oggi non conta",
  offSets: (n: number) =>
    n === 1 ? "la sua serie oggi non conta" : `le sue ${n} serie oggi non contano`,
} as const;

/** The signs of the day's rows, of a thing's row and of the clock (`row-says.ts`, W-267). */
export const ROW_SIGNS = {
  planned: "Previsto",
  hour: (time: string) => `alle ${time}`,
  hourAt: (time: string) => `Alle ${time}`,
  noHour: "senza orario",
  at: { morning: "al mattino", afternoon: "nel pomeriggio", evening: "di sera" },
  notMarked: "non ancora segnato",
  late: "l’ora è passata e non è segnato",
  toSave: "da salvare con la spunta",
  running: "In corso",
  since: (time: string) => `dalle ${time}`,
  notOver: "non è finito",
  fav: "Preferito",
  favWhy: "è tra quelli che registri in più giorni. Si calcola da solo.",
  bin: "Archiviato",
  binWhy: "non compare più quando aggiungi. Quello che hai registrato resta.",
  some: (planned: number, of: number) =>
    `${planned} ${planned === 1 ? "prevista" : "previste"}` +
    (planned < of ? ` su ${of}` : ""),
  oneNotMarked: "non ancora segnata.",
  someNotMarked: "non ancora segnate.",
  now: (time: string) => `Adesso, ${time}`,
  nowWhy: "sopra la riga quello che viene prima, sotto quello che deve venire.",
  fill: (add: string) => `tocca «${add}» per aggiungere qui.`,
  logged: "segnato",
  closed: "è tutto quello che hai mangiato.",
  middle: "I conti della giornata usano il valore a metà.",
  toTick: "Da confermare con la spunta.",
  orPull: "se è tutto tocca la spunta, se manca qualcosa tira la barra.",
  repeats: "si ripete",
  amountsHere: "Con le quantità di qui",
  amountsBefore: "Con le quantità di prima",
  noExact: ", senza un’ora precisa",
  atThis: "a quest’ora",
  advised: "Ore consigliate",
  proven: "con prove solide",
  chosen: (time: string, how: string | null) =>
    how === null ? `${time} è fuori.` : `${time} è dentro, ${how}.`,
  fresh: (one: string) => `${one} non ancora salvata, resta solo se confermi.`,
} as const;
