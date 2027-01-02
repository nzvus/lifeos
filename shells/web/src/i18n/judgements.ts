/**
 * i18n/judgements.ts — the scores's words (MOD-43, «Come valutiamo»): each model's name and
 * intro, each criterion's name and what it measures, and what a criterion is judged against.
 * Read by «Come valutiamo» and by every score's open tiles (his §298: «selezione con annessa
 * descrizione del criterio»). The numbers are the registry's (`core/engines/judgements`).
 */
import {
  REGISTRY,
  partDef,
  type PartDef,
  type Reference,
} from "@lifeos/core/engines/judgements";
import type { KeepsLonger } from "@lifeos/core/food/keeps-longer";

/**
 * What a criterion is judged against, in his words (MOD-43, his Q-49 (a) and §298: every score's
 * criterion shows it with its description). `short` for a tile, `line` for «Perché?».
 */
export const REFERENCE_WORDS: Record<Reference, { short: string; line: string }> = {
  fixed: { short: "regola", line: "rispetto a una regola fissa" },
  personal: {
    short: "tuo dato",
    line: "rispetto a un tuo dato",
  },
  history: { short: "tua media", line: "rispetto alla tua media" },
  context: {
    short: "momento",
    line: "rispetto al momento",
  },
  self: { short: "tu", line: "rispetto a come dici di stare" },
  voto: { short: "voto", line: "rispetto a un altro voto" },
};

/**
 * A meal's moment (FD-51; his W-25, Q-181 (a)): its name, and what each criterion it reads or
 * weighs its own way says there, in place of its usual words.
 */
export const MOMENT_WORDS: Record<
  "preSession",
  { name: string; parts: Record<string, string> }
> = {
  preSession: {
    name: "prima di una sessione",
    parts: {
      carbsQuality:
        "Prima di una sessione servono carboidrati veloci: raffinati e con poca fibra qui sono quelli giusti (entro 90 minuti dall’inizio).",
      satiety:
        "Prima di una sessione un pasto leggero è quello giusto: poca fibra, facile da digerire. Le proteine non tolgono niente.",
      density:
        "Prima di una sessione il pasto è carburante: i nutrienti ogni 100 kcal pesano la metà.",
    },
  },
};

/**
 * A pasto heavier for its kcal than the person's own like it (FD-51, W-268): one line of its open
 * voto, naming only what it has more of. With neither more water nor more fibre, its weight alone.
 */
export const keepsLongerSaid = ({ water, fibre }: KeepsLonger): string =>
  "ti tiene di più: " +
  (water && fibre
    ? "più acqua e fibre"
    : water
      ? "più acqua"
      : fibre
        ? "più fibre"
        : "pesa di più a parità di calorie");

type ModelWords = {
  name: string;
  fam: string;
  sub: string;
  intro: string;
  parts: Record<string, { name: string; why: string }>;
};

