/**
 * The words of the trial `/prova-banda` (W-233, PAT-81): does Chrome open again, without asking, a
 * file chosen once? Deleted with it.
 */
export const bandDoor = {
  title: "Prova smartband",
  context: "Chrome riapre da solo un file scelto una volta?",
  row: { value: "3 aperture", meta: "in 2 giorni: il file si riapre da solo?" },
  now: "Adesso",
  list: "Aperture",
  pick: "Scegli il file della smartband",
  pickAgain: "Scegli di nuovo il file",
  allow: "Riapri il file",
  retry: "Rileggi il file",
  reading: "Leggo il file…",
  first: "Gadgetbridge.db, nella cartella Band. Resta sul telefono: non viene inviato.",
  asks: "Chrome chiede di nuovo il permesso. Se lo propone, scegli «a ogni visita».",
  stayed: "Non conta: la pagina era rimasta aperta. Chiudila dalle app recenti.",
  soon: "Non conta: è passata meno di un’ora dall’ultima apertura.",
  facts: {
    file: "File salvato",
    read: "Letto e controllato",
    content: "Contenuto",
    fresh: "nuovo",
    same: "uguale a prima",
    firstTime: "il primo",
    permission: "Permesso",
    whereApp: "Chrome, app installata",
    whereTab: "Chrome, in una scheda",
    whereOther: "non riconosciuto",
  },
  outcome: {
    chosen: "scelto ora",
    silent: "non chiesto",
    asked: "chiesto di nuovo",
    failed: "non aperto",
    cut: "file a metà",
  },
  content: { fresh: "contenuto nuovo", same: "contenuto uguale" },
  inApp: "app",
  inTab: "scheda",
  trouble: {
    noApi: "Questo browser non sa riaprire un file. Serve Chrome 132 o più recente.",
    closed: "Nessun file scelto.",
    denied: "Chrome non ha il permesso di leggere il file.",
    gone: "Il file non è più dove l’hai scelto.",
    unreadable: "Il file è cambiato mentre lo leggevo. Riprova tra poco.",
    empty: "Il file è vuoto: Gadgetbridge lo sta ancora scrivendo?",
    cut: "Il file è a metà: Gadgetbridge lo sta ancora scrivendo?",
    foreign: "Non è il file della smartband. Scegli Gadgetbridge.db.",
    store: "Il telefono non riesce a ricordare il file scelto.",
    other: (name: string) => "Chrome non apre il file (" + name + ").",
  },
  verdict: "Esito",
  wait: (left: number, otherDay: boolean) =>
    (left === 1 ? "manca un’apertura" : "mancano " + left + " aperture") +
    (otherDay ? ", almeno una in un altro giorno." : "."),
  yes: "sì, Chrome riapre il file da solo",
  slow: ", ma a volte ci mette più di un secondo",
  stale: ", ma il contenuto non è mai cambiato",
  no: (asked: number, failed: number, of: number) =>
    "no, " +
    [
      asked ? "Chrome ha chiesto di nuovo " + times(asked) : "",
      failed ? "il file non si è aperto " + times(failed) : "",
    ]
      .filter(Boolean)
      .join(" e ") +
    " su\u00a0" +
    of +
    ".",
};

function times(n: number) {
  return n === 1 ? "1 volta" : n + " volte";
}
