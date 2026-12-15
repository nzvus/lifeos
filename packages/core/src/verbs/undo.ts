/**
 * core/verbs/undo.ts — «Annulla» for every verb (PAT-21, PAT-24; Q-544 (a)): the rows the door
 * recorded, put back by `revert`. No inverse per verb.
 *
 * The changes reach the screen and come back with its «Annulla», so they travel **sealed**: an
 * HMAC of the owner's id and the rows, with a key only the server holds. `revertSealed` refuses a
 * token it did not make or made for another person, then `revert` checks every row again against
 * the owner (isolation at the data boundary, ADR-0057) and refuses one changed since. No table:
 * nothing is kept between the action and its «Annulla» but the token itself.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { createHmac, timingSafeEqual } from "node:crypto";
import { getTableColumns } from "drizzle-orm";
import type { Db } from "../db/db";
import type { Owner } from "../identity/owner";
import { onRun } from "./door";
import { revert, TABLES, type Change, type Reverted } from "./writer";

const runs = new AsyncLocalStorage<Change[]>();

/** A committed run's changes, kept by the `recorded` call around it, if any. */
const noteRun = (changes: Change[]) => {
  runs.getStore()?.push(...changes);
};
onRun(noteRun);

/**
 * What `fn` wrote through the door, every run in order: an old function's caller (a server
 * action) gets the changes its «Annulla» reverts, whatever the function answers itself.
 */
export async function recorded<T>(
  fn: () => Promise<T>,
): Promise<{ value: T; changes: Change[] }> {
  const changes: Change[] = [];
  const value = await runs.run(changes, fn);
  noteRun(changes);
  return { value, changes };
}

const sign = (body: string, key: string) =>
  createHmac("sha256", key)
    .update("lifeos-undo:" + body)
    .digest("base64url");

/** The changes as a token for the screen; null when nothing was written. */
export function sealUndo(owner: Owner, changes: Change[], key: string): string | null {
  if (!changes.length) return null;
  const body = Buffer.from(JSON.stringify({ o: owner.id, c: changes })).toString(
    "base64url",
  );
  return body + "." + sign(body, key);
}

/** A row read back from JSON: its timestamps as dates again, as the Writer read them. */
function revive(change: Change): Change {
  const table = TABLES.get(change.table);
  if (!table) throw new Error(`undo: ${change.table} is not an owned table`);
  const dates = Object.entries(getTableColumns(table))
    .filter(([, c]) => c.dataType === "date")
    .map(([k]) => k);
  const row = (r: Record<string, unknown>) => {
    const out = { ...r };
    for (const k of dates) if (typeof out[k] === "string") out[k] = new Date(out[k]);
    return out;
  };
  return {
    table: change.table,
    before: change.before.map(row),
    after: change.after.map(row),
  };
}

/** Opens a token this server sealed for this owner; null for any other. */
export function openUndo(owner: Owner, token: unknown, key: string): Change[] | null {
  if (typeof token !== "string") return null;
  const [body, mac, more] = token.split(".");
  if (!body || !mac || more !== undefined) return null;
  const want = Buffer.from(sign(body, key));
  const got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  const { o, c } = JSON.parse(Buffer.from(body, "base64url").toString()) as {
    o: string;
    c: Change[];
  };
  if (o !== owner.id || !Array.isArray(c)) return null;
  return c.map(revive);
}

/** «Annulla» of a sealed token: refused `invalid` when it is not this owner's. */
export async function revertSealed(
  db: Db,
  owner: Owner,
  token: unknown,
  key: string,
): Promise<Reverted | { ok: false; refused: "invalid" }> {
  const changes = openUndo(owner, token, key);
  if (!changes) return { ok: false, refused: "invalid" };
  return revert(db, owner, changes);
}
