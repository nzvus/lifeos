/**
 * The pieces a sign's sentence is made of (PAT-115, `sign-says.ts`): apart from `words.ts`, which is in
 * every page's first load, since only a tap says them (W-237).
 */
export const SIGNS = {
  and: " e ",
  all: "In tutto",
  state: {
    done: "fatto",
    planned: "previsto",
    late: "previsto e non segnato, l’ora è passata,",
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
  },
  /** The same after its name: whose number it is. */
  by: {
    goal: "scelto da te",
    worked: "stimato",
    norm: "consigliato",
    usual: "di solito",
    mean: "",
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
  },
  gap: (v: string, over: boolean) => `${v} ${over ? "sopra" : "sotto"}`,
  same: "pari a:",
  inside: "dentro",
  atLeast: "è il minimo, di qualche cibo non si sa",
  /** A vitamin's, a mineral's, a macro's (`nutrient-says.ts`). */
  nutrient: {
    vitamin: (letter: string) => `vitamina ${letter}`,
    need: "il fabbisogno del giorno",
    limit: "il limite del giorno",
    least: "il minimo",
    before: "prima della preparazione",
    week: (days: number | undefined) =>
      "la media della settimana" + (days === undefined ? "" : ` (${days} giorni)`),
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
  closed: "È tutto quello che hai mangiato.",
  middle: "I conti della giornata usano il valore a metà.",
  toTick: "Da confermare con la spunta.",
  orPull: "Se è tutto tocca la spunta, se manca qualcosa tira la barra.",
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