/** In the order of the tabs; the registry's ids. */
export const MODEL_WORDS: Record<string, ModelWords> = {
  food: {
    name: "Pasto",
    fam: "food",
    sub: "dinner",
    intro:
      "Ogni 100 kcal: quanto nutre, quanto rispetta i limiti, quanto costa; nel giorno, quanto è giusta la sua porzione. NOVA (quanto è trasformato) resta visibile accanto al pasto, ma non conta: il voto misura già ciò che contiene. Giudica il cibo come lo mangi, dopo i suoi stati: cotto, sbucciato, tenuto in frigo.",
    parts: {
      density: {
        name: "Densità di nutrienti",
        why: "Proteine pesate per qualità (DIAAS), fibra, potassio, calcio, ferro, magnesio, vitamine A, C, D, folati e omega-3, ogni 100 kcal, contro il fabbisogno di riferimento.",
      },
      limits: {
        name: "Limiti rispettati",
        why: "Zuccheri liberi, sodio, grassi saturi e trans ogni 100 kcal: meno è meglio, con le soglie dell’OMS.",
      },
      value: {
        name: "Valore per euro",
        why: "Quanti nutrienti utili compri con un euro, dai prezzi dei tuoi acquisti: pieno come il miglior quinto dei tuoi cibi col prezzo. Nessuna fonte dà un numero per tutti.",
      },
      portion: {
        name: "Porzione",
        why: "Le sue kcal e i suoi macro contro la sua parte del giorno: la parte che di solito dai a quel pasto, spostata da quello che gli altri pasti del giorno hanno preso o prenderanno. Un pasto che compensa un eccesso non è punito. Dopo l’allenamento servono almeno 0,3 g di proteine per kg; prima, almeno 0,5 g di carboidrati per kg; vicino al sonno, un pasto leggero. Nessuna fonte dice come dividere il giorno tra i pasti: conta il tuo solito.",
      },
      carbsQuality: {
        name: "Qualità dei carboidrati",
        why: "Quanti carboidrati vengono da cibi integrali o interi, e quanti grammi di carboidrati per grammo di fibra (amido resistente compreso): 10 a 1 o meglio.",
      },
      fatQuality: {
        name: "Qualità dei grassi",
        why: "Grassi insaturi (olio d’oliva, frutta secca, pesce) contro saturi: almeno il doppio.",
      },
      satiety: {
        name: "Sazietà",
        why: "Proteine e fibra (amido resistente compreso) ogni 100 kcal: quanto il pasto tiene lontana la fame.",
      },
      variety: {
        name: "Varietà",
        why: "Quanti gruppi di cibi diversi ci sono nel pasto.",
      },
    },
  },
  weighing: {
    name: "Peso",
    fam: "body",
    sub: "weight",
    intro:
      "Non giudica il numero: giudica quanto la pesata è affidabile e se il ritmo segue l’obiettivo.",
    parts: {
      reliable: {
        name: "Pesata affidabile",
        why: "Al mattino, a digiuno, dopo il bagno, stessa bilancia: ogni condizione mancante abbassa il voto e il peso della pesata nel trend.",
      },
      pace: {
        name: "Ritmo vs obiettivo",
        why: "La pendenza del trend contro quella che serve per arrivare in tempo, dentro il ritmo sicuro (0,25–1 % del peso a settimana).",
      },
      consistency: {
        name: "Costanza delle pesate",
        why: "In quanti degli ultimi 7 giorni hai una pesata valida: ne bastano 5. Più punti, trend più stabile.",
      },
    },
  },
  sleep: {
    name: "Sonno",
    fam: "sleep",
    sub: "wake",
    intro:
      "Quanto hai dormito nel giorno contro quanto ti serve, quanto sono regolari gli orari (per la salute conta quanto la durata) e quanto sei stato sveglio nella notte.",
    parts: {
      duration: {
        name: "Durata vs bisogno",
        why: "Le ore dormite nel giorno, pisolini compresi, contro le 7–9 h che servono a un adulto.",
      },
      regularity: {
        name: "Regolarità",
        why: "Quanto orari di letto e sveglia restano vicini alla media dei 7 giorni: predice la salute almeno quanto la durata. Nessuna fonte dà un orario per tutti: conta il tuo.",
      },
      continuity: {
        name: "Notte senza risvegli",
        why: "Il tempo sveglio tra un pezzo e l’altro della notte: fino a 20 minuti va bene, da un’ora conta zero. Solo per le notti in più pezzi.",
      },
      feel: {
        name: "Come ti senti",
        why: "L’energia del mattino che segni al risveglio.",
      },
    },
  },
  water: {
    name: "Acqua",
    fam: "drink",
    sub: "water",
    intro:
      "Quanto hai bevuto contro quanto serve a quest’ora, contando l’allenamento e l’acqua nel cibo. Dal cibo ne conta fino a 1 litro (mezzo per una donna): almeno 1,5 litri vanno bevuti, come consiglia la DGE tedesca.",
    parts: {
      expected: {
        name: "Bevuta e nel cibo vs attesa a quest’ora",
        why: "Il bisogno del giorno distribuito sulle ore da sveglio, contro quanto hai bevuto e mangiato finora.",
      },
      spread: {
        name: "Distribuita nel giorno",
        why: "Poco alla volta, e poco nelle 2 ore prima di dormire.",
      },
    },
  },
  session: {
    name: "Sessione",
    fam: "train",
    sub: "",
    intro:
      "Se stai progredendo, se il volume è quello del piano, se lo sforzo è nella zona utile e i riposi bastano.",
    parts: {
      progression: {
        name: "Progressione",
        why: "Forza stimata (e1RM) o ripetizioni allo stesso carico contro le ultime sessioni.",
      },
      volume: {
        name: "Volume",
        why: "Serie allenanti contro quelle che il piano chiede.",
      },
      effort: {
        name: "Sforzo",
        why: "Ripetizioni di riserva (RIR) nella zona prevista.",
      },
      rests: {
        name: "Riposi",
        why: "Pause tra 1 e 3 minuti: più corte tolgono ripetizioni alle serie dopo.",
      },
      holding: {
        name: "Tenuta",
        why: "Ripetizioni tenute dalla prima all’ultima serie allo stesso carico: un calo fino al 20 % è normale.",
      },
      constancy: {
        name: "Costanza",
        why: "Il suo muscolo principale va allenato in ognuna delle ultime 4 settimane (ACSM 2026, OMS 2020); e l’esercizio, quante settimane di solito nelle 12 prima. Conta la peggiore delle due.",
      },
    },
  },
  day: {
    name: "Giorno",
    fam: "day",
    sub: "",
    intro:
      "Un riassunto dei domini, mai i loro numeri mescolati: i voti degli altri modelli, pesati.",
    parts: {
      dayTargets: {
        name: "Obiettivi del giorno",
        why: "Ogni macro, ogni limite e i micronutrienti insieme, ciascuno per la sua zona.",
      },
      recovery: {
        name: "Recupero",
        why: "Il voto della notte: durata, regolarità, come ti senti.",
      },
      habits: {
        name: "Abitudini",
        why: "Quanto di ciò che era previsto per il giorno è stato fatto.",
      },
      proteinSpread: {
        name: "Proteine distribuite",
        why: "Quanti pasti hanno almeno 0,3 g di proteine per kg: tre o più è il massimo.",
      },
    },
  },
};

