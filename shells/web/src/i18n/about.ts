/**
 * i18n/about.ts — what each declared thing is and what it changes in the app, said once (Q-304 (a),
 * Q-316 (a); change 2026-12-04-stato §4): «cos'è · cosa tocca». One entry per thing the code
 * declares — a food group, a nutrient, later the preps, the exercise values, the tipi and entries —
 * keyed `<family>:<key>`. `about.test.ts` lists every declared thing; one with no text stands in
 * `about-baseline.json`, which only shrinks. The score criteria are said in `judgements.ts`.
 * `touches` names only what the code reads (checked 4 Dec: `core/food/score.ts`,
 * `features/day/score.ts`, `features/day/nutrients.ts`, `core/day/read.ts`).
 */
import { MODEL_WORDS } from "./judgements";

type About = {
  /** Its name, where no place gives one (a nutrient): its tile says it first, in bold (PAT-51),
   * so no text begins with the name of its own thing (`about.test.ts`). */
  name?: string;
  /** «Cos'è»: one sentence. */
  what: string;
  /** The same, each half with its name: a grown tile draws them apart (kit `AboutTiles`). */
  says?: readonly (readonly [name: string, text: string])[];
  /** «Cosa tocca»: where the app uses it. */
  touches: string;
  /** Where the words come from. */
  source?: string;
  /** The score's criterion that reads it, «model.part»: its tile's «?» (W-116); else its family's;
   * null: no criterion reads it, so it has no «?» (Q-649 (a): one stays, on a box with a voto). */
  judged?: string | null;
};

/** A group picks the food's drawing (`DRAWING_FIELDS`) and counts in a meal's «Varietà». */
const GROUP_TOUCHES =
  "Il disegno del cibo e la «Varietà» del pasto, quando porta almeno il 10 % delle sue kcal.";
const FOODEX2 = "EFSA FoodEx2, livello 1, raggruppato";
const group = (what: string, touches = GROUP_TOUCHES): About => ({
  what,
  touches,
  source: FOODEX2,
});

const GROUPS: Record<string, About> = {
  meat: group("Carni di animali terrestri, fresche o lavorate, salumi compresi."),
  fish: group("Pesci, molluschi e crostacei, freschi, surgelati o in scatola."),
  eggs: group("Anche i piatti in cui l'uovo è l'ingrediente principale."),
  dairy: group("Latte, yogurt, formaggi e gli altri derivati del latte."),
  legumes: group(
    "Semi secchi di leguminose: ceci, fagioli, lenticchie, piselli; la soia a parte.",
  ),
  soy: group("I semi e i loro derivati: tofu, tempeh, bevanda di soia."),
  grains_whole: group(
    "Con tutto il chicco, crusca e germe: pasta e pane integrali, avena, riso integrale.",
  ),
  grains_refined: group("Senza crusca e germe: pasta, pane e riso bianchi, farina 00."),
  tubers: group("Patate e gli altri tuberi ricchi di amido."),
  veg: group("Ortaggi, verdure a foglia e funghi."),
  fruit: group("Fresca, surgelata o essiccata."),
  nuts: group(
    "Frutta a guscio e semi oleosi, e le loro creme: noci, mandorle, arachidi, sesamo.",
  ),
  oils: group("Oli, burro e gli altri grassi da condimento."),
  sweets: group("Zucchero, miele, dolciumi, biscotti e dolci."),
  drinks: group("Acqua, caffè, tè, succhi, bibite."),
  supplements: group("Proteine in polvere, creatina, vitamine in dose."),
  herbs: group(
    "Erbe aromatiche e spezie, in piccole quantità.",
    "Il disegno del cibo; da solo non ha un voto. Nella «Varietà» conta solo oltre il 10 % delle kcal.",
  ),
  sauces: group("Quelli pronti: passata, pesto, maionese, ketchup."),
};

const LABEL = "Reg. UE 1169/2011 (etichetta)";
const DAY_BAR = "la sua barra nel giorno";

