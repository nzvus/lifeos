/**
 * The taps and the writes not done yet, on the disk at once (W-237 (8), ADR-0070). `localStorage`
 * holds them for the page, in one step; but Chrome writes it to the disk seconds later, so the whole
 * browser killed meanwhile took them with it (94 of 96), or brought back one already done. So each
 * is here too, in IndexedDB, whose commit is on the disk in a millisecond or two (0 of 96 lost).
 *
 * Done once — argued from: (P1) a note done keeps its row, empty, for a day, so an old
 * `localStorage` cannot bring it back; (P2) the notes are taken in one transaction (`inTurn`), two
 * tabs never the same; (P3) the write a tap makes is noted in the transaction that takes the tap, and
 * asked of the worker once that is on the disk (`landing`). With no IndexedDB: `localStorage` alone.
 *
 * Here the page's side; the disk's is `notes-disk.ts`, loaded where a device's worker runs alone.
 */
/** The database and its one store. */
export const NOTES = "lifeos.notes";
/** A tap has its id in its sixth place (`looks.ts`), a write by name; one of an older build none. */
type Note = { id?: string; 5?: string };
export const idOf = (n: unknown) => (n as Note).id ?? (n as Note)[5];
/** What is done, by this page or by what is on the disk. */
export const gone = new Set<string>();
export const isGone = (n: unknown) => gone.has(idOf(n)!);

export function listOf<T>(list: string): T[] {
  try {
    return JSON.parse(localStorage.getItem(list) ?? "[]") as T[];
  } catch {
    return [];
  }
}
export function setList(list: string, all: unknown[]) {
  if (all.length) localStorage.setItem(list, JSON.stringify(all));
  else localStorage.removeItem(list);
}

type Disk = typeof import("./notes-disk");
let disk: Promise<Disk> | null = null;
let here: Disk | null = null;
/** The disk's side, asked for as the worker starts. */
export const loadDisk = () => (disk ??= import("./notes-disk").then((it) => (here = it)));

/** Put on the disk: a note, or that it is done. */
export function mark(list: string, note: unknown, done = false): void {
  const id = idOf(note);
  if (id && done) gone.add(id);
  if (!id || !globalThis.indexedDB) return;
  // in the same step once it is loaded: inside `inTurn` it is
  if (here) here.put(list, note, done);
  else
    loadDisk().then(
      (it) => it.put(list, note, done),
      () => {},
    );
}
/** What takes notes, run once `localStorage` is right, in one transaction with what it marks. */
export function inTurn(run: () => void): void {
  if (!globalThis.indexedDB) return run();
  loadDisk().then((it) => it.take(run), run);
}
/** Inside `inTurn`: when what it marked is on the disk. */
export const landing = () => here?.landing() ?? null;
