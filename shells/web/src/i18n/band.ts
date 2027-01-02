/** The words of «Smartband» in Impostazioni and Oggi (W-233, PAT-81): the user's own word for it. */
export const band = {
  title: "Smartband",
  pick: "Scegli",
  pickAria: "Scegli il file della smartband",
  last: "Ultimo giorno letto dalla smartband",
  day: "Giorno",
  unsaved: "non salvato",
  saved: (n: number) => (n === 1 ? "1 giorno salvato" : n + " giorni salvati"),
  upTo: "Salvato fino a",
  /** Who does not answer, and the one thing to do; the switches by Gadgetbridge's own names. */
  mute: {
    gadgetbridge: {
      title: "Gadgetbridge non risponde",
      text: "accendi questi in Opzioni sviluppatore › API Intenti",
    },
    export: {
      title: "Gadgetbridge non scrive il file",
      text: "rifai la posizione in Esportazione automatica",
    },
    band: { title: "La smartband non risponde", text: "avvicinala al telefono" },
  },
  switches: "I quattro interruttori di Gadgetbridge",
  switch: [
    ["Consenti", "sincronizzazione attività"],
    ["Trasferisci", "al termine della sincronizzazione"],
    ["Consenti", "esportazione database"],
    ["Trasmetti", "sull'esportazione database"],
  ],
  units: {
    hrRest: "bpm",
    hrMean: "bpm",
    hrMax: "bpm",
    hrMin: "bpm",
    stressMean: "",
    spo2Mean: "%",
  },
  trouble: {
    none: "nessun file scelto",
    missing: "file non trovato",
    refused: "permesso negato",
    cut: "non è il file di Gadgetbridge, o è incompleto",
    unreadable: "file non leggibile",
    absent: "Gadgetbridge non installato",
  },
};

/** The switch of the day sent to the band's app, in Impostazioni (W-233 (7)). */
export const wrist = {
  label: "Giornata sulla smartband",
  on: "Acceso",
  off: "Spento",
  help: "Acceso: quando esci da lifeos la giornata va sulla smartband, se è cambiata. Mai dalle 23 alle 7.",
  sent: (time: string, day: number) => `Ultimo invio: giorno ${day} alle ${time}.`,
  no: {
    day: "Prima accendi «Oggi su questo telefono», qui sopra.",
    file: "Prima scegli il file di Gadgetbridge, in «Smartband» qui sotto.",
    none: "Nel file di Gadgetbridge non c'è una Band 10.",
    many: "Nel file di Gadgetbridge c'è più di una Band 10: scrivilo a Claude.",
  },
};