const BASE: Record<string, About> = {
  kcal: {
    name: "Kcal",
    what: "L'energia, per 100 g.",
    touches:
      "La «Porzione» del pasto e il bersaglio del giorno; il voto misura tutto il resto ogni 100 kcal.",
    source: LABEL,
  },
  protein: {
    name: "Proteine",
    what: "Il totale, per 100 g.",
    touches: `«Densità di nutrienti» (pesate per qualità), «Sazietà», «Porzione», ${DAY_BAR}.`,
    source: "FAO 2013 (DIAAS)",
  },
  carbs: {
    name: "Carboidrati",
    what: "I disponibili, per 100 g: la fibra è a parte.",
    touches: `«Qualità dei carboidrati» (grammi per grammo di fibra), ${DAY_BAR}.`,
    source: LABEL,
  },
  sugars: {
    name: "Zuccheri",
    what: "Il totale, per 100 g: liberi e naturali insieme.",
    touches:
      "La sua barra nel giorno; il voto conta solo i liberi (i tipi dei carboidrati).",
    source: LABEL,
  },
  fat: {
    name: "Grassi",
    what: "Il totale, per 100 g.",
    touches: `«Qualità dei grassi» (dai suoi tipi), ${DAY_BAR}.`,
    source: LABEL,
  },
  saturatedFat: {
    name: "Grassi saturi",
    what: "Il totale, per 100 g.",
    touches: `«Limiti rispettati» del pasto, ${DAY_BAR}.`,
    source: "OMS 2023: meno del 10 % delle kcal",
  },
  fibre: {
    name: "Fibra",
    what: "Quella alimentare, per 100 g.",
    touches: `«Densità di nutrienti», «Sazietà», «Qualità dei carboidrati», ${DAY_BAR}.`,
    source: "EFSA 2010: 25 g al giorno",
  },
  salt: {
    name: "Sale",
    what: "Il totale, per 100 g: il sodio per 2,5.",
    touches: `«Limiti rispettati» del pasto (come sodio), ${DAY_BAR}.`,
    source: "OMS 2012: meno di 5 g al giorno",
  },
  nova: {
    name: "NOVA",
    what: "Quanto è trasformato: da 1, non trasformato, a 4, ultra-trasformato.",
    touches: "niente: si vede accanto al pasto, fuori dal voto.",
    source: "Monteiro 2019 (NOVA)",
  },
};

/** A food's NOVA class: shown, read by no criterion. */
const nova = (what: string): About => ({
  what,
  touches: BASE["nova"]!.touches,
  source: BASE["nova"]!.source!,
  judged: null,
});
const NOVAS: Record<string, About> = {
  1: nova("Com'è in natura, o solo macinato o surgelato."),
  2: nova("Si ricava dai cibi e serve a cucinarli: olio, burro, zucchero, sale."),
  3: nova("Con sale, olio o zucchero aggiunti: pane, formaggio."),
  4: nova("Ricetta industriale con aromi, emulsionanti, dolcificanti."),
};

const FAO = "FAO 2013 (DIAAS)";
const CARBS_Q = "«Qualità dei carboidrati»";
const FAT_Q = "«Qualità dei grassi»: insaturi contro saturi, almeno 2 a 1";
const FIBRE_PART = "Una parte della barra della fibra del giorno.";

