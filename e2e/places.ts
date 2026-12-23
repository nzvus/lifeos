/** The made-up account of the conformity check and the pages it is measured on (`made-up.ts`). */
import { createHash } from "node:crypto";

export const MADE_UP = {
  email: "made-up@example.invalid",
  password: "made-up-password-123",
  port: 3340,
  url: "http://localhost:3340",
  /** Its database, where git, lint and prettier already look at nothing. */
  dir: "node_modules/.cache/made-up-db",
  state: "test-results/.auth-made-up.json",
};
/** The instant its pages stand at, a Wednesday evening: a day's words never move the baseline. */
export const NOW = "2026-12-16T17:30:00.000Z";
export const TODAY = NOW.slice(0, 10);

/** A row's id from its name, the same at every run. */
export const idOf = (name: string) =>
  createHash("md5")
    .update(name)
    .digest("hex")
    .replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12})$/, "$1-$2-4$3-8$4-$5");

const T = TODAY;
const PAST = "2026-12-15";
const porridge = idOf("recipePorridge alla mela");
const whole = idOf("routineTotal body");
const entryAt = (name: string) => "/voce/" + idOf(name);
/**
 * One address of every kind of page the app has (its `app` folder, less the redirects and the two
 * signed-out pages, which hold a form alone), by its kind: ids and days are the made-up account's.
 */
export const PAGES: Record<string, string> = {
  "/oggi": "/oggi",
  "/oggi/:day": "/oggi/" + PAST,
  "/oggi/piano": "/oggi/piano",
  "/oggi/andamento": "/oggi/andamento",
  "/oggi/andamento/come-valutiamo": "/oggi/andamento/come-valutiamo",
  "/oggi/andamento/obiettivi": "/oggi/andamento/obiettivi",
  "/oggi/andamento/obiettivi/nuovo": "/oggi/andamento/obiettivi/nuovo",
  "/oggi/blocco/:id": "/oggi/blocco/" + idOf("blockColazione"),
  "/oggi/blocco/nuovo": "/oggi/blocco/nuovo",
  "/oggi/ciclo/:id": "/oggi/ciclo/" + idOf("cycleSettimana di palestra"),
  "/oggi/ciclo/:id/componi": `/oggi/ciclo/${idOf("cycleSettimana di palestra")}/componi`,
  "/oggi/ciclo/nuovo": "/oggi/ciclo/nuovo",
  "/oggi/tracker/:id": "/oggi/tracker/" + idOf("kind"),
  "/oggi/tracker/nuovo": "/oggi/tracker/nuovo",
  "/cibo": "/cibo",
  "/cibo/piano": "/cibo/piano",
  "/cibo/andamento": "/cibo/andamento",
  "/cibo/andamento/acqua": "/cibo/andamento/acqua",
  "/cibo/elenco": "/cibo/elenco",
  "/cibo/elenco?vista=pasti": "/cibo/elenco?vista=pasti",
  "/cibo/elenco?vista=assunzioni": "/cibo/elenco?vista=assunzioni",
  "/cibo/elenco/doppioni": "/cibo/elenco/doppioni",
  "/cibo/cibo/:id": "/cibo/cibo/" + idOf("foodYogurt greco intero"),
  "/cibo/cibo/nuovo": "/cibo/cibo/nuovo",
  "/cibo/prodotto/:id": "/cibo/prodotto/" + idOf("productOrto"),
  "/cibo/formato/:id": "/cibo/formato/" + idOf("format500 g"),
  "/cibo/pasto/:id": "/cibo/pasto/" + porridge,
  "/cibo/pasto/:id/componi": `/cibo/pasto/${porridge}/componi`,
  "/cibo/pasto/nuovo": "/cibo/pasto/nuovo",
  "/cibo/ricetta/:id": "/cibo/ricetta/" + idOf("recipe_wayCon le mandorle"),
  "/cibo/assunzione/:id": "/cibo/assunzione/" + idOf("foodCreatina monoidrato"),
  "/corpo": "/corpo",
  "/corpo/piano": "/corpo/piano",
  "/corpo/andamento": "/corpo/andamento",
  "/corpo/andamento/mal_di_testa": "/corpo/andamento/mal_di_testa",
  "/corpo/andamento/passi": "/corpo/andamento/passi",
  "/corpo/andamento/peso": "/corpo/andamento/peso",
  "/corpo/andamento/sonno": "/corpo/andamento/sonno",
  "/corpo/elenco": "/corpo/elenco",
  "/corpo/elenco?vista=schede": "/corpo/elenco?vista=schede",
  "/corpo/elenco?vista=percorsi": "/corpo/elenco?vista=percorsi",
  "/corpo/esercizio/:id":
    "/corpo/esercizio/" + idOf("exercisePanca piana con bilanciere"),
  "/corpo/esercizio/nuovo": "/corpo/esercizio/nuovo",
  "/corpo/scheda/:id": "/corpo/scheda/" + whole,
  "/corpo/scheda/:id/componi": `/corpo/scheda/${whole}/componi`,
  "/corpo/scheda/nuovo": "/corpo/scheda/nuovo",
  "/corpo/percorso/:id": "/corpo/percorso/" + idOf("routeCasa – ufficio"),
  "/corpo/percorso/nuovo": "/corpo/percorso/nuovo",
  "/corpo/sessione/:id (in corso)": `/corpo/sessione/${idOf(`session${T}17:20${whole}`)}`,
  "/corpo/sessione/:id (fatta)": `/corpo/sessione/${idOf(`session${PAST}17:20${whole}`)}`,
  "/mente": "/mente",
  "/mente/piano": "/mente/piano",
  "/mente/andamento": "/mente/andamento",
  "/mente/andamento/legami": "/mente/andamento/legami",
  "/mente/elenco": "/mente/elenco",
  "/soldi": "/soldi",
  "/soldi/piano": "/soldi/piano",
  "/soldi/andamento": "/soldi/andamento",
  "/soldi/elenco": "/soldi/elenco",
  "/soldi/categoria-di-spesa/:id":
    "/soldi/categoria-di-spesa/" + idOf("money_categoryAlimentari"),
  "/voce/:id (pasto)": entryAt(`meal${T}08:10${porridge}`),
  "/voce/:id (assunzione)": entryAt(`intake${T}08:20${idOf("foodCreatina monoidrato")}`),
  "/voce/:id (acqua)": entryAt(`water${T}09:30`),
  "/voce/:id (sonno)": entryAt(`sleep${T}07:05`),
  "/voce/:id (umore)": entryAt(`checkin${T}15:30`),
  "/voce/:id (passi)": entryAt(`steps${T}17:00`),
  "/voce/:id (peso)": entryAt(`weigh_in${T}07:20`),
  "/voce/:id (diario)": entryAt(`journal${PAST}21:30`),
  "/voce/:id (pisolino)": entryAt(`nap${PAST}14:30`),
  "/voce/:id (spesa)": entryAt(`movement${PAST}18:30`),
  "/aggiungi/pasto": "/aggiungi/pasto",
  "/aggiungi/assunzione": "/aggiungi/assunzione",
  "/aggiungi/assunzione/nuova": "/aggiungi/assunzione/nuova",
  "/aggiungi/spesa": "/aggiungi/spesa",
  "/palestra": "/palestra",
  "/profilo": "/profilo",
  "/profilo/cestino": "/profilo/cestino",
  "/prova-banda": "/prova-banda",
  "/kit/oggetto": "/kit/oggetto",
};
