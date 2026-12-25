/** What a page says of the changes made on the device (ADR-0070); loaded only where it is on. */
export const device = {
  /** Changes the server would not take, kept on the device (Q-683 (a)). */
  aside: (n: number) =>
    n === 1
      ? "Una modifica fatta qui non è stata accettata: resta da parte."
      : n + " modifiche fatte qui non sono state accettate: restano da parte.",
  /** Oggi on the device turned off: what became of the changes made here. */
  left: {
    done: () => "Spento: tutto è inviato.",
    waits: (n: number) =>
      n === 1
        ? "1 modifica partirà da sola con la rete."
        : n + " modifiche partiranno da sole con la rete.",
    kept: (n: number) =>
      n === 1
        ? "1 modifica non accettata: resta qui."
        : n + " modifiche non accettate: restano qui.",
  },
};
