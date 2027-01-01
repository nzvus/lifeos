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
    level: "la linea",
  },
  /** The same after its name: whose number it is. */
  by: {
    goal: "scelto da te",
    worked: "stimato",
    norm: "consigliato",
    usual: "di solito",
    mean: "",
    level: "",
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
  /** The charts over time (`charts-says.ts`). */
  charts: {
    band: "la fascia",
    line: "la linea",
    dashed: "linea tratteggiata",
    before: (v: string) => `la volta prima ${v}`,
    hollow: "punto vuoto, quel giorno la linea non ha un valore",
    last: (day: string) => `ultimo punto il ${day}`,
    ahead: (when: string, v: string) =>
      `${when} atteso ${v}, e il ventaglio dice solo che non è certo.`,
    usual: (span: string, of: string) => `Di solito ${span}, ${of}.`,
    noUsual: "Il tuo solito non si sa.",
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
