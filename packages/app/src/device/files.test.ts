/**
 * The remembered sizes against the plain files (W-237 A1): the same random calls on PGlite's own
 * file system and on ours, over a store in memory; after each, every path answers the same.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { OpfsAhpFS } from "@electric-sql/pglite/opfs-ahp";
import { PGlite } from "@electric-sql/pglite";
import { sized } from "./files";

const SizedFiles = sized(OpfsAhpFS);

let asked = 0;
/** Told at each write and each cut: a worker may be gone just after it. */
let written = () => {};
/** One file of the browser's private store, in memory: what `createSyncAccessHandle` gives. */
class Handle {
  constructor(
    private room = new Uint8Array(0),
    private size = 0,
  ) {}
  copy = () => new Handle(this.room.slice(0, this.size), this.size);
  blob = () => new Blob([this.room.slice(0, this.size)]);
  getSize() {
    asked += 1;
    return this.size;
  }
  truncate(n: number) {
    this.grow(n);
    written();
  }
  private grow(n: number) {
    if (n > this.room.length) {
      const b = new Uint8Array(Math.max(n, 2 * this.room.length));
      b.set(this.room.subarray(0, this.size));
      this.room = b;
    }
    if (n < this.size) this.room.fill(0, n, this.size);
    this.size = n;
  }
  write(from: ArrayBuffer | Uint8Array, { at }: { at: number }) {
    const b = new Uint8Array(from as Uint8Array);
    if (at + b.length > this.size) this.grow(at + b.length);
    this.room.set(b, at);
    written();
    return b.length;
  }
  read(to: ArrayBuffer | Uint8Array, { at }: { at: number }) {
    const b = this.room.subarray(at, Math.min(this.size, at + to.byteLength));
    // the view itself: a copy of a typed array would take the bytes and lose them
    (to instanceof Uint8Array ? to : new Uint8Array(to)).set(b);
    return b.length;
  }
  flush() {}
  close() {}
}
type Folder = {
  getDirectoryHandle(k: string): Promise<Folder>;
  getFileHandle(k: string): Promise<unknown>;
  removeEntry(k: string): Promise<void>;
  /** The disk as it is now, as a worker gone at this moment leaves it. */
  copy(): Folder;
};
const folder = (
  dirs = new Map<string, Folder>(),
  files = new Map<string, Handle>(),
): Folder => {
  const of = <T>(m: Map<string, T>, k: string, make: () => T): T => {
    if (!m.has(k)) m.set(k, make());
    return m.get(k)!;
  };
  return {
    getDirectoryHandle: (k: string): Promise<Folder> =>
      Promise.resolve(of(dirs, k, folder)),
    getFileHandle: (k: string) => {
      const h = of(files, k, () => new Handle());
      return Promise.resolve({
        name: k,
        createSyncAccessHandle: () => Promise.resolve(h),
        getFile: () => Promise.resolve(h.blob()),
      });
    },
    removeEntry: (k: string) => Promise.resolve(void files.delete(k)),
    copy: (): Folder =>
      folder(
        new Map([...dirs].map(([k, d]) => [k, d.copy()])),
        new Map([...files].map(([k, f]) => [k, f.copy()])),
      ),
  };
};

const opened = async <T extends OpfsAhpFS>(fs: T): Promise<T> => {
  await fs.init({} as never, {} as never);
  return fs;
};
const outcome = (f: () => unknown) => {
  try {
    return { is: f() };
  } catch (e) {
    return { threw: String((e as { code?: unknown }).code) };
  }
};

