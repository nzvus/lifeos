/**
 * core/db/dry-run.ts — a change run and read, then rolled back (PAT-13 «a change shown before it
 * is written», Q-464 (P1)): `run` gets a transaction, makes its writes and reads what they would
 * leave; whatever it returns comes back and nothing it wrote stays. The numbers shown are then
 * the app's own, from the same code that will write them on «Conferma».
 */
import type { Db } from "./db";

class RolledBack<T> extends Error {
  constructor(readonly got: T) {
    super("dry run");
  }
}

export async function dryRun<T>(db: Db, run: (tx: Db) => Promise<T>): Promise<T> {
  try {
    await db.transaction(async (tx) => {
      throw new RolledBack(await run(tx as unknown as Db));
    });
  } catch (e) {
    if (e instanceof RolledBack) return e.got as T;
    throw e;
  }
  /* c8 ignore next */
  throw new Error("dry run: the transaction ended without its answer");
}
