/**
 * app/_server/undo.ts — «Annulla» for every action (PAT-21, Q-544 (a)): an action answers the
 * rows it wrote, sealed (`core/verbs/undo.ts`), and the toast sends that token back to one
 * action, `revertChange`. The key is the auth secret's (never sent, never stored): a token is
 * this server's, for this person, or refused.
 */
import "server-only";
import { revalidatePath } from "next/cache";
import type { Owner } from "@lifeos/core/identity/owner";
import { recorded, revertSealed, sealUndo } from "@lifeos/core/verbs/undo";
import type { Change } from "@lifeos/core/verbs/writer";
import { env } from "./env";
import { requireOwner } from "./owner";
import { getDb } from "./runtime";

const key = () => env().BETTER_AUTH_SECRET;

/** The changes as the token the screen keeps for its «Annulla»; null when none. */
export const sealed = (owner: Owner, changes: Change[]) =>
  sealUndo(owner, changes, key());

/** What `fn` answers, and what it wrote through the door as the token, after `before`'s rows. */
export async function withUndo<T>(
  owner: Owner,
  fn: () => Promise<T>,
  before: (value: T) => Change[] = () => [],
): Promise<{ value: T; undo: string | null }> {
  const { value, changes } = await recorded(fn);
  return { value, undo: sealed(owner, [...before(value), ...changes]) };
}

/**
 * The day an action goes back to, with what it logged (`?fatto=<id>`) and its «Annulla» token
 * (`&undo=`): the toast on arrival reverts it (capture.md §6, Q-544 (a)).
 */
export function loggedHref(
  path: string,
  made: { id: string; undo: string | null },
): string {
  const q = new URLSearchParams();
  q.set("fatto", made.id);
  // shortcut: a token past 6.000 characters (an intake of one line made ~3.000, seen) is left
  // out, the toast then has no «Annulla», so the address stays far under a host's URL limit;
  // upgrade with the undo table of step 6's outbox (proposal «Decided by Claude», 6b-2).
  if (made.undo && made.undo.length <= 6000) q.set("undo", made.undo);
  return path + "?" + q.toString();
}

/** «Annulla»: the token's rows put back; false when it is not his, or they changed since. */
export async function revertToken(token: unknown): Promise<boolean> {
  const r = await revertSealed(await getDb(), await requireOwner(), token, key());
  if (r.ok) revalidatePath("/", "layout");
  return r.ok;
}
