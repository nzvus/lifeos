/**
 * features/day/words.ts — the day's words in Italian (content.md): the
 * built-in kinds' names, their fields and their choices. One place, so the
 * timeline and the entry sheet name a thing the same way.
 */
import { MODE_WORDS } from "@/features/movement-words";

/** Built-in kinds' names on the day (Italian, content.md). */
export const NAMES: Record<string, string> = {
  meal: "Pasto",
  intake: "Assunzione",
  batch: "Cucinato",
  water: "Acqua",
  session: "Sessione",
  steps: "Passi",
  trip: "Tragitto",
  activity: "Attività",
  reading: "Lettura",
  weigh_in: "Pesata",
  measurements: "Misure",
  sleep: "Sonno",
  nap: "Riposo",
  checkin: "Come stai",
  journal: "Diario",
  movement: "Uscita o entrata",
  purchase: "Spesa",
  stock_count: "Scorta",
  chore: "Faccenda",
  vitals: "Parametri vitali",
};
/** A meal's role as its name on the day and in the composer (the boards: «Colazione», «Cena»). */
export const MEAL_ROLE_WORDS: Record<string, string> = {
  breakfast: "Colazione",
  lunch: "Pranzo",
  snack: "Spuntino",
  dinner: "Cena",
};
export const ACTIVITY: Record<string, string> = {
  work: "Lavoro",
  study: "Studio",
  commute: "Spostamenti",
  chores: "Faccende",
  leisure: "Tempo libero",
  social: "Amici",
  family: "Famiglia",
  screen: "Schermi",
};

/** An entry's context in words (ATT-144, MOD-53): what it was near. */
export const TAGS: Record<string, string> = {
  "pre-workout": "prima dell’allenamento",
  "post-workout": "dopo l’allenamento",
};

/** "walkingMin" → "Walking min": a user's own field in words until it has a label. */
export const keyWords = (key: string) => {
  const s = key.replace(/([A-Z])/g, " $1").toLowerCase();
  return s[0]!.toUpperCase() + s.slice(1);
};

/** Field labels of the built-in kinds; a user's own kind shows its key in words. */
export const FIELDS: Record<string, string> = {
  ml: "Quantità",
  steps: "Passi",
  walkingMin: "Camminata",
  onFeetH: "In piedi oggi",
  level: "Livello",
  category: "Cosa",
  focus: "Concentrazione",
  pages: "Pagine",
  weightKg: "Peso",
  bodyFatPct: "Massa grassa",
  waistCm: "Vita",
  hipCm: "Fianchi",
  neckCm: "Collo",
  abdomenCm: "Addome",
  fasted: "A digiuno",
  afterToilet: "Dopo il bagno",
  afterTraining: "Dopo l’allenamento",
  quality: "Qualità",
  mood: "Umore",
  energy: "Energia",
  stress: "Stress",
  moment: "Momento",
  // a trip's and a cucinato's tiles (types-left §4): the words the Library already uses
  mode: "Modo",
  distanceKm: "Distanza",
  walkingM: "A piedi",
  portions: "Porzioni",
  // an uscita's (types-left weak point 4: «Tags book»)
  tags: "Etichette",
  // fields his data never filled (R1): the day one holds data its tile has a word, not its key
  intensity: "Intensità",
  kcalEstimate: "Kcal stimate",
  rpe: "Sforzo",
  muscleGroups: "Muscoli",
  position: "Posizione",
  restS: "Recupero",
  // the set he set for today on a session's exercise (Q-379 (a))
  sets: "Serie",
  bedAt: "A letto",
  wakeAt: "Sveglia",
  packages: "Confezioni",
  quantity: "Quantità",
  priceCents: "Prezzo",
  shop: "Negozio",
  // what the band says (Q-658 (a), W-233), on no screen of Oggi while `BAND_SHOWN` is off: the day's vitals, a night's minutes
  // (`core/band/said.ts` NIGHT_MINUTES)
  hrRest: "Battito a riposo",
  hrMean: "medio",
  hrMin: "minimo",
  hrMax: "massimo",
  stressMean: "Stress (1–100)",
  spo2Mean: "Ossigeno nel sangue",
  deepMin: "profondo",
  lightMin: "leggero",
  remMin: "REM",
  awakeMin: "sveglio",
};

/** Choice values → words, per field. */
export const CHOICES: Record<string, Record<string, string>> = {
  category: ACTIVITY,
  level: { sitting: "Seduto", mixed: "Misto", on_feet: "In piedi" },
  moment: { morning: "Mattina", evening: "Sera" },
  mode: MODE_WORDS,
};
