/**
 * features/add/one-add.ts — one add is stored once (ADR-0070: the id is made by the screen): each
 * add carries the id its entry takes, and one whose answer never came (no network, a server that
 * fell) is asked again with the same id when the user taps it again, as the toast tells them to.
 * The server then answers what it stored the first time, or stores it now.
 */

/** Tapped again within this, it is the same add; later, a new one. */
const AGAIN_MS = 5 * 60_000;

/** The adds whose answer never came, by what they add. */
const lost = new Map<string, { id: string; at: number }>();

/**
 * Asks an add by `send`, with its id; `what`: the thing, its day, minute and amount. Null when no
 * answer came: said as not saved.
 */
export async function oneAdd<T>(
  what: readonly (string | number | null)[],
  send: (id: string) => Promise<T>,
): Promise<T | null> {
  const key = JSON.stringify(what);
  const before = lost.get(key);
  // taken out while it is asked: a second tap meanwhile is a second add
  lost.delete(key);
  const again = before && Date.now() - before.at < AGAIN_MS;
  const id = again ? before.id : crypto.randomUUID();
  try {
    return await send(id);
  } catch {
    lost.set(key, { id, at: Date.now() });
    return null;
  }
}
