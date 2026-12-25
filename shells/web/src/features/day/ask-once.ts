/**
 * A command kept till it is answered (ADR-0070): the same one tapped again after a lost answer goes
 * with its first id, so it is stored once. Answered, all that `kept` holds under `key` goes; a no
 * leaves what was lost before it. No answer throws, and the command stays among the lost.
 */
import type { Asked } from "@lifeos/core/sync/asked";
import { askedAgain } from "./repeat";

type Lost = Parameters<typeof askedAgain>[0]["lost"];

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
