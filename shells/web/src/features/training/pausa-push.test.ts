import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The hook's effects as React runs them, with no page: each hook by its place, all the cleanups
// of a draw before its new effects.
const fake = vi.hoisted(() => {
  type Slot = {
    ref?: { current: unknown };
    deps?: unknown[];
    off?: (() => void) | undefined;
  };
  let slots: Slot[] = [];
  let at = 0;
  let due: { s: Slot; run: () => (() => void) | undefined }[] = [];
  const slot = () => (slots[at++] ??= {});
  return {
    useRef: (v: unknown) => (slot().ref ??= { current: v }),
    useEffect: (run: () => (() => void) | undefined, deps: unknown[]) => {
      const s = slot();
      if (s.deps?.every((d, i) => Object.is(d, deps[i]))) return;
      s.deps = deps;
      due.push({ s, run });
    },
    draw: (f: () => void) => {
      at = 0;
      due = [];
      f();
      for (const { s } of due) s.off?.();
      for (const { s, run } of due) s.off = run();
    },
    leave: () => {
      for (const s of slots) s.off?.();
      slots = [];
    },
  };
});
vi.mock("react", () => ({ useRef: fake.useRef, useEffect: fake.useEffect }));
import { usePausaPush } from "./pausa-push";

const GYM = "/corpo/sessione/1";
const T0 = 1_800_000_000_000;
const END = T0 + 90_000;
const rest = { kind: "rest", from: T0, seconds: 90 };
const page = { pathname: GYM };
const view = { visibilityState: "visible" };
let kept = new Map<string, Response>();

const draw = (live: boolean, phase: Parameters<typeof usePausaPush>[1]) =>
  fake.draw(() => usePausaPush(live, phase));

/** What the real `sw.js` shows for a push: «Pausa finita», or the silent one closed at once. */
async function push(endAt: number) {
  await new Promise((r) => setTimeout(r, 5)); // the page's writes land
  const on: Record<string, (e: unknown) => void> = {};
  const shown: { title: string; data?: { url: string } }[] = [];
  const self = {
    addEventListener: (k: string, f: (e: unknown) => void) => (on[k] = f),
    registration: {
      showNotification: async (title: string, o: { data?: { url: string } }) =>
        void shown.push({ title, ...o }),
      getNotifications: async () => [],
    },
  };
  runInNewContext(
    readFileSync(new URL("../../../public/sw.js", import.meta.url), "utf8"),
    { self, caches },
  );
  let done: Promise<void> | undefined;
  on["push"]!({
    data: { json: () => ({ endAt }) },
    waitUntil: (p: Promise<void>) => (done = p),
  });
  await done;
  return shown[0]!.title === "Pausa finita"
    ? "rings, opens " + shown[0]!.data!.url
    : "silent";
}

describe("the pausa's push and a move out of the gym (W-132, Q-555 (a); DT-62)", () => {
  beforeEach(() => {
    kept = new Map();
    page.pathname = GYM;
    view.visibilityState = "visible";
    vi.spyOn(Date, "now").mockReturnValue(T0);
    vi.stubGlobal("location", page);
    vi.stubGlobal("document", {
      get visibilityState() {
        return view.visibilityState;
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    vi.stubGlobal("caches", {
      open: async () => ({
        put: async (k: string, r: Response) => void kept.set(k, r),
        match: async (k: string) => kept.get(k)?.clone(),
      }),
    });
  });
  afterEach(() => {
    fake.leave();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const inPausa = () => {
    draw(true, { kind: "idle" });
    draw(true, rest);
  };

  it("in the gym, on screen: silent, the page beeps itself", async () => {
    inPausa();
    expect(await push(END)).toBe("silent");
  });
  it("the phone locked on the gym: rings, and a tap opens the gym", async () => {
    view.visibilityState = "hidden";
    inPausa();
    expect(await push(END)).toBe("rings, opens " + GYM);
  });
  it("left by a move with the pausa running: rings, and a tap opens the gym", async () => {
    inPausa();
    page.pathname = "/oggi";
    fake.leave();
    expect(await push(END)).toBe("rings, opens " + GYM);
  });
  it("back in the gym before its end: silent again", async () => {
    inPausa();
    fake.leave();
    inPausa();
    expect(await push(END)).toBe("silent");
  });
  it("back, and the next serie begun (the pausa skipped): silent, also once left again", async () => {
    inPausa();
    fake.leave();
    inPausa();
    draw(true, { kind: "set", from: T0 });
    fake.leave();
    expect(await push(END)).toBe("silent");
  });
  it("the pausa moved by − / +: only its new end rings", async () => {
    inPausa();
    draw(true, { ...rest, seconds: 120 });
    fake.leave();
    expect(await push(END)).toBe("silent");
    expect(await push(T0 + 120_000)).toBe("rings, opens " + GYM);
  });
  it("the sessione finished or deleted in a pausa, then left: silent", async () => {
    inPausa();
    draw(false, rest);
    fake.leave();
    expect(await push(END)).toBe("silent");
  });
  it("left when the pausa is already over (the page beeped): a late push is silent", async () => {
    inPausa();
    vi.spyOn(Date, "now").mockReturnValue(END + 1);
    fake.leave();
    expect(await push(END)).toBe("silent");
  });
});
