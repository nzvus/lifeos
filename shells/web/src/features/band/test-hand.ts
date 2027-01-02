/** features/band/test-hand.ts — a made-up phone, for this folder's tests only: a file, a hand. */
import { DatabaseSync } from "node:sqlite";
import { BAND_TABLES, type BandRows } from "@lifeos/core/band";
import type { BandHand, BandList, NoRows } from "@lifeos/app/device/band";
import { NOTHING_KEPT, type Kept } from "./run";

type Name = keyof typeof BAND_TABLES;

/** The rows as Gadgetbridge's own tables; `without`: a column the file has not. */
export function fileOf(rows: BandRows, without?: string): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  for (const name of Object.keys(BAND_TABLES) as Name[]) {
    const { table, columns } = BAND_TABLES[name];
    const cols = Object.entries(columns).filter(([, col]) => col !== without);
    db.exec(`create table "${table}" (${cols.map(([, col]) => `"${col}"`).join(", ")})`);
    const put = db.prepare(
      `insert into "${table}" values (${cols.map(() => "?").join(", ")})`,
    );
    db.exec("begin");
    for (const row of rows[name] as unknown as Record<string, number | null>[])
      put.run(...cols.map(([as]) => row[as] ?? null));
    db.exec("commit");
  }
  return db;
}

/** What `Band.java` answers on that file: each query run by a real SQLite. */
function listsOf(db: DatabaseSync, queries: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(queries).map(([name, query]): [string, BandList] => {
      try {
        const q = db.prepare(query);
        const columns = q.columns().map((c) => c.name);
        const rows = (q.all() as Record<string, string | number | null>[]).map((r) =>
          columns.map((c) => r[c] ?? null),
        );
        return [name, { columns, rows }];
      } catch (e) {
        return [name, { error: String(e) }];
      }
    }),
  );
}

type Asked = Awaited<ReturnType<BandHand["ask"]>>;
export const answered = (
  wrote: "yes" | "failed" | "silent",
  synced: "yes" | "silent" = "yes",
): Asked => ({ ok: true, synced, wrote, ms: { sync: 1, write: 1 } });
export const ABSENT: Asked = { ok: false, reason: "absent" };

/** When each made-up file was written: one hour of its own, the same at every look. */
const written = new WeakMap<DatabaseSync, number>();
let hour = 0;
const atOf = (db: DatabaseSync) =>
  written.get(db) ?? (written.set(db, ++hour * 3_600_000), written.get(db)!);

/**
 * `files`: what each `rows` finds in turn, the last one from then on; `ask`: its answer. Called
 * with no question («at»), it says when the file it would read next was written.
 */
export function handOf(
  files: (DatabaseSync | NoRows)[],
  ask: Asked = answered("silent"),
) {
  const calls: string[] = [];
  const hand: BandHand = {
    async choose() {
      calls.push("choose");
      return { ok: true, name: "Gadgetbridge.db", size: 1, at: null };
    },
    async rows({ queries }) {
      const none = Object.keys(queries).length === 0;
      calls.push(none ? "at" : "rows");
      const file = files.length > 1 && !none ? files.shift()! : files[0]!;
      if (typeof file === "string") return { ok: false, reason: file };
      const ms = { copy: 1, check: 1, read: 1 };
      const about = { name: "Gadgetbridge.db", size: 1, at: atOf(file) };
      return { ok: true, ...about, ms, lists: listsOf(file, queries) };
    },
    async ask() {
      calls.push("ask");
      return ask;
    },
  };
  return { hand, calls };
}

/** The phone's `localStorage`, over a map the test reads. */
export const storeOf = (held: Map<string, string>) => ({
  getItem: (k: string) => held.get(k) ?? null,
  setItem: (k: string, v: string) => void held.set(k, v),
});

export function keptOf(from: Kept = NOTHING_KEPT) {
  let k = from;
  return { get: () => k, set: (to: Kept) => void (k = to) };
}
