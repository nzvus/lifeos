/**
 * The store's files, each one's size remembered (W-237 A1). Postgres asks how long a file is
 * before nearly every scan (one day of Oggi: 6.300 times), and PGlite 0.5.8 asks the browser each
 * time (`getSize`, a call to another process: more than half of a day's time). The worker holds
 * every file alone (OPFS's exclusive handles), so a size changes only by a call made here: a
 * write or a truncate forgets that file, whatever moves names or marks forgets all.
 *
 * And a store left half made is made to its end (W-237). PGlite makes its many empty files
 * (`initialPoolSize`) only where there is no state file, and writes that file first: a page gone
 * in the store's first seconds left a few, and each later open added `maintainedPoolSize` more and
 * failed («No more file handles»), load after load, till they were enough. So:
 * a state file whose first line names no file is of a store never finished. That line is written
 * again, with every file, as soon as the database is made and before its first query, so no row
 * was ever in such a store; what is half there goes back to the empty files, and the rest of them
 * are made.
 *
 * And the state file is never the only one (W-237 (8)). It alone says which file is which, and
 * PGlite empties it, then writes it anew, at the first query and each minute: a page killed between
 * the two left it empty, and the next open began a new store, every row not sent yet gone (10 of 10
 * such kills in Chrome). So what it is to hold is written beside it first (`COPY`), and a state file
 * empty or cut is put back from there. The copy is the right one — argued from: (P1) only that
 * rewrite empties the state file; (P2) the copy was written whole, and flushed, just before, in the
 * same step; a state file that reads is never touched.
 */
import type { FileHandle } from "./answers";

type Node = { type: string; children?: Record<string, Node> };
type Stats = { size: number; mode: number };
/** What is used of PGlite's file system: the worker gives its class (only it opens a database). */
type Files = {
  readonly dataDir?: string | undefined;
  readonly initialPoolSize: number;
  state: { root: Node };
  init(pg: never, opts: never): Promise<{ emscriptenOpts: object }>;
  maintainPool(size?: number): Promise<void>;
  checkpointState(): Promise<void>;
  closeFs(): Promise<void>;
  lstat(path: string): Stats;
  open(path: string, flags?: string, mode?: number): number;
  close(fd: number): void;
  write(fd: number, bytes: never, offset: number, length: number, at: number): number;
  truncate(path: string, length: number): void;
  writeFile(path: string, data: never, options?: never): void;
  chmod(path: string, mode: number): void;
  utimes(path: string, atime: number, mtime: number): void;
  rename(from: string, to: string): void;
  unlink(path: string): void;
  rmdir(path: string): void;
};
type Calls = Omit<Files, "dataDir" | "initialPoolSize" | "state">;
type Args<K extends keyof Calls> = Parameters<Calls[K]>;
// a class to extend: TypeScript asks for exactly this shape of constructor
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Class = new (...a: any[]) => Files;

const STATE = "state.txt";
/** What the state file is to hold, written whole before it is emptied. */
const COPY = "state.copy.txt";

const folderOf = async (folder: string) =>
  (await navigator.storage.getDirectory()).getDirectoryHandle(folder, { create: true });
const textOf = (at: FileSystemDirectoryHandle, name: string) =>
  at
    .getFileHandle(name)
    .then((f) => f.getFile())
    .catch(() => null);
/** A file's handle, exclusive: a worker's own call (lib «webworker»; the app's types are the DOM's). */
export const handleOf = (file: FileSystemFileHandle) =>
  (
    file as unknown as { createSyncAccessHandle(): Promise<FileHandle> }
  ).createSyncAccessHandle();

const reads = (json: string) => {
  try {
    return !!JSON.parse(json);
  } catch {
    return false;
  }
};

/** A state file left empty or cut by a page killed as it was written: put back from its copy. */
async function putBack(at: FileSystemDirectoryHandle): Promise<void> {
  const copy = await (await textOf(at, COPY))?.text();
  const state = await (await textOf(at, STATE))?.text();
  if (!copy || state === undefined || reads(state.split("\n", 1)[0]!) || !reads(copy))
    return;
  const file = await handleOf(await at.getFileHandle(STATE));
  // killed here too: the copy stands, and the next open does it again
  file.truncate(0);
  file.write(new TextEncoder().encode(copy), { at: 0 });
  file.flush();
  file.close();
}