const KINDS: Record<string, About> = {
  protein_high: {
    name: "Proteine di qualità alta",
    what: "DIAAS 100 o più: uova, latte, carne, pesce.",
    touches: "«Densità di nutrienti», per intero.",
    source: FAO,
  },
  protein_medium: {
    name: "Proteine di qualità media",
    what: "DIAAS 75–99: soia, ceci, piselli.",
    touches: "«Densità di nutrienti», all'80 %.",
    source: FAO,
  },
  protein_low: {
    name: "Proteine di qualità bassa",
    what: "DIAAS sotto 75: cereali, frutta secca.",
    touches: "«Densità di nutrienti», al 60 %.",
    source: FAO,
  },
  carbs_whole: {
    name: "Amidi integrali",
    what: "Da cereali integrali e da cibi non raffinati.",
    touches: `${CARBS_Q}: la parte buona, piena da tre quarti dei carboidrati.`,
    source: "kinds.md; FoodEx2",
  },
  carbs_refined: {
    name: "Amidi raffinati",
    what: "Da cereali raffinati: pane, pasta, riso bianchi.",
    touches: `${CARBS_Q}: abbassano la parte buona.`,
    source: "kinds.md; FoodEx2",
  },
  carbs_intrinsic: {
    name: "Zuccheri di frutta e latte",
    what: "Quelli dentro il cibo intero: frutta, verdura, e quelli del latte.",
    touches: `${CARBS_Q}: contano come parte buona; non sono un limite.`,
    source: "OMS 2015",
  },
  carbs_free: {
    name: "Zuccheri liberi",
    what: "Quelli aggiunti, più miele, sciroppi e succhi.",
    touches: "«Limiti rispettati»: meno del 10 % delle kcal del giorno.",
    source: "OMS 2015",
  },
  fat_mufa: {
    name: "Grassi monoinsaturi",
    what: "Olio d'oliva, avocado, frutta secca.",
    touches: FAT_Q + ".",
    source: "AHA",
  },
  fat_pufa6: {
    name: "Omega-6",
    what: "Grassi polinsaturi: oli di semi, noci.",
    touches: FAT_Q + "; una sua fascia nel giorno.",
    source: "AHA; EFSA 2010",
  },
  fat_n3: {
    name: "Omega-3",
    what: "ALA da semi e noci, EPA e DHA dal pesce.",
    touches: `«Densità di nutrienti», ${FAT_Q}; una sua fascia nel giorno.`,
    source: "EFSA 2010: ALA 0,5 % delle kcal",
  },
  fat_sfa: {
    name: "Grassi saturi",
    what: "Un tipo dei grassi.",
    touches: FAT_Q + ": il lato da tenere basso.",
    source: "AHA",
  },
  fat_trans: {
    name: "Grassi trans",
    what: "Industriali, da oli parzialmente idrogenati, e naturali di latte e carne.",
    touches: "«Limiti rispettati»; una sua fascia nel giorno: il meno possibile.",
    source: "OMS 2023: sotto l'1 % delle kcal",
  },
  fibre_insoluble: {
    name: "Fibra insolubile",
    what: "Crusca, bucce, verdure. Dà volume, regola l'intestino.",
    touches: FIBRE_PART,
    source: "EFSA 2010",
  },
  fibre_resistant: {
    name: "Amido resistente",
    what: "Arriva al colon; pasta e patate cotte e raffreddate, legumi.",
    touches: FIBRE_PART,
    source: "EFSA 2010",
  },
  fibre_betaglucan: {
    name: "Beta-glucani",
    what: "Fibra solubile di avena e orzo; abbassa il colesterolo LDL.",
    touches: FIBRE_PART,
    source: "EFSA 2011: 3 g al giorno",
  },
  fibre_pectin: {
    name: "Pectina",
    what: "Fibra solubile della frutta, mele e agrumi; forma un gel.",
    touches: FIBRE_PART,
    source: "EFSA 2010",
  },
  fibre_inulin: {
    name: "Inulina",
    what: "Fibra prebiotica di cicoria, carciofi, cipolla. Nei valori di prima può contenere anche i FOS.",
    touches:
      "Una parte della barra della fibra; una sua fascia nel giorno, fino a 10 g, perché troppa gonfia.",
    source: "Bonnema 2010 (26 persone)",
  },
  fibre_fos: {
    name: "FOS",
    what: "Frutto-oligosaccaridi: inulina a catena corta, spesso aggiunta a barrette e integratori.",
    touches:
      "Una parte della barra della fibra; una sua fascia nel giorno, fino a 5 g, perché gonfiano prima dell’inulina.",
    source: "Bonnema 2010 (26 persone)",
  },
  fibre_gos: {
    name: "GOS",
    what: "Galatto-oligosaccaridi, fibra prebiotica dei legumi.",
    touches: FIBRE_PART,
    source: "EFSA 2010",
  },
};

const DRV = "EFSA, valori di riferimento (DRV)";
/** `DENSITY_MICROS` in `core/food/score.ts`: they count in the score as well as in the day. */
const DENSE = "«Densità di nutrienti» del pasto e il cielo dei micro del giorno.";
const SKY = "Il cielo dei micro del giorno.";
/** A micro's two halves, each with its name on its grown tile (PAT-13): what it is for, what has it. */
const micro = (name: string, does: string, foods: string, touches = DENSE): About => ({
  name,
  what: `Serve a: ${does}. Sta in: ${foods}.`,
  says: [
    ["serve a", does],
    ["sta in", foods],
  ],
  touches,
  source: DRV,
});

