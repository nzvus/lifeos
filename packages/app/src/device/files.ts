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
 */
type Node = { type: string; children?: Record<string, Node> };
type Stats = { size: number; mode: number };
/** What is used of PGlite's file system: the worker gives its class (only it opens a database). */
type Files = {
  readonly dataDir?: string | undefined;
  readonly initialPoolSize: number;
  state: { root: Node };
  init(pg: never, opts: never): Promise<{ emscriptenOpts: object }>;
  maintainPool(size?: number): Promise<void>;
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

/** Whether the store in this folder was begun and never finished, by its state file. */
async function halfMade(folder: string): Promise<boolean> {
  const root = await navigator.storage.getDirectory();
  const file = await root
    .getDirectoryHandle(folder)
    .then((d) => d.getFileHandle("state.txt"))
    .then((f) => f.getFile())
    .catch(() => null);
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

    override async init(...a: Args<"init">): Promise<{ emscriptenOpts: object }> {
      this.half = await halfMade(this.dataDir!);
      return super.init(...a);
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
