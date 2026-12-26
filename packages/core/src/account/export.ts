/**
 * core/account/export.ts — everything the owner has, as JSON (V-14 «Esporta»):
 * every table that holds the owner's rows, each read ownedBy; the auth
 * tables (password hashes, sessions) are left out. A copy to keep, not yet a
 * file the app reads back.
 */
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";

/**
 * Every table that holds the owner's rows: what the export reads, what the door's Writer may
 * write and put back (`verbs/writer.ts`). The loader's `V2_TABLES` are these but `timings`.
 */
export const OWNED_TABLES = {
  settings: s.settings,
  kinds: s.kinds,
  catalog_items: s.catalogItems,
  catalog_values: s.catalogValues,
  catalog_parts: s.catalogParts,
  price_observations: s.priceObservations,
  entries: s.entries,
  entry_values: s.entryValues,
  entry_lines: s.entryLines,
  entry_line_values: s.entryLineValues,
  entry_links: s.entryLinks,
  training_sets: s.trainingSets,
  receipts: s.receipts,
  money_movements: s.moneyMovements,
  money_lines: s.moneyLines,
  receipt_aliases: s.receiptAliases,
  cycle_steps: s.cycleSteps,
  cycle_step_items: s.cycleStepItems,
  goals: s.goals,
  decisions: s.decisions,
  // how long the app made him wait, on his phone (DT-64)
  timings: s.timings,
} as const;

type Export = {
  format: "lifeos-v2-export";
  version: 1;
  exportedAt: string;
  tables: Record<keyof typeof OWNED_TABLES, unknown[]>;
};

/**
 * What `read` reads, in one read-only snapshot, as a device's first load (`sync/load.ts`): a thing
 * saved while a file is made is in it whole or not at all.
 */
export function oneMoment<T>(db: Db, read: (tx: Db) => Promise<T>): Promise<T> {
  return db.transaction((tx) => read(tx as unknown as Db), {
    isolationLevel: "repeatable read",
    accessMode: "read only",
  });
}

/** Every table, of one moment. */
export async function exportAll(db: Db, owner: Owner, now: Date): Promise<Export> {
  const names = Object.keys(OWNED_TABLES) as (keyof typeof OWNED_TABLES)[];
  const rows = await oneMoment(db, async (tx) => {
    const out: unknown[][] = [];
    for (const n of names) {
      const t = OWNED_TABLES[n];
      out.push(await tx.select().from(t).where(ownedBy(t, owner)));
    }
    return out;
  });
  return {
    format: "lifeos-v2-export",
    version: 1,
    exportedAt: now.toISOString(),
    tables: Object.fromEntries(names.map((n, i) => [n, rows[i]!])) as Export["tables"],
  };
}