const MICROS: Record<string, About> = {
  vitA: micro(
    "Vitamina A",
    "vista, pelle, difese",
    "fegato, latticini; carote e verdure arancioni",
  ),
  vitC: micro(
    "Vitamina C",
    "difese, collagene, assorbire il ferro dei vegetali",
    "agrumi, peperoni, kiwi; la cottura ne toglie",
  ),
  vitD: micro(
    "Vitamina D",
    "ossa e muscoli",
    "pesce grasso e uova. Viene soprattutto dal sole, che qui non conta: per questo non entra tra i «coperti»",
  ),
  vitE: micro(
    "Vitamina E",
    "proteggere i grassi delle cellule",
    "oli, frutta secca, semi",
    SKY,
  ),
  vitK: micro(
    "Vitamina K",
    "coagulazione del sangue, ossa",
    "verdure a foglia verde, broccoli",
    SKY,
  ),
  choline: micro(
    "Colina",
    "fegato, membrane delle cellule, nervi",
    "uova, carne, pesce, legumi. Il corpo ne fa un po', non abbastanza",
    SKY,
  ),
  zn: micro(
    "Zinco",
    "difese, pelle, ormoni",
    "carne, formaggi, legumi, cereali integrali; i fitati di avena e semi ne fanno assorbire meno, e l'obiettivo ne tiene conto",
    SKY,
  ),
  b12: micro("Vitamina B12", "sangue e nervi", "solo cibi animali o integratori", SKY),
  folate: micro("Folati (B9)", "la formazione delle cellule", "verdure a foglia, legumi"),
  ca: micro("Calcio", "ossa e muscoli", "latticini, acque calciche, verdure a foglia"),
  fe: micro(
    "Ferro",
    "portare l'ossigeno",
    "carne, legumi; dai vegetali se ne assorbe meno",
  ),
  mg: micro(
    "Magnesio",
    "muscoli, nervi, energia",
    "frutta secca, cereali integrali, legumi",
  ),
  k: micro("Potassio", "pressione e muscoli", "patate, legumi, frutta, verdura"),
  na: micro(
    "Sodio",
    "l'equilibrio dei liquidi",
    "il sale, quasi tutto",
    "Il cielo dei micro del giorno; nel voto del pasto il sodio si legge dal sale.",
  ),
  i: micro("Iodio", "la tiroide", "sale iodato, pesce, latticini", SKY),
  se: micro(
    "Selenio",
    "difese antiossidanti, tiroide",
    "pesce, uova, noci del Brasile",
    SKY,
  ),
};

const COMPOUNDS: Record<string, About> = {
  caffeine: {
    name: "Caffeina",
    what: "Il totale, per 100 g: caffè, tè, energy drink.",
    touches:
      "La sua barra nel giorno: al massimo 400 mg al giorno e 200 mg per volta; l'ultima dose lontana dal sonno.",
    source: "EFSA 2015; Gardiner 2023",
  },
  creatine: {
    name: "Creatina",
    what: "Il totale, per 100 g: integratore, carne, pesce.",
    touches:
      "Le riserve del muscolo giorno per giorno: piene in 3–4 settimane a 3–5 g al giorno.",
    source: "Hultman 1996; ISSN 2017",
  },
  taurine: {
    name: "Taurina",
    what: "Il totale, per 100 g: energy drink, carne, pesce.",
    touches: "La sua barra nel giorno: al massimo 3 g al giorno.",
    source: "Shao e Hathcock 2008; EFSA 2009",
  },
  alcohol: {
    name: "Alcol",
    what: "Grammi di alcol, per 100: un’unità ne ha 12, un bicchiere di vino.",
    touches:
      "La sua barra nel giorno: zero è il meglio, mai punti. Fino a 2 unità (uomo) o 1 (donna, dai 65 anni) il rischio è basso, non nullo.",
    source: "CREA 2018; OMS Europa 2023",
  },
  epa_dha: {
    name: "EPA + DHA",
    what: "Gli omega-3 del pesce, per 100: quelli delle noci (ALA) il corpo li trasforma poco.",
    touches:
      "La sua barra nel giorno: 250 mg al giorno, giudicati sulla media della settimana.",
    source: "EFSA 2010",
  },
};

/**
 * A set's values and its times (the live gym's foot, W-115): what reads them checked 5 Dec —
 * `core/engines/training/score.ts` (progressi, recuperi, sforzo), `progression.ts`,
 * `engines/expenditure/training.ts`, `features/training/gym-k.ts`, `gym-control.ts` `serieEnd`.
 */
