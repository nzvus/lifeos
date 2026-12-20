// Q-618 (a), floors.md 5: the replay saves a page only once it has settled.
import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { quiet, settled, settleHook, watchNet } from "./settle.mjs";

const req = (type) => ({ resourceType: () => type });

describe("watchNet (Q-618)", () => {
  it("counts fetches and scripts in flight, never a font's open request", () => {
    const page = new EventEmitter();
    const net = watchNet(page);
    const [action, font] = [req("fetch"), req("font")];
    page.emit("request", action);
    page.emit("request", font);
    expect([net.inflight, net.events]).toEqual([1, 1]);
    page.emit("requestfinished", action);
    page.emit("requestfinished", action); // told twice: counted once
    expect([net.inflight, net.events]).toEqual([0, 2]);
  });
});

describe("settleHook and quiet (Q-618)", () => {
  beforeEach(() => {
    globalThis.window = globalThis;
    globalThis.requestAnimationFrame = (f) => setTimeout(f, 1);
  });
  afterEach(() => {
    delete globalThis.__replaySettle;
    delete globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__;
    delete globalThis.requestAnimationFrame;
    delete globalThis.window;
  });

  it("is not hydrated before React's first commit", async () => {
    settleHook();
    expect(await quiet()).toEqual({ hydrated: false, still: true });
  });

  it("is still after a commit with nothing scheduled", async () => {
    settleHook();
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__.onCommitFiberRoot(1, { callbackNode: null });
    expect(await quiet()).toEqual({ hydrated: true, still: true });
  });

  it("is not still while React has a render scheduled (it yields to the frames)", async () => {
    settleHook();
    const root = { callbackNode: {} };
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__.onCommitFiberRoot(1, root);
    expect((await quiet()).still).toBe(false);
    root.callbackNode = null;
    expect((await quiet()).still).toBe(true);
  });

  it("is not still when effects run in its two frames", async () => {
    settleHook();
    const hook = window.__REACT_DEVTOOLS_GLOBAL_HOOK__;
    hook.onCommitFiberRoot(1, { callbackNode: null });
    const look = quiet();
    hook.onPostCommitFiberRoot(1);
    expect((await look).still).toBe(false);
  });
});

describe("settled (Q-618)", () => {
  it("waits through a look that saw a request start, then says yes", async () => {
    const net = { inflight: 0, events: 0 };
    const looks = [
      { hydrated: false, still: true },
      { hydrated: true, still: false },
      { hydrated: true, still: true },
      { hydrated: true, still: true },
    ];
    const page = {
      evaluate: async () => {
        if (looks.length === 2) net.events++; // a read on open started in this look
        return looks.shift();
      },
    };
    expect(await settled(page, net, 1000)).toBe(true);
    expect(looks).toHaveLength(0);
  });

  it("says no at its cap while a request stays open", async () => {
    const net = { inflight: 1, events: 0 };
    expect(
      await settled({ evaluate: async () => ({ hydrated: true, still: true }) }, net, 30),
    ).toBe(false);
  });

  it("looks again when a navigation breaks a look", async () => {
    let n = 0;
    const page = {
      evaluate: async () => {
        if (n++ === 0) throw new Error("Execution context was destroyed");
        return { hydrated: true, still: true };
      },
    };
    expect(await settled(page, { inflight: 0, events: 0 }, 1000)).toBe(true);
  });
});
