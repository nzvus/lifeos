/**
 * The words of an exercise's and a routine's sections on the generic object page (PAT-04,
 * PAT-30; change 2026-11-07-exercise-scheda). PAT-81, PAT-93.
 */
import { F } from "@lifeos/kit";

/** An exercise's declared fields (registry, target.md §7.4): their words and their values'. */
export const EXERCISE_FIELDS = {
  pattern: "Movimento",
  equipment: "Attrezzo",
  sides: "Lati",
  muscleGroups: "Muscoli",
  loadStepKg: "Salto di carico",
  restS: "Recupero",
  setupS: "Posizionamento",
  warmup: "Riscaldamento",
  guide: "Guida",
};

export const PATTERN_WORDS: Record<string, string> = {
  horizontal_press: "Spinta orizzontale (panca, chest press)",
  vertical_press: "Spinta verticale (lento avanti)",
  horizontal_pull: "Tirata orizzontale (rematore, pulley)",
  vertical_pull: "Tirata verticale (lat machine, trazioni)",
  squat: "Squat",
  leg_press: "Leg press",
  lunge: "Affondi",
  hinge: "Stacchi, hip thrust",
  fly: "Croci",
  rear_fly: "Croci inverse",
  lateral_raise: "Alzate laterali",
  curl: "Curl bicipiti",
  triceps_extension: "Tricipiti",
  leg_curl: "Leg curl",
  leg_extension: "Leg extension",
  calf_raise: "Polpacci",
  crunch: "Crunch, addominali",
  leg_raise: "Sollevamento gambe",
  plank: "Plank (a tempo)",
  run: "Corsa (a tempo)",
  bike: "Bici (a tempo)",
  other: "Altro",
};

export const EQUIPMENT_WORDS: Record<string, string> = {
  barbell: "Bilanciere",
  dumbbell: "Manubri",
  cable: "Cavi",
  machine: "Macchina",
  bodyweight: "Corpo libero",
};

export const SIDES_WORDS: Record<string, string> = {
  both: "Insieme",
  one_at_a_time: "Un lato alla volta",
  per_side: "Insieme, carico per lato",
};

/** What a field means, under it while it is edited (PAT-61). */
export const EXERCISE_HELP: Record<string, string> = {
  sides:
    "Un lato alla volta: ogni lato è una serie. Carico per lato: scrivi il peso di un lato, l'app conta il doppio.",
  muscleGroups:
    "Il principale per primo, poi fino a tre secondari, separati da virgola (chest, triceps…).",
  loadStepKg:
    "Il salto più piccolo che puoi fare. Vuoto: dall'attrezzo (manubri a coppie, macchina 5 kg, cavi 2,5 kg, bilanciere 2,5 kg).",
  restS: "Vuoto: la tua media, poi quella consigliata.",
  setupS: "Il tempo per mettersi in posizione prima della serie. Vuoto: 5 s.",
  warmup: "No: niente serie di riscaldamento proposte.",
};