const SET: Record<string, About> = {
  reps: {
    judged: "session.progression",
    what: "Le ripetizioni di una serie: quante volte alzi il carico senza fermarti.",
    touches:
      "La forza stimata (fino a 10 ripetizioni), il volume, la serie giudicata contro il piano e i «progressi» del voto.",
    source: "Epley 1985; Reynolds 2006",
  },
  side: {
    judged: "session.progression",
    what: "Le ripetizioni di un lato solo. La metà accesa dice quale: a sinistra il primo lato, a destra il secondo.",
    touches:
      "Ogni lato ha il suo numero e il suo colore sulla barra; la serie vale quanto il lato che ne ha fatte meno.",
  },
  load: {
    judged: "session.progression",
    what: "Il carico della serie, in kg.",
    touches:
      "La forza stimata, il volume (carico × ripetizioni), le tonnellate contro l'ultima volta e il carico proposto la prossima.",
  },
  rir: {
    judged: "session.effort",
    what: "Ripetizioni in riserva: quante ne avresti fatte ancora prima di cedere; 0 è il cedimento.",
    touches:
      "Lo «sforzo» del voto, il carico proposto la prossima volta e le kcal della sessione.",
    source: "Zourdos 2016; Helms 2016",
  },
  // the foot's counts (Q-376 (a)); read in Gym.tsx (`withSets`, the ramp); the set saved on the
  // session's exercise, `scoredExercise` sizes the proposed ones by it (Q-379 (a))
  count: {
    judged: "session.volume",
    what: "Quante serie di questo esercizio fai oggi: + ne aggiunge una, − toglie l'ultima da fare.",
    touches:
      "Le serie da fare nel grafico e sulla tile, e il «volume» del voto: conta le serie fatte contro queste (90–120 %).",
  },
  warmups: {
    judged: "session.volume",
    what: "Le serie leggere prima della prima serie vera, più pesanti una dopo l'altra.",
    touches:
      "I carichi del riscaldamento proposti e le loro pause; non contano nel «volume» del voto.",
  },
};

const TIMES: Record<string, About> = {
  "session_exercise.restS": {
    judged: "session.rests",
    what: "La pausa prevista prima di ogni serie di questo esercizio, oggi.",
    touches:
      "Il conto alla rovescia della pausa, il blocco della pausa nel grafico e i «recuperi» del voto (ogni pausa tra 1 e 3 minuti).",
  },
  "session_exercise.sets": {
    judged: "session.volume",
    what: "Le serie di questo esercizio che fai oggi, quando non sono quelle proposte.",
    touches:
      "Le serie da fare nella sessione e il «volume» del voto, che conta le fatte contro queste.",
  },
  "exercise.setupS": {
    judged: "session.rests",
    what: "I secondi tra il tuo tocco e la serie: arrivare al telefono, mettersi in posizione.",
    touches: "L'ora di fine salvata per ogni serie, e quindi le pause misurate.",
  },
};

const SESSION: Record<string, About> = {
  readiness: {
    judged: "session.volume",
    what: "Come ti senti prima della prima serie, da 1 (a pezzi) a 5 (al top).",
    touches:
      "Con 1 o 2 il «volume» del voto chiede una serie in meno per esercizio: un giorno stanco non è punito.",
  },
};

/**
 * The exercise's own things (Q-375 (a): the gym's first): what reads them checked 5 Dec —
 * pattern: `progression.ts` `GUIDES` (reps, set, pausa, warm-ups, how it grows),
 * `expenditure/classes.ts` (the kcal), the drawing (`gym-types` `of`); muscle: the part's name in
 * the session's chart (`session-cube`), `history.ts` hard set before for the same muscles (the
 * force's trend, `trend.ts`), `sets.ts` the load ×3 check; equipment: `equipment.ts` `stepFor` (one
 * tap of load), the drawing; sides: `equipment.ts` `SIDES`, `advice.ts` `unilateralRests`.
 */
const PATTERN_TOUCHES =
  "Le ripetizioni (dell'app*), le serie e la pausa proposte, se cresce a carico, ripetizioni o tempo, il riscaldamento, le kcal della sessione e il suo disegno.";
const NSCA = "NSCA, Essentials of Strength Training and Conditioning, 4ª ed. (2016)";
const pattern = (what: string): About => ({
  judged: "session.progression",
  what,
  touches: PATTERN_TOUCHES,
  source: NSCA,
});

