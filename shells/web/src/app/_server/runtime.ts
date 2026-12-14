/**
 * app/_server/runtime.ts — the one database and the one auth instance of
 * the running app (the composition root, as v1's). Kept on globalThis so a
 * dev reload does not open a new pool (or a second PGlite on the same
 * folder, which PGlite refuses).
 */
import "server-only";
import { createAuth, type Auth } from "@lifeos/core/auth/auth";
import { cache } from "react";
import { createDb, createLocalDb, requestScope } from "@lifeos/core/db/client";
import type { Db } from "@lifeos/core/db/db";
import { env } from "./env";
import { readsStore } from "./reads-store";

const store = globalThis as unknown as { __v2Db?: Promise<Db>; __v2Auth?: Promise<Auth> };

function base(): Promise<Db> {
  const e = env();
  store.__v2Db ??= e.DATABASE_URL
    ? Promise.resolve(
        createDb(e.DATABASE_URL, {
          conditional: e.DB_READS !== "plain",
          store: e.DB_STORE === "none" ? undefined : readsStore(e.DATABASE_URL),
        }),
      )
    : createLocalDb(e.PGLITE_DIR!);
  return store.__v2Db;
}

/** One per page render (React's `cache`); outside a render every call gets a new one. */
const render = cache(() => ({ db: undefined as Promise<Db> | undefined }));

/**
 * In a page's render: the database as one request reads it — one question to Neon when nothing
 * was written since the last visit (core/db/conditional.ts step 4, W-183). In a server action
 * or a route, where writes and reads mix, each read checks itself.
 */
export function getDb(): Promise<Db> {
  const slot = render();
  if (slot !== render()) return base();
  slot.db ??= base().then(requestScope);
  return slot.db;
}

export function getAuth(): Promise<Auth> {
  const e = env();
  store.__v2Auth ??= base().then((db) =>
    createAuth({
      db,
      secret: e.BETTER_AUTH_SECRET,
      baseURL: e.baseURL,
      trustedOrigins: e.trustedOrigins,
      allowSignUp: e.ALLOW_SIGNUP === "true",
    }),
  );
  return store.__v2Auth;
}
