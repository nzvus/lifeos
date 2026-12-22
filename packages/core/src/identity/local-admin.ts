/**
 * core/identity/local-admin.ts — an Owner without a session, for scripts run
 * on your own machine (as v1's). Whoever runs them already holds the
 * database itself. The web app never imports this file:
 *   grep -rn "local-admin" shells/web/src/app shells/web/src/features   → must print nothing.
 */
import { eq } from "drizzle-orm";
import type { Db } from "../db/db";
import { user } from "../db/schema";
import { ownerFromVerifiedSession, type Owner } from "./owner";

/** Every account, for a job that must find its person without writing an email in a public log. */
export async function ownersForLocalScript(db: Db): Promise<Owner[]> {
  const rows = await db.select({ id: user.id }).from(user);
  return rows.map((r) => ownerFromVerifiedSession(r.id));
}

export async function ownerByEmailForLocalScript(
  db: Db,
  email: string,
): Promise<Owner | null> {
  const [row] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  return row ? ownerFromVerifiedSession(row.id) : null;
}
