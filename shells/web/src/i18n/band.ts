/** The words of «Smartband» in Impostazioni (W-233, PAT-81): the user's own word for it. */
export const band = {
  title: "Smartband",
  pick: "Scegli",
  pickAria: "Scegli il file della smartband",
  last: "Ultimo giorno letto dalla smartband",
  day: "Giorno",
  read: (when: string) => "letto " + when,
  units: {
    hrRest: "bpm",
    hrMean: "bpm",
    hrMax: "bpm",
    hrMin: "bpm",
    stressMean: "",
    spo2Mean: "%",
  },
  trouble: {
    none: "nessun file",
    missing: "file non trovato",
    refused: "permesso negato",
    unreadable: "file non leggibile",
    absent: "Gadgetbridge non installato",
  },
};
