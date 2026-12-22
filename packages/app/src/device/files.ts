/**
 * The store's files, each one's size remembered (W-237 A1). Postgres asks how long a file is
 * before nearly every scan (one day of Oggi: 6.300 times), and PGlite 0.5.8 asks the browser each
 * time (`getSize`, a call to another process: more than half of a day's time). The worker holds
 * every file alone (OPFS's exclusive handles), so a size changes only by a call made here: a
 * write or a truncate forgets that file, whatever moves names or marks forgets all.
 */
type Stats = { size: number; mode: number };
/** What is used of PGlite's file system: the worker gives its class (only it opens a database). */
type Files = {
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
type Args<K extends keyof Files> = Parameters<Files[K]>;
// a class to extend: TypeScript asks for exactly this shape of constructor
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Class = new (...a: any[]) => Files;

export const sized = <C extends Class>(Base: C) =>
  class SizedFiles extends Base {
    known = new Map<string, Stats>();
    /** The path an open file's number stands for, to forget it on a write. */
    paths = new Map<number, string>();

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
