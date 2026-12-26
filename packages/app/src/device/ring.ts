/**
 * device/ring.ts — what a page of the site may ask the phone app about a pausa's end (W-281 (2),
 * DT-67): the types of `shells/phone`'s `Ring.java`, and the one way to reach it, as `band.ts`.
 * The app that has this hand is the first that can keep Oggi on the device, so its switch in
 * Impostazioni is drawn only where the hand is (W-237 (6)).
 */
export type RingHand = {
  /**
   * The phone rings at `endAt` (ms), its screen off and the app shut too; one ring at a time, a
   * new one takes the old one's place. A tap on it opens `url`, a path of the site. `may`: the
   * user lets the app show notifications; without that nothing is heard.
   */
  at(o: { endAt: number; url: string }): Promise<{ ok: boolean; may: boolean }>;
  /** No ring any more, and the one on screen taken away. */
  cancel(): Promise<{ ok: boolean }>;
  /** Android's own question, when it can still be asked. */
  allow(): Promise<{ ok: boolean; may: boolean }>;
};

/** The hand, or null where there is none: a browser, or an app older than this. */
export function ringHand(): RingHand | null {
  const w = globalThis as { Capacitor?: { Plugins?: { Ring?: RingHand } } };
  return w.Capacitor?.Plugins?.Ring ?? null;
}
