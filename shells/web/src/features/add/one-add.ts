/**
 * features/add/one-add.ts — one add is stored once (ADR-0070: the id is made by the screen): each
 * add carries the id its entry takes, and one whose answer never came (no network, a server that
 * fell) is asked again with the same id when the user taps it again, as the toast tells them to.
 * The server then answers what it stored the first time, or stores it now.
 */

/** A day's add tapped again within this is the same one; later, a new one: the same glass is drunk twice. */
const AGAIN_MS = 5 * 60_000;

/** The adds whose answer never came, by what they add. */
const lost = new Map<string, { id: string; at: number }>();

type What = readonly (string | number | null)[];

/**
 * Asks an add by `send`, with its id; `what`: the thing, its day, minute and amount. No answer
 * throws, as any save's does.
 */
export const addOnce = <T>(what: What, send: (id: string) => Promise<T>) =>
  once(what, send, AGAIN_MS);

/**
 * The same for a new thing of the catalog, `what` its name and where it goes: there is one of a name,
 * so however late it is the same one. What was there before, or renamed since, is the server's to say
 * (`thingOnce`).
 */
export const makeOnce = <T>(what: What, send: (id: string) => Promise<T>) =>
  once(["new", ...what], send, Infinity);

async function once<T>(
  what: What,
  send: (id: string) => Promise<T>,
  within: number,
): Promise<T> {
  const key = JSON.stringify(what);
  const before = lost.get(key);
  // taken out while it is asked: a second tap meanwhile is a second add
  lost.delete(key);
  const again = before && Date.now() - before.at < within;
  const id = again ? before.id : crypto.randomUUID();
  try {
    return await send(id);
  } catch (why) {
    lost.set(key, { id, at: Date.now() });
    throw why;
  }
}