/** Whether the store in this folder was begun and never finished, by its state file. */
async function halfMade(at: FileSystemDirectoryHandle): Promise<boolean> {
  const file = await textOf(at, STATE);
  if (!file) return false;
  // that line is some 100 bytes; a finished store's is long, and cut here is no state at all
  const [first] = (await file.slice(0, 1000).text()).split("\n", 1);
  try {
    const { root } = JSON.parse(first!) as { root: Node };
    return Object.keys(root.children!).length === 0;
  } catch {
    // a finished store's, or none: then PGlite begins anew by itself
    return false;
  }
}

export const sized = <C extends Class>(Base: C) =>
  class SizedFiles extends Base {
    known = new Map<string, Stats>();
    /** The path an open file's number stands for, to forget it on a write. */
    paths = new Map<number, string>();

    /** Begun before and never finished: seen as it opens, mended in the first `maintainPool`. */
    half = false;

    /** The state file's copy, held while the store is. */
    copy: FileHandle | null = null;

    override async init(...a: Args<"init">): Promise<{ emscriptenOpts: object }> {
      const at = await folderOf(this.dataDir!);
      await putBack(at);
      this.half = await halfMade(at);
      const made = await super.init(...a);
      // after the state file's: who holds that one holds the store
      this.copy = await handleOf(await at.getFileHandle(COPY, { create: true }));
      return made;
    }
    override async checkpointState(): Promise<void> {
      try {
        // the first is asked once PGlite has opened its files
        this.copy!.truncate(0);
        this.copy!.write(new TextEncoder().encode(JSON.stringify(this.state)), { at: 0 });
        this.copy!.flush();
      } catch {
        // no room left, or no copy: the state file stays, whole with its later lines; asked again
        return;
      }
      // in the same step: nothing changes the state between the two
      return super.checkpointState();
    }
    override closeFs(): Promise<void> {
      // PGlite's own are closed after it, the state file's last (`worker.ts` `storeFree`)
      this.copy?.close();
      this.copy = null;
      return super.closeFs();
    }
    override maintainPool(size?: number): Promise<void> {
      if (!this.half) return super.maintainPool(size);
      this.half = false;
      this.empty(this.state.root, "");
      return super.maintainPool(this.initialPoolSize);
    }
    /** Every file under a folder back among the empty ones, the folders gone. */
    empty(at: Node, path: string): void {
      for (const [name, node] of Object.entries(at.children ?? {})) {
        const to = `${path}/${name}`;
        if (node.type === "file") this.unlink(to);
        else {
          this.empty(node, to);
          this.rmdir(to);
        }
      }
    }

    override lstat(path: string): Stats {
      let s = this.known.get(path);
      if (!s) this.known.set(path, (s = super.lstat(path)));
      return { ...s };
    }
    override open(...a: Args<"open">): number {
      const fd = super.open(...a);
      this.paths.set(fd, a[0]);
      return fd;
    }
    override close(fd: number): void {
      super.close(fd);
      this.paths.delete(fd);
    }
    override write(...a: Args<"write">): number {
      try {
        return super.write(...a);
      } finally {
        // forgotten also when it threw: some of it may be written
        this.forget(this.paths.get(a[0]));
      }
    }
    override truncate(...a: Args<"truncate">): void {
      this.forget(a[0]);
      super.truncate(...a);
    }
    override writeFile(...a: Args<"writeFile">): void {
      this.known.clear();
      super.writeFile(...a);
    }
    override chmod(...a: Args<"chmod">): void {
      this.known.clear();
      super.chmod(...a);
    }
    override utimes(...a: Args<"utimes">): void {
      this.known.clear();
      super.utimes(...a);
    }
    override rename(...a: Args<"rename">): void {
      this.known.clear();
      super.rename(...a);
    }
    override unlink(...a: Args<"unlink">): void {
      this.known.clear();
      super.unlink(...a);
    }
    override rmdir(...a: Args<"rmdir">): void {
      this.known.clear();
      super.rmdir(...a);
    }

    forget(path: string | undefined): void {
      if (path === undefined) this.known.clear();
      else this.known.delete(path);
    }
  };
