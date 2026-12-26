import { ringHand } from "@lifeos/app/device/ring";

/** Where the store stands: the phone's app keeps its own, beside Chrome's (W-237 (6)). */
const inApp = () => !!ringHand();
const whose = () => (inApp() ? "lifeos sul telefono" : "Chrome");
const again = () => (inApp() ? "lifeos" : "lifeos in Chrome");

/** What a page says of the changes made on the device (ADR-0070); loaded only where it is on. */
export const device = {
  /** Changes the server would not take, kept on the device (Q-683 (a)). */
  aside: (n: number) =>
    n === 1
      ? "Una modifica fatta qui non è stata accettata: resta da parte."
      : n + " modifiche fatte qui non sono state accettate: restano da parte.",
  /** Not sent, the switch on: the server's page is without them, or the store is gone. */
  unsent: {
    here: (n: number) =>
      n === 1
        ? "1 modifica fatta qui non è ancora inviata: non rifarla, è conservata."
        : n +
          " modifiche fatte qui non sono ancora inviate: non rifarle, sono conservate.",
    lost: (n: number) =>
      n === 1
        ? `1 modifica mai inviata è andata persa: i dati di ${whose()} sono stati cancellati.`
        : n +
          ` modifiche mai inviate sono andate perse: i dati di ${whose()} sono stati cancellati.`,
  },
  /** Oggi on the device turned off: what became of the changes made here. */
  left: {
    done: () => "Spento: tutto è inviato.",
    waits: (n: number) =>
      n === 1
        ? `1 modifica parte quando riapri ${again()} con la rete.`
        : n + ` modifiche partono quando riapri ${again()} con la rete.`,
    kept: (n: number) =>
      n === 1
        ? "1 modifica non accettata: resta qui."
        : n + " modifiche non accettate: restano qui.",
    lost: (n: number): string => device.unsent.lost(n),
  },
};