/** Each criterion's icon (the kit's registry), in its sector and its row (VIS-113). */
const CRITERION_ICONS: Record<string, string> = {
  density: "nmicro",
  limits: "alert-triangle",
  value: "wallet",
  portion: "scale-outline",
  carbsQuality: "ncarbs",
  fatQuality: "nfat",
  satiety: "bowl",
  variety: "palette",
  reliable: "check",
  pace: "trending-up",
  consistency: "calendar-repeat",
  duration: "clock",
  regularity: "calendar-week",
  continuity: "moon-stars",
  feel: "mood-smile",
  expected: "target",
  afterTraining: "barbell",
  spread: "chart-donut",
  progression: "trending-up",
  volume: "stack-2",
  effort: "flame",
  rests: "clock",
  holding: "arrows-move-vertical",
  constancy: "calendar-repeat",
  dayTargets: "target",
  recovery: "zzz",
  habits: "calendar-week",
  proteinSpread: "nprotein",
};

/** Its numbers are the app's own (`PartDef.own`), said with FD-30's mark (W-162). */
export const OWN_NUMBERS = "I numeri sono dell’app*.";
/** What the mark means, once, at the foot of «Le fonti». */
export const OWN_NOTE = "* dell’app: nessuna fonte dà questi numeri";

/** What a criterion says of itself: its words (a moment's own, `why`), and whose its numbers are. */
export function whyOf(model: string, key: string, why?: string): string | undefined {
  const said = why ?? MODEL_WORDS[model]?.parts[key]?.why;
  return said && partDef(model, key)?.own ? said + " " + OWN_NUMBERS : said;
}

/** A criterion's description and its reference, for its tile when picked (his §298). */
export function criterionNote(
  model: string,
  key: string,
): {
  why?: string;
  against?: string;
  refs?: readonly string[];
  icon?: string;
  place?: number;
} {
  const why = whyOf(model, key);
  // its place in the model: its colour, the same in the score and on «Come valutiamo» (Q-318 (a))
  const place =
    REGISTRY.find((m) => m.id === model)?.parts.findIndex((q) => q.key === key) ?? -1;
  const ref: PartDef["ref"] | undefined = partDef(model, key)?.ref;
  const icon = CRITERION_ICONS[key];
  return {
    ...(why ? { why } : {}),
    ...(icon ? { icon } : {}),
    ...(place >= 0 ? { place } : {}),
    ...(ref
      ? { against: ref.map((r) => REFERENCE_WORDS[r].line).join(" · "), refs: ref }
      : {}),
  };
}

/** One criterion of a score as its tile reads it: names, score, weight, description, reference. */
export function criterionPart(
  model: string,
  p: {
    key: string;
    score: number;
    weight: number;
    pieces?: readonly { key: string; given: number }[];
  },
  name: string,
  short: string,
) {
  return {
    name,
    key: p.key,
    short,
    score: p.score,
    weight: p.weight,
    // what each part gave, for its bar cut side by side (Q-637 (a), VIS-107)
    ...(p.pieces && p.pieces.length > 1
      ? { split: Object.fromEntries(p.pieces.map((x) => [x.key, x.given])) }
      : {}),
    ...criterionNote(model, p.key),
  };
}
