/**
 * The disk's side of the notes (`notes.ts`, which says why): their rows in IndexedDB. Loaded only
 * where a device's worker runs, so no other page weighs it.
 */
import { gone, idOf, isGone, listOf, NOTES, setList } from "./notes";

/** A note of a list (its key in `localStorage`); with no `what` it was done, or given up. */
type Row = { list: string; at: number; what?: unknown };
const DAY_MS = 864e5;

/** Opened once a page, by the drawing's own script when it is there (`painted.ts` `guard`). */
const opened = () =>
  ((globalThis as { lifeosNotes?: Promise<IDBDatabase | null | void> }).lifeosNotes ??=
    new Promise((done) => {
      const q = indexedDB.open(NOTES, 1);
      q.onupgradeneeded = () => q.result.createObjectStore(NOTES);
      q.onsuccess = () => done(q.result);
      q.onerror = () => done(null);
    }));

let now: IDBTransaction | null = null;
let landed: Promise<void> | null = null;
export const landing = () => landed;

/** `mark`'s own work. */
export function put(list: string, note: unknown, done: boolean): void {
  const id = idOf(note)!;
  const row: Row = { list, at: Date.now(), ...(done ? {} : { what: note }) };
  if (now) return void now.objectStore(NOTES).put(row, id);
  void opened()
    .then((db) => {
      const t = db?.transaction(NOTES, "readwrite");
      t?.objectStore(NOTES).put(row, id);
      t?.commit();
    })
    .catch(() => {});
}

/** `localStorage` made to say what is here: it may be older, after a kill. */
function mend(rows: Row[], store: IDBObjectStore, keys: IDBValidKey[]) {
  const live = new Map<string, unknown[]>();
  rows.forEach((r, n) => {
    const id = keys[n] as string;
    if (!r.what) {
      gone.add(id);
      if (r.at < Date.now() - DAY_MS) store.delete(id);
    } else if (!gone.has(id)) live.set(r.list, [...(live.get(r.list) ?? []), r.what]);
  });
  for (const list of new Set(rows.map((r) => r.list))) {
    const had = listOf(list);
    const ids = had.map(idOf);
    const more = (live.get(list) ?? []).filter((n) => !ids.includes(idOf(n)));
    setList(list, [...had.filter((n) => !isGone(n)), ...more]);
  }
}

/** Longer than this it does not open: as with none. */
const LIMIT_MS = 3000;
/** `inTurn`'s own work. */
export function take(run: () => void): void {
  const once = () => {
    clearTimeout(by);
    const mine = run;
    run = () => {};
    mine();
  };
  const by = setTimeout(once, LIMIT_MS);
  void opened()
    .then((db) => {
      if (!db) return once();
      const t = db.transaction(NOTES, "readwrite");
      const store = t.objectStore(NOTES);
      const keys = store.getAllKeys();
      const rows = store.getAll();
      rows.onsuccess = () => {
        now = t;
        landed = new Promise((done) => (t.oncomplete = t.onabort = () => done()));
        try {
          mend(rows.result as Row[], store, keys.result);
          once();
        } finally {
          now = landed = null;
          t.commit();
        }
      };
    })
    .catch(once);
}
