/**
 * The remembered sizes against the plain files (W-237 A1): the same random calls on PGlite's own
 * file system and on ours, over a store in memory; after each, every path answers the same.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { OpfsAhpFS } from "@electric-sql/pglite/opfs-ahp";
import { sized } from "./files";

const SizedFiles = sized(OpfsAhpFS);

let asked = 0;
/** One file of the browser's private store, in memory: what `createSyncAccessHandle` gives. */
class Handle {
  bytes = new Uint8Array(0);
  getSize() {
    asked += 1;
    return this.bytes.length;
  }
  truncate(n: number) {
    const b = new Uint8Array(n);
    b.set(this.bytes.subarray(0, n));
    this.bytes = b;
  }
  write(from: ArrayBuffer | Uint8Array, { at }: { at: number }) {
    const b = new Uint8Array(from as Uint8Array);
    if (at + b.length > this.bytes.length) this.truncate(at + b.length);
    this.bytes.set(b, at);
    return b.length;
  }
  read(to: ArrayBuffer | Uint8Array, { at }: { at: number }) {
    const b = this.bytes.subarray(at, at + to.byteLength);
    new Uint8Array(to as Uint8Array).set(b);
    return b.length;
  }
  flush() {}
  close() {}
}
const folder = () => {
  const dirs = new Map<string, unknown>();
  const files = new Map<string, unknown>();
  const of = (m: Map<string, unknown>, k: string, make: () => unknown) => {
    if (!m.has(k)) m.set(k, make());
    return Promise.resolve(m.get(k));
  };
  return {
    getDirectoryHandle: (k: string) => of(dirs, k, folder),
    getFileHandle: (k: string) =>
      of(files, k, () => {
        const h = new Handle();
        return { name: k, createSyncAccessHandle: () => Promise.resolve(h) };
      }),
    removeEntry: () => Promise.resolve(),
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
