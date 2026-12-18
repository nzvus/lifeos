/**
 * The store held by the newest page's worker (DT-60, ADR-0069; change `2026-12-18-acqua-local`,
 * slice 9 «Seen on the way»: after a deploy an old tab's worker kept OPFS's handles and the new
 * page's store never opened). On Node's own Web Locks (`navigator.locks`, the same API as the
 * browser's); the store's files stand in as a flag.
 */
import { afterEach, describe, expect, it } from "vitest";
import { holdStore, STORE_LOCK } from "./hold";

/**
 * The browser's rules for one exclusive lock, for a Node with no `navigator.locks` (CI runs 22;
 * Node 24+ has its own, used first): a request waits its turn; `steal` grants at once and
 * rejects the holder's request with an AbortError; `ifAvailable` gets null when held.
 * shortcut: one lock name, no shared mode; drop it when CI's Node has Web Locks.
 */
function fakeLocks(): Pick<LockManager, "request"> {
  type Hold = { abort: (e: Error) => void };
  let holder: Hold | null = null;
  const queue: (() => void)[] = [];
  const next = () => {
    holder = null;
    queue.shift()?.();
  };
  const request = (
    name: string,
    a: LockOptions | ((l: Lock | null) => unknown),
    b?: (l: Lock | null) => unknown,
  ): Promise<unknown> => {
    const opts = typeof a === "function" ? {} : a;
    const cb = (typeof a === "function" ? a : b)!;
    if (opts.ifAvailable && holder) return Promise.resolve(cb(null));
    return new Promise((resolve, reject) => {
      const run = () => {
        const me: Hold = { abort: reject };
        holder = me;
        Promise.resolve(cb({ name, mode: "exclusive" } as Lock)).then(
          (v) => {
            if (holder === me) next();
            resolve(v);
          },
          (e) => {
            if (holder === me) next();
            reject(e);
          },
        );
      };
      if (opts.steal) {
        holder?.abort(new DOMException("stolen", "AbortError"));
        run();
      } else if (holder) queue.push(run);
      else run();
    });
  };
  return { request: request as LockManager["request"] };
}

const locks = navigator.locks ?? fakeLocks();
const tick = () => new Promise((r) => setTimeout(r, 5));

/** A worker of this build: holds the lock and the files, lets go of the files when it hears lost. */
async function worker(files: { holder: string | null }, name: string) {
  const heard: string[] = [];
  const held = await holdStore({
    locks,
    free: async () => (files.holder === null ? true : `held by ${files.holder}`),
    lost: () => {
      heard.push("lost");
      // its asks and its send end, then the store is closed (`worker.ts` letGo)
      setTimeout(() => (files.holder = null), 30);
    },
    stepMs: 5,
    limitMs: 500,
  });
  if (held.ok) files.holder = name;
  return { held, heard };
}

afterEach(async () => {
  // whatever a test left holding: stolen and given back
  await locks.request(STORE_LOCK, { steal: true }, async () => {});
  await tick();
});

describe("holdStore (DT-60)", () => {
  it("the newer worker takes the store; the older hears lost and only then the files open", async () => {
    const files = { holder: null as string | null };
    const old = await worker(files, "old");
    expect(old.held.ok).toBe(true);
    expect(files.holder).toBe("old");
    const t0 = Date.now();
    const neu = await worker(files, "new");
    expect(old.heard).toEqual(["lost"]);
    expect(neu.held.ok).toBe(true);
    // opened only after the old one let go of the files (its 30 ms), never over them
    expect(Date.now() - t0).toBeGreaterThanOrEqual(25);
    expect(files.holder).toBe("new");
    expect(neu.heard).toEqual([]);
  });

  it("a third tab takes it from the second; the first hears nothing more", async () => {
    const files = { holder: null as string | null };
    const a = await worker(files, "a");
    const b = await worker(files, "b");
    const c = await worker(files, "c");
    expect([a.heard, b.heard, c.heard]).toEqual([["lost"], ["lost"], []]);
    expect(files.holder).toBe("c");
  });

  it("a holder built before the lock never lets go: the new one gives up with a reason", async () => {
    // an old build's worker: the files held, no lock asked, deaf to any word
    const files = { holder: "old build" };
    let waited = 0;
    const held = await holdStore({
      locks,
      free: async () => `held by ${files.holder}`,
      lost: () => {
        throw new Error("never told: nobody newer took it");
      },
      wait: async (ms) => void (waited += ms),
      limitMs: 10_000,
    });
    expect(held).toEqual({
      ok: false,
      why: "store held after 10000 ms: held by old build",
    });
    expect(waited).toBe(10_000);
    // the lock given back: the next tab's worker takes it without stealing
    const got = await locks.request(
      STORE_LOCK,
      { ifAvailable: true },
      async (l) => l !== null,
    );
    expect(got).toBe(true);
  });

  it("released by its own worker: no lost is told", async () => {
    const heard: string[] = [];
    const held = await holdStore({
      locks,
      free: async () => true,
      lost: () => heard.push("lost"),
    });
    expect(held.ok).toBe(true);
    if (held.ok) held.release();
    await tick();
    expect(heard).toEqual([]);
  });
});