const PATTERNS: Record<string, About> = {
  horizontal_press: pattern(
    "Spingi il peso via dal petto, in avanti: panca piana, chest press, piegamenti.",
  ),
  vertical_press: pattern("Spingi il peso sopra la testa: lento avanti, shoulder press."),
  horizontal_pull: pattern(
    "Tiri il peso verso il busto, in orizzontale: rematori, pulley.",
  ),
  vertical_pull: pattern("Tiri dall'alto verso il petto: trazioni, lat machine."),
  squat: pattern(
    "Pieghi anche e ginocchia insieme con il busto dritto: squat, goblet squat.",
  ),
  leg_press: pattern("Spingi una pedana con le gambe, la schiena appoggiata: leg press."),
  lunge: pattern("Una gamba avanti e scendi: affondi, split squat, step-up."),
  hinge: pattern(
    "Pieghi le anche, schiena dritta e ginocchia quasi ferme: stacchi, hip thrust.",
  ),
  fly: pattern("Chiudi le braccia tese davanti al petto: croci, pec deck."),
  rear_fly: pattern(
    "Apri le braccia tese all'indietro: croci inverse, reverse pec deck.",
  ),
  lateral_raise: pattern("Alzi le braccia di lato fino alle spalle: alzate laterali."),
  curl: pattern("Pieghi il gomito portando il peso verso la spalla: curl."),
  triceps_extension: pattern(
    "Distendi il gomito contro il peso: pushdown, french press.",
  ),
  leg_curl: pattern("Pieghi il ginocchio contro il peso, gamba dietro: leg curl."),
  leg_extension: pattern("Distendi il ginocchio contro il peso, seduto: leg extension."),
  calf_raise: pattern("Sali sulle punte contro il peso: calf raise."),
  crunch: pattern(
    "Avvicini il petto al bacino arrotolando la schiena: crunch, macchina addominali.",
  ),
  leg_raise: pattern("Alzi le gambe verso il petto: leg raise, appeso o a terra."),
  plank: pattern(
    "Tieni il corpo dritto e fermo sugli avambracci: plank; si misura in secondi.",
  ),
  run: pattern("All'aperto o sul tapis roulant; si misura in minuti."),
  bike: pattern("Anche la cyclette; si misura in minuti."),
};

const MUSCLE_TOUCHES =
  "Il grafico della sessione; le serie dure, nella tendenza della forza.";
const muscle = (what: string): About => ({
  judged: "session.progression",
  what,
  touches: MUSCLE_TOUCHES,
  source: "Gray's Anatomy, 42ª ed. (2020)",
});

const MUSCLES: Record<string, About> = {
  chest: muscle("Il gran pettorale: porta il braccio avanti e verso il centro."),
  front_delts: muscle("Alza il braccio davanti a te."),
  side_delts: muscle("Alza il braccio di lato; fa le spalle larghe."),
  rear_delts: muscle("Porta il braccio indietro."),
  triceps: muscle("Dietro il braccio: distende il gomito."),
  biceps: muscle("Davanti al braccio: piega il gomito e gira il palmo in su."),
  forearms: muscle("Chiudono la mano e muovono il polso; tengono la presa."),
  lats: muscle("Il gran dorsale: tira il braccio giù e indietro; fa la schiena larga."),
  upper_back: muscle(
    "Trapezio e romboidi, tra le scapole: avvicinano e abbassano le scapole.",
  ),
  lower_back: muscle("Gli erettori della colonna, in basso: tengono la schiena dritta."),
  abs: muscle("Il retto dell'addome: avvicina il petto al bacino."),
  obliques: muscle("Sui fianchi: ruotano e piegano il busto di lato."),
  glutes: muscle("Distendono l'anca, come quando ti alzi."),
  quads: muscle("Davanti alla coscia: distende il ginocchio."),
  hamstrings: muscle("Dietro la coscia: piegano il ginocchio e distendono l'anca."),
  adductors: muscle("All'interno della coscia: chiudono le gambe."),
  calves: muscle("Ti portano sulle punte."),
};

const EQUIPMENT_TOUCHES =
  "Di quanto cambia il carico a ogni tocco di − e +, e il disegno dell'esercizio.";
const equipment = (what: string, touches = EQUIPMENT_TOUCHES): About => ({
  judged: "session.progression",
  what,
  touches,
});

const EQUIPMENTS: Record<string, About> = {
  barbell: equipment(
    "Con i dischi: carichi il totale.",
    "Di base il carico cresce di 2,5 kg dai 20 kg in su, di 1 kg sotto, se non ne hai segnato un altro; e il disegno dell'esercizio.",
  ),
  dumbbell: equipment(
    "Uno per mano: il carico è quello di uno.",
    "Il carico sale al manubrio dopo: quello della tua rastrelliera se l'hai segnata, se no 1 kg sotto i 10 kg e 2 kg da lì; e il disegno.",
  ),
  cable: equipment(
    "Con la carrucola e il pacco pesi.",
    "Di base il carico cresce di 2,5 kg a tocco, se non ne hai segnato o imparato un altro; e il disegno dell'esercizio.",
  ),
  machine: equipment(
    "Guidata, con il pacco pesi o i dischi.",
    "Di base il carico cresce di 5 kg a tocco, se non ne hai segnato o imparato un altro; e il disegno dell'esercizio.",
  ),
  bodyweight: equipment("Il tuo peso, senza attrezzi o con un peso in più."),
};

