/**
 * The file chosen once, on this phone (W-233): the browser's picker, the permission, the read, and
 * the browser's own store (IndexedDB) for the file's handle and the list of openings. Nothing of
 * it goes to the server: no request is made here. Browser only; a trial, deleted after.
 */
import type { Opening } from "./openings";
import { checkSqlite, type FileCheck } from "./sqlite-check";

type Asked = { mode: "read" };
/** What TypeScript's DOM does not declare yet. */
export type FileDoor = FileSystemFileHandle & {
  queryPermission(o: Asked): Promise<PermissionState>;
  requestPermission(o: Asked): Promise<PermissionState>;
};
type Picker = () => Promise<FileDoor[]>;

const picker = () =>
  (window as unknown as { showOpenFilePicker?: Picker }).showOpenFilePicker;
export const canPick = () => typeof picker() === "function";
/** Chrome's picker, any file: Android gives a `.db` no type of its own to filter on. */
export async function pickFile(): Promise<FileDoor> {
  const [file] = await picker()!.call(window);
  return file!;
}

const READ: Asked = { mode: "read" };
export const allowed = async (f: FileDoor) =>
  (await f.queryPermission(READ)) === "granted";
export const askAgain = async (f: FileDoor) =>
  (await f.requestPermission(READ)) === "granted";

export type ReadFile = { modified: number; check: FileCheck };

/** The file read whole and checked. */
export async function readWhole(f: FileDoor): Promise<ReadFile> {
  const file = await f.getFile();
  return {
    modified: file.lastModified,
    check: checkSqlite(new Uint8Array(await file.arrayBuffer())),
  };
}

const NAME = "band-door";
const STORE = "kept";

function open(): Promise<IDBDatabase> {
  return new Promise((done, fail) => {
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => done(r.result);
    r.onerror = () => fail(r.error);
  });
}

async function inStore<T>(
  mode: IDBTransactionMode,
  use: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((done, fail) => {
      const tx = db.transaction(STORE, mode);
      const r = use(tx.objectStore(STORE));
      tx.oncomplete = () => done(r.result);
      tx.onabort = tx.onerror = () => fail(tx.error ?? r.error);
    });
  } finally {
    db.close();
  }
}

export const keptFile = () =>
  inStore<FileDoor | undefined>("readonly", (s) => s.get("file"));
export const keepFile = (f: FileDoor) => inStore("readwrite", (s) => s.put(f, "file"));
export const keptOpenings = async () =>
  (await inStore<Opening[] | undefined>("readonly", (s) => s.get("openings"))) ?? [];
export const keepOpenings = (list: readonly Opening[]) =>
  inStore("readwrite", (s) => s.put(list, "openings"));

export const inApp = () => window.matchMedia("(display-mode: standalone)").matches;
/** Chrome's main version, or null in another browser. */
export const chromeVersion = () =>
  /Chrom(?:e|ium)\/(\d+)/.exec(navigator.userAgent)?.[1] ?? null;
