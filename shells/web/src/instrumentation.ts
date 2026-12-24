/**
 * What Next runs once as a server starts, before its first request is answered (and never at
 * build): the database is asked to wake while the page's modules load (core/db/wake.ts). Its
 * answer is not waited for, only that the asking has left. A local folder (PGLITE_DIR) has
 * nothing to wake. The address alone is read here: `_server/env.ts` checks the whole
 * environment at the first request, as before.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.DATABASE_URL) return;
  const { wake } = await import("@lifeos/core/db/wake");
  await wake(process.env.DATABASE_URL);
}