const SIDES_TOUCHES =
  "Solo «un lato alla volta» cambia la sessione: il tempo della serie conta i due lati, con la pausa tra un lato e l'altro.";
const sides = (what: string): About => ({
  judged: "session.rests",
  what,
  touches: SIDES_TOUCHES,
});

const SIDES: Record<string, About> = {
  both: sides("I due lati lavorano insieme: una serie è un'unica volta."),
  one_at_a_time: sides("Ogni lato fa la sua serie, poi l'altro."),
  per_side: sides("Scrivi il carico di un lato: il totale è il doppio."),
};

/**
 * The live gym's chart, its parts (Q-375 (a)): read 5 Dec — `gym-k.ts` (`JUDGE`: reps, pausa,
 * tonnellate; `sessionView`), `session-cube.ts` (`WEEK_BAND` 10–20), `exercise-trend.ts` (Strength =
 * best e1RM, Volume = set in 7 days), `core/training/plan.ts` (proposed from the last time).
 */
const CHART: Record<string, About> = {
  forza: {
    judged: "session.progression",
    what: "La forza stimata di ogni sessione: il massimo su una ripetizione (e1RM) dalla tua serie migliore. Cerchio vuoto: la serie migliore ha oltre 10 ripetizioni o è senza peso, niente stima.",
    touches: "La linea Forza e la tendenza della forza dell'esercizio.",
    source: "Epley 1985",
  },
  volume: {
    judged: "session.volume",
    what: "Le serie di questo esercizio nei 7 giorni fino a quella sessione.",
    touches:
      "Solo la linea sottile: il voto conta le serie della sessione, non della settimana.",
    source: "Schoenfeld 2017",
  },
  voto: {
    judged: "session.progression",
    what: "Il voto di quella sessione, da 0 a 100, lo stesso della sua riga.",
    touches: "La linea Voto; i criteri e il loro peso sono in «Come valutiamo».",
  },
  sessions: {
    judged: "session.volume",
    what: "Le ultime 10 sessioni della scheda: ogni colonna alta quanto il lavoro, divisa per esercizio.",
    touches:
      "Il numero accanto è il lavoro dell'ultima volta in tonnellate; la colonna di oggi cresce serie dopo serie.",
  },
  week: {
    judged: "session.volume",
    what: "Le serie per muscolo questa settimana, contro la fascia di 10–20; mezza se il muscolo aiuta soltanto.",
    touches:
      "Verde nella fascia, giallo sopra, grigio sotto con le serie previste oggi a righe; mai rosso finché la settimana corre.",
    source: "Schoenfeld 2017",
  },
  today: {
    judged: "session.progression",
    what: "Le tonnellate di ogni esercizio oggi, contro l'ultima volta.",
    touches: "Verdi se pari o più dell'ultima volta, gialle dal 90 %, rosse sotto.",
  },
};

/** Where a food comes from (FD-94): shown and picked on its tile, read by nothing else. */
const origin = (what: string): About => ({
  what,
  touches: "niente: si vede sulla sua tile, fuori dal voto.",
  judged: null,
});
const ORIGINS: Record<string, About> = {
  plant: origin("Cereali, legumi, frutta, oli."),
  animal: origin("Carne, pesce, uova, latte."),
  mixed: origin("L’una e l’altra insieme."),
};

const TYPES: Record<string, About> = {
  recipe_way: {
    judged: "food.density",
    what: "Uno dei modi di fare un pasto: un nome e i suoi ingredienti, con le loro quantità.",
    touches:
      "Kcal, voto e prezzo del pasto sono la media delle sue ricette, pesata sull'uso; «Registra» segna quella scelta.",
  },
};

/** The day's entries. */
const ENTRIES: Record<string, About> = {
  vitals: {
    what: "Battito, stress e ossigeno nel sangue di un giorno, misurati dalla smartband: una voce al giorno, che si scrive da sola.",
    touches:
      "Per ora niente: non entra in un voto né nel consumo. Lo stress da 1 a 100 non è quello che dici in «Come stai».",
    judged: null,
  },
};

const keyed = (family: string, texts: Record<string, About>) =>
  Object.entries(texts).map(([k, a]) => [family + ":" + k, a] as const);