export const training = {
  /** Gym: the session's box live (PAT-63, TR-07). */
  gym: {
    place: "Palestra",
    row: "La serie di adesso",
    /** Round K (W-111…W-113): the head's score, the chart card's views, the foot's words. */
    scoreOpen: "Il voto: aprilo",
    nextView: "Vista successiva",
    chips: "Gli esercizi",
    bars: "Le serie",
    repsShort: "rip",
    tonLast: (t: string) => t + " t l’ultima",
    sessions: (name: string) => name + " nel tempo",
    week: "Settimana",
    weekUnit: "serie",
    today: "Oggi",
    todayUnit: "t · l’ultima",
    minutes: "′",
    toDo: "da fare",
    session: "La sessione",
    count: "serie",
    countOf: (made: number, total: number) => made + " di " + total,
    set: (n: number, of: number) => "serie " + n + " di " + of,
    warm: (n: number, of: number) => "riscaldamento " + n + " di " + of,
    side: ["cambia lato", "lato 1", "lato 2"],
    /** Why a proposed set asks what it asks (W-211): said when it is touched, two lines at most.
     * Never «sale»: the tile draws it as the nutrient (`ABOUT_TERMS`). `kg` and `from` are
     * written already («2 × 8 kg»); the rule ends the sentence. */
    why: {
      range: (range: string) => "· fascia " + range,
      repsRange: (range: string) => range + " ripetizioni",
      rises: (hi: number) =>
        "il carico aumenta quando tutte le serie arrivano a " + hi + ".",
      risesHeavy: (hi: number, kg: string) =>
        "il carico aumenta quando le serie a " + kg + " arrivano a " + hi + ".",
      risesOne: (hi: number) =>
        "il carico aumenta quando arrivano tutte a " + hi + " allo stesso peso.",
      repsOnly: (hi: number) =>
        "qui salgono le ripetizioni, fino a " + hi + " per serie.",
      more: (reps: string, n: number) =>
        reps + ", " + (n === 1 ? "una" : n) + " in più: ",
      same: (reps: string) => reps + " come l’ultima volta: ",
      top: (reps: string) => reps + ", già in cima: ",
      again: (reps: string, were: string) =>
        reps + ", come la serie prima: l’ultima volta erano " + were + ".",
      up: (kg: string, from: string, hi: number, reps: string, heavy: boolean) =>
        kg +
        " invece di " +
        from +
        (heavy ? ": le più pesanti" : ": tutte le serie") +
        " erano arrivate a " +
        hi +
        ". Ora bastano " +
        reps +
        ".",
      lighter: (kg: string) =>
        kg + ", come l’ultima volta: aumenta solo il carico delle serie prima.",
      down: (kg: string, from: string, lo: number, half: boolean) =>
        (half ? "Metà carico, " : "Meno carico, ") +
        kg +
        " invece di " +
        from +
        ": per due volte una serie al limite sotto le " +
        lo +
        ".",
      addLoad: (hi: number, reps: string) =>
        "Erano tutte a " + hi + ": aggiungi peso, così bastano " + reps + ".",
      effort: (reps: string, lo: number) =>
        reps +
        ", stesso carico: l’ultima volta una serie era al limite sotto le " +
        lo +
        ".",
      start: "Si parte dal basso della fascia, con un carico che ne lasci 2 o 3.",
      startTime: "Si parte dal basso della fascia.",
      free: "Un punto di partenza: il carico lo scegli tu.",
      asIs: "Come l’ultima volta: per questo esercizio l’app non ha una fascia.",
      time: (now: string, was: string, pct: number) =>
        now + " invece di " + was + ", " + pct + " % in più.",
      timeTop: (now: string) => now + ": il massimo che l’app propone.",
      warm: (kg: string, pct: number) =>
        kg + ", " + pct + " % della prima serie vera: prepara, non conta nel volume.",
    },
    rest: "pausa",
    restOver: "pausa finita",
    restLess: "pausa: 15 secondi in meno",
    restMore: "pausa: 15 secondi in più",
    setup: "in posizione",
    setupLess: "in posizione: un secondo in meno",
    setupMore: "in posizione: un secondo in più",
    go: "Via",
    left: (min: string) => "≈ " + min,
    of: " di ",
    load: "carico",
    perDumbbell: "per manubrio",
    reps: "ripetizioni",
    seconds: "secondi",
    recordAt: (kg: string) => "record a " + kg,
    rir: "RIR",
    rirNone: "—",
    rirOptions: ["0 · al limite", "1 · quasi", "2 · buona", "3 · comoda", "4+ · facile"],
    ready: "come ti senti",
    readyOptions: ["1 · a pezzi", "2 · stanco", "3 · normale", "4 · bene", "5 · al top"],
    then: "poi",
    after: "dopo",
    done: "Serie fatta",
    start: (n: number) => "Serie " + n,
    startWarm: (n: number) => "Riscaldamento " + n,
    startAria: "Inizia: ",
    cancel: "Annulla",
    warmChip: "Riscaldamento",
    // the foot's counts (Q-376 (a)): how many set and warm-ups the lit exercise has today
    sets: "serie",
    warmups: "riscaldamento",
    less: (what: string) => what + ": meno",
    more: (what: string) => what + ": più",
    how: "Come valutiamo",
    adviceScore: "voto",
    adviceNone: "niente perso finora",
    adviceAdd: "da aggiungere",
    adviceBefore: "prima",
    /** What to do about the criterion that lost most (Q-121 (a); TR-31, TR-50, TR-32). */
    advice: {
      progression: "una ripetizione in più sulla serie più debole",
      volume: "fai tutte le serie previste",
      effort: "segna il RIR sull’ultima serie di ogni esercizio",
      rests: "tieni le pause tra 1 e 3 minuti",
      holding: "allunga la pausa prima dell’ultima serie",
      constancy: "allena il suo muscolo ogni settimana",
    },
    skip: "Salta",
    back: "Rimetti",
    swap: "Cambia",
    add: "Aggiungi",
    leave: "Lascia",
    close: "Chiudi",
    finish: "Finisci",
    resume: "Riprendi",
    remove: "Elimina la sessione",
    removeAsk: "Eliminare la sessione?",
    removeDetail: "Resta 30 giorni nel cestino.",
    fixed: "Fatto",
    /** A past set lit: the key closes it, and says which one by its hour (W-105). */
    fixedAt: (hm: string) => "Fatto · " + hm,
    take: "Togli",
    find: "Cerca un esercizio",
    findSwap: (name: string) => "Cambia «" + name + "» con…",
    saved: (warm: boolean) => (warm ? "Riscaldamento salvato" : "Serie salvata"),
    notSaved: "Non è stato salvato. Riprova.",
    gone: "Questa serie non c’è più.",
    skipped: (name: string) => "Saltato · " + name,
    dropped: (name: string) => "Tolto · " + name,
    taken: (name: string) => "Serie tolta · " + name,
    drop: "Togli",
    heldRow: "Cosa fare dell'esercizio",
    heldHead: "Cosa fare della sessione",
    swapped: (a: string, b: string) => a + " → " + b,
    context: {
      slept: "sonno",
      kcal: "kcal nelle 24 h",
      carbs: "carbo nelle 3 h",
      coffee: "caffè prima",
      creatine: "creatina",
    },
  },
  exercise: {
    sessions: (n: number) => F.plural(n, "sessione", "sessioni"),
    best: "Forza stimata",
    maxLoad: "Carico massimo",
    recordAt: (kg: string) => "Record a " + kg,
    recordReps: "Più ripetizioni",
    reps: (n: number) => F.plural(n, "ripetizione", "ripetizioni"),
    recordsSoon: "I record arrivano dalla terza sessione.",
    log: "Sessioni",
    never: "Ancora mai fatto.",
    /** Its box in the Library (Deliver ③): the trend's caption. */
    e1rmTrend: (n: number) => "e1RM, le ultime " + n + " sessioni",
    noSet: "nessuna serie",
    notInRoutine: "In nessuna scheda.",
    usedIn: "Le schede con questo esercizio",
    /** Its open box in the Library (his §329; PAT-105, PAT-107, VIS-111): tiles only. */
    box: {
      misure: "Le sue misure",
      trend: "Andamento",
      trendFew: (n: number) => n + " su 3",
      /** Its time chart (VIS-115): its lines, its windows. */
      chart: {
        name: "Forza, volume e voto nel tempo",
        forza: "Forza",
        volume: "Volume",
        voto: "Voto",
        window: "ultimi {n} giorni",
      },
      stable: "stabile",
      perMonth: (pct: string) => pct + " al mese",
      record: "Record",
      usual: "Di solito",
      sets: "Serie",
      repsShort: "Ripetizioni",
      load: "Carico",
      muscle: "Muscolo",
      also: "Anche",
      yes: "Sì",
      no: "No",
      routines: "Le sue schede",
      routineUses: (n: number) => F.plural(n, "volta", "volte") + " in 90 g",
      halves: { sessions: "Sessioni", guide: "Guida", usedIn: "Usato in" },
      noGuide: "Nessuna guida scritta.",
    },
  },
  routine: {
    // a session's time chart (VIS-115, Q-182 (a)): its routine's sessions
    chart: { name: "Volume e voto nel tempo", volume: "Volume", voto: "Voto" },
    // the first tile of a routine's sessions: what it will ask next time (Q-435 (a))
    next: "La prossima",
    newTitle: "Nuova scheda",
    list: "Le tue schede",
    none: "Ancora nessuna scheda: componila qui, o salvala da una sessione.",
    add: "+ Nuova scheda",
    name: "Nome della scheda",
    namePlaceholder: "per esempio: Push",
    exercises: "Esercizi",
    find: "Cerca un esercizio",
    empty: "Cerca un esercizio e toccalo: l'ordine è quello della sessione.",
    save: "Salva la scheda",
    start: "Inizia",
    compose: "Cambia gli esercizi",
    meta: (n: number, uses: number) =>
      F.plural(n, "esercizio", "esercizi") +
      " · " +
      F.plural(uses, "volta", "volte") +
      " in 90 giorni",
    errors: {
      name: "Dai un nome alla scheda.",
      taken: "Hai già una scheda con questo nome.",
      lines: "Aggiungi almeno un esercizio.",
      gone: "Questa scheda non c'è più.",
    },
  },
} as const;
