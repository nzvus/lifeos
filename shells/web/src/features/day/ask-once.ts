/**
 * A command kept till it is answered (ADR-0070): the same one tapped again after a lost answer goes
 * with its first id, so it is stored once. Answered, all that `kept` holds under `key` goes; a no
 * leaves what was lost before it. No answer throws, and the command stays among the lost.
 */
import type { Asked } from "@lifeos/core/sync/asked";

/** The commands whose answer never came, in order. */
export type Lost = { what: string; id: string }[];

/**
 * A command's ids (ADR-0070): the same choice as the last one with no answer is that one asked
 * again, stored once; another is a new one, whose «Annulla» goes back before those lost.
 */
export function askedAgain({ lost }: { lost: Lost }, what: string): Asked {
  const last = lost.at(-1);
  const again = last?.what === what ? last.id : undefined;
  return {
    id: again ?? crypto.randomUUID(),
    lost: lost.flatMap((l) => (l.id === again ? [] : [l.id])).slice(-20),
  };
}

export async function askOnce<K extends { lost: Lost }, T>(
  kept: Map<string, K>,
  key: string,
  none: K,
  what: string,
  send: (by: Asked) => Promise<T | null>,
): Promise<T | null> {
  const held = () => kept.get(key) ?? none;
  const by = askedAgain({ lost: held().lost }, what);
  const before = held().lost.filter((l) => l.id !== by.id);
  kept.set(key, { ...held(), lost: [...before, { what, id: by.id }] });
  const done = await send(by);
  if (done) kept.delete(key);
  else kept.set(key, { ...held(), lost: before });
  return done;
}