/** Every text, by `<family>:<key>`. */
export const ABOUT: Readonly<Record<string, About>> = Object.fromEntries([
  ...keyed("group", GROUPS),
  ...keyed("origin", ORIGINS),
  ...keyed("nova", NOVAS),
  ...keyed("nutrient", { ...BASE, ...KINDS, ...MICROS, ...COMPOUNDS }),
  ...keyed("serie", SET),
  ...keyed("pattern", PATTERNS),
  ...keyed("muscle", MUSCLES),
  ...keyed("equipment", EQUIPMENTS),
  ...keyed("sides", SIDES),
  ...keyed("chart", CHART),
  ...keyed("session", SESSION),
  ...keyed("field", TIMES),
  ...keyed("type", TYPES),
  ...keyed("kind", ENTRIES),
]);

/**
 * The texts as the kit's pieces ask for them (`AboutWords`): the kit names two nutrients its own
 * way («fiber», «sat»; `nutrient-rows.ts`), and a fibre's kinds «fiber_<kind>», so they are given
 * under both keys.
 */
const KIT_NAMES: Record<string, string> = { fiber: "fibre", sat: "saturatedFat" };
const kitKey = (ours: string): string | undefined => {
  const [head, ...kind] = ours.split("_");
  const kit = Object.entries(KIT_NAMES).find(([, o]) => o === head)?.[0];
  return kit ? [kit, ...kind].join("_") : undefined;
};
/** A family's criterion when its text names none (W-116): where its «?» leads. */
const FAMILY_JUDGED: Record<string, string> = {
  group: "food.variety",
  nutrient: "day.dayTargets",
};
/** «model.part» → its place on «Come valutiamo» (the criterion's anchor, `WeightsForm`). */
const howOf = (judged: string): string => {
  const [model, part] = judged.split(".") as [string, string];
  return "/oggi/andamento/come-valutiamo?modello=" + model + "#c-" + part;
};
const withHow = (key: string, a: About): About & { how?: string } => {
  const judged = a.judged === undefined ? FAMILY_JUDGED[key.split(":")[0]!] : a.judged;
  return judged ? { ...a, how: howOf(judged) } : a;
};

export const ABOUT_FOR_KIT: Readonly<Record<string, About & { how?: string }>> = {
  ...Object.fromEntries(Object.entries(ABOUT).map(([k, a]) => [k, withHow(k, a)])),
  ...Object.fromEntries(
    Object.entries(ABOUT).flatMap(([k, a]) => {
      const [family, key] = k.split(":") as [string, string];
      const kit = family === "nutrient" ? kitKey(key) : undefined;
      return kit ? [["nutrient:" + kit, withHow(k, a)] as const] : [];
    }),
  ),
};

/**
 * The app's words a «cos'è» tile draws with their kit look (Q-473 (C), W-131): each nutrient in
 * its colour, as on its bar (kit `tokens.css`), with its kit icon (Q-473 (C)); a criterion's name, as the texts quote it
 * («Varietà»), in the criteria's type. A rule's percentage is not one: colouring it would judge
 * a rule. Matched whole, any case (kit `terms.tsx`).
 */
const NUTRIENT_TERMS: Record<string, [tone: string, glyph: string]> = {
  kcal: ["var(--kcal)", "kcal"],
  proteine: ["var(--macro-protein)", "protein"],
  carboidrati: ["var(--macro-carbs)", "carbs"],
  zuccheri: ["var(--macro-carbs)", "sugars"],
  "zuccheri liberi": ["var(--macro-carbs)", "sugars"],
  grassi: ["var(--macro-fat)", "fat"],
  "grassi saturi": ["var(--macro-fat)", "sat"],
  fibra: ["var(--macro-fiber)", "fiber"],
  sale: ["var(--kcal)", "salt"],
  sodio: ["var(--kcal)", "salt"],
  vitamine: ["var(--micro-vit)", "micro"],
  minerali: ["var(--micro-min)", "micro"],
};
export const ABOUT_TERMS: Readonly<
  Record<string, { tone: string; glyph?: string } | { crit: true }>
> = {
  ...Object.fromEntries(
    Object.entries(NUTRIENT_TERMS).map(([w, [tone, glyph]]) => [w, { tone, glyph }]),
  ),
  ...Object.fromEntries(
    Object.values(MODEL_WORDS).flatMap((m) =>
      Object.values(m.parts).map((p) => ["«" + p.name + "»", { crit: true as const }]),
    ),
  ),
};
