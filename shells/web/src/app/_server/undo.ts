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

/** What `fn` answers, and what it wrote through the door as the token. */
export async function withUndo<T>(
  owner: Owner,
  fn: () => Promise<T>,
): Promise<{ value: T; undo: string | null }> {
  const { value, changes } = await recorded(fn);
  return { value, undo: sealed(owner, changes) };
}

/** «Annulla»: the token's rows put back; false when it is not his, or they changed since. */
export async function revertToken(token: unknown): Promise<boolean> {
  const r = await revertSealed(await getDb(), await requireOwner(), token, key());
  if (r.ok) revalidatePath("/", "layout");
  return r.ok;
}