describe("SizedFiles", () => {
  beforeAll(() => {
    const root = folder();
    vi.stubGlobal("navigator", {
      storage: { getDirectory: () => Promise.resolve(root) },
    });
    // the marks' times: the two systems are called one after the other
    vi.useFakeTimers({ toFake: ["Date"], now: 1_000_000 });
  });
  afterAll(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("asks the browser once while nothing is written, and again after a write", async () => {
    const fs = await opened(new SizedFiles("once", { initialPoolSize: 4 }));
    fs.writeFile("/a", new Uint8Array(3));
    const fd = fs.open("/a");
    asked = 0;
    for (let i = 0; i < 10; i += 1) expect(fs.fstat(fd).size).toBe(3);
    expect(asked).toBe(1);
    fs.write(fd, new Uint8Array(5) as never, 0, 5, 3);
    expect(fs.fstat(fd).size).toBe(8);
    fs.truncate("/a", 2);
    expect(fs.fstat(fd).size).toBe(2);
  });

  it("answers as the plain files after each of 3.000 random calls", async () => {
    const opts = { initialPoolSize: 400, maintainedPoolSize: 400 };
    const both = [
      await opened(new OpfsAhpFS("plain", opts)),
      await opened(new SizedFiles("sized", opts)),
    ] as const;
    let seed = 11;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
    const names = ["/d", "/d/a", "/d/b", "/e", "/e/a", "/c", "/f"];
    for (const fs of both) for (const d of ["/d", "/e"]) fs.mkdir(d);
    const fds: number[] = [];
    let good = 0;
    for (let i = 0; i < 3000; i += 1) {
      vi.setSystemTime(1_000_000 + i);
      const [p, q, n, at] = [names[rnd(7)]!, names[rnd(7)]!, rnd(50), rnd(80)];
      const fd = fds.length ? fds[rnd(fds.length)]! : 0;
      const bytes = new Uint8Array(n).fill(i % 251);
      const pick = rnd(12);
      const call = (fs: OpfsAhpFS): unknown =>
        [
          () => fs.writeFile(p, bytes),
          () => fs.open(p),
          () => fs.write(fd, bytes as never, 0, n, at),
          () => fs.write(fd, bytes as never, 0, n, at),
          () => fs.write(fd, bytes as never, 0, n, at),
          () => fs.truncate(p, at),
          () => fs.rename(p, q),
          () => fs.unlink(p),
          () => fs.chmod(p, 33152 + (n % 8)),
          () => fs.utimes(p, i, i),
          () => fs.close(fd),
          () => (rnd(4) ? undefined : fs.rmdir(p)),
        ][pick]!();
      // a folder over itself would loop in PGlite's own tree
      if (pick === 6 && q.startsWith(p)) continue;
      const kept = seed;
      const a = outcome(() => call(both[0]));
      seed = kept;
      const b = outcome(() => call(both[1]));
      expect(b).toEqual(a);
      if ("is" in a) good += 1;
      if (pick === 1 && "is" in a) fds.push(a.is as number);
      if (pick === 10 && "is" in a) fds.splice(fds.indexOf(fd), 1);
      for (const x of names)
        expect(outcome(() => both[1].lstat(x))).toEqual(outcome(() => both[0].lstat(x)));
      for (const x of fds)
        expect(outcome(() => both[1].fstat(x))).toEqual(outcome(() => both[0].fstat(x)));
    }
    expect(good).toBeGreaterThan(1000);
  });
});

describe("a store its page left half made", () => {
  afterAll(() => {
    written = () => {};
    vi.unstubAllGlobals();
  });
  const on = async (root: Folder) => {
    vi.stubGlobal("navigator", {
      storage: { getDirectory: () => Promise.resolve(root) },
    });
    const opts = { initialPoolSize: 1500, maintainedPoolSize: 200 };
    const db = new PGlite({ fs: new SizedFiles("half", opts) });
    await db.waitReady;
    return db;
  };

  // one store made, the disk copied at each of these writes: among the empty files, then as the
  // database is copied in, from its first file to its last
  const AT = [300, 1600, 2500, 3900];
  it("opens from each moment it may be left at, and keeps a row", async () => {
    const root = folder();
    const left: Folder[] = [];
    let n = 0;
    written = () => void (AT.includes(++n) && left.push(root.copy()));
    const whole = await on(root);
    written = () => {};
    await whole.close();
    expect(left).toHaveLength(AT.length);
    for (const disk of left) {
      const db = await on(disk);
      await db.exec("create table a (n int); insert into a values (7)");
      await db.close();
      // finished now: the next open keeps what is in it
      const next = await on(disk);
      expect((await next.query("select n from a")).rows).toEqual([{ n: 7 }]);
      await next.close();
    }
  }, 60_000);
});

describe("a store its page left while the state file was written anew", () => {
  afterAll(() => {
    written = () => {};
    vi.unstubAllGlobals();
  });
  const on = async (root: Folder) => {
    vi.stubGlobal("navigator", {
      storage: { getDirectory: () => Promise.resolve(root) },
    });
    const opts = { initialPoolSize: 1200, maintainedPoolSize: 20 };
    const fs = new SizedFiles("anew", opts);
    const db = new PGlite({ fs });
    await db.waitReady;
    return { fs, db };
  };

  it("opens with every row from each of its moments, and once more", async () => {
    const root = folder();
    const { fs, db } = await on(root);
    await db.exec("create table a (n int); insert into a values (1)");
    await fs.checkpointState();
    // the copy is now of before this table: a store opened from an old one has no such row
    await db.exec("create table b (n int); insert into b values (7)");
    const left: Folder[] = [];
    written = () => void left.push(root.copy());
    await fs.checkpointState();
    written = () => {};
    await db.close();
    for (const disk of left)
      for (let time = 0; time < 2; time += 1) {
        const next = await on(disk);
        expect((await next.db.query("select n from b")).rows).toEqual([{ n: 7 }]);
        await next.db.close();
      }
    // the copy emptied and written, then the state file itself
    expect(left).toHaveLength(4);
  }, 60_000);
});
