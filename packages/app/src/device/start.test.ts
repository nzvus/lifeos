/**
 * The page's side of the device's end (DT-60; change `2026-12-18-acqua-local`, slice 9 «Seen on
 * the way»): when the worker says `failed` (the store did not open) or `off` (a newer tab's worker
 * took it, `hold.ts`), an ask waiting for it answers `off` at once — the page then takes the
 * server's way — and no worker starts again in this page. Before, such an ask waited for ever.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FromWorker } from "./worker";

class FakeWorker {
  static made: FakeWorker[] = [];
  onmessage: ((e: { data: FromWorker }) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  sent: unknown[] = [];
  ended = false;
  constructor(
    _url?: unknown,
    readonly opts?: WorkerOptions,
  ) {
    FakeWorker.made.push(this);
  }
  postMessage(m: unknown) {
    this.sent.push(m);
  }
  terminate() {
    this.ended = true;
  }
  say(m: FromWorker) {
    this.onmessage?.({ data: m });
  }
}

const store = new Map<string, string>([["lifeos.locale", "on"]]);

beforeEach(() => {
  FakeWorker.made = [];
  store.clear();
  store.set("lifeos.locale", "on");
  vi.resetModules();
  vi.stubEnv("LIFEOS_DEVICE_WORKER", "/device/w/worker-x.js");
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("location", { search: "" });
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
  vi.stubGlobal("document", { addEventListener: () => {}, visibilityState: "visible" });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const read = {
  do: "read",
  day: "2026-12-18",
  now: "2026-12-18T12:00:00Z",
  say: {},
} as never;

describe("the switch's levels (Q-585 (a), W-237 A2)", () => {
  const turned = async (search: string) => {
    vi.stubGlobal("location", { search });
    const { localLevel, localOn } = await import("./start");
    return {
      level: localLevel(),
      on: localOn(),
      kept: store.get("lifeos.locale") ?? null,
    };
  };
  it("«si» keeps «on», «oggi» its own level, «no» takes either off; another word changes nothing", async () => {
    store.clear();
    expect(await turned("")).toEqual({ level: null, on: false, kept: null });
    expect(await turned("?locale=si")).toEqual({ level: "on", on: true, kept: "on" });
    expect(await turned("?locale=boh")).toEqual({ level: "on", on: true, kept: "on" });
    expect(await turned("?locale=oggi")).toEqual({
      level: "oggi",
      on: true,
      kept: "oggi",
    });
    expect(await turned("")).toEqual({ level: "oggi", on: true, kept: "oggi" });
    expect(await turned("?locale=si")).toEqual({ level: "on", on: true, kept: "on" });
    expect(await turned("?locale=no")).toEqual({ level: null, on: false, kept: null });
  });

  /** The browser's service worker side: what the page registers, and the caches it empties. */
  const tended = async (level: string | null, search: string, now: string | null) => {
    if (level) store.set("lifeos.locale", level);
    else store.delete("lifeos.locale");
    vi.stubGlobal("location", { search });
    const caches = new Set(["pausa", "oggi-now", "oggi-1"]);
    const active = now === null ? null : { scriptURL: "https://app.test" + now };
    const registered: string[] = [];
    vi.stubGlobal("caches", {
      keys: async () => [...caches],
      delete: async (n: string) => caches.delete(n),
    });
    vi.stubGlobal("navigator", {
      serviceWorker: {
        controller: active,
        ready: Promise.resolve({ active: { scriptURL: "", postMessage: () => {} } }),
        getRegistration: async () => (active ? { active, waiting: null } : undefined),
        register: async (to: string) => void registered.push(to),
        addEventListener: () => {},
      },
    });
    const { tendShell } = await import("./shell");
    await tendShell();
    return { registered, caches: [...caches] };
  };
  const all = ["pausa", "oggi-now", "oggi-1"];
  it("off and «on»: no service worker is registered, the push's stays as it is", async () => {
    for (const level of [null, "on"])
      for (const now of [null, "/sw.js"]) {
        vi.resetModules();
        expect(await tended(level, "", now)).toEqual({ registered: [], caches: all });
      }
  });
  it("«oggi»: the push's file registered as the one that keeps the app", async () => {
    const got = await tended("oggi", "", "/sw.js");
    expect(got).toEqual({ registered: ["/sw.js?oggi"], caches: all });
  });
  it("turned off: the push's own again, its cache kept, the app's gone", async () => {
    const got = await tended("oggi", "?locale=no", "/sw.js?oggi");
    expect(got).toEqual({ registered: ["/sw.js"], caches: ["pausa"] });
  });
});

describe("a whole day asked of the device (W-237 A2)", () => {
  const day = { day: "2026-12-15", now: "2026-12-16T12:00:00Z", area: "oggi" } as const;
  const start = async () => {
    store.set("lifeos.locale", "oggi");
    const m = await import("./start");
    m.startDevice();
    return { ...m, w: FakeWorker.made[0]! };
  };
  it("each answer goes to its own ask, whatever their order; an ask's and a day's never mix", async () => {
    const { askDay, ask, w } = await start();
    const [one, two, water] = [askDay(day), askDay({ ...day, day: null }), ask(read)];
    expect(w.sent.map((m) => (m as { ask: number }).ask)).toEqual([1, 2, 3]);
    w.say({ dayAnswer: 2, value: { day: "two", ms: 1 } });
    w.say({ answer: 3, value: { off: true } });
    w.say({ dayAnswer: 1, value: { day: "one", ms: 1 } });
    await expect(one).resolves.toEqual({ day: "one", ms: 1 });
    await expect(two).resolves.toEqual({ day: "two", ms: 1 });
    await expect(water).resolves.toEqual({ off: true });
  });
  it("off with no worker, and at once when it ends", async () => {
    const { askDay, w } = await start();
    const waiting = askDay(day);
    w.say({ off: "taken" });
    await expect(waiting).resolves.toEqual({ off: true });
    await expect(askDay(day)).resolves.toEqual({ off: true });
  });
  it("nobody signed in: no day is given until a sync goes through, on a later page too", async () => {
    const { askDay, dayReady, w } = await start();
    w.say({ state: { at: "synced", mark: 1, outbox: 0 } });
    expect(dayReady()).toBe(true);
    w.say({ state: { at: "stopped", why: "signed_out", detail: "", outbox: 0 } });
    expect(dayReady()).toBe(false);
    await expect(askDay(day)).resolves.toEqual({ off: true });
    vi.resetModules();
    FakeWorker.made = [];
    const later = await start();
    // the store's own first word is no answer of the server's
    later.w.say({ state: { at: "synced", mark: 1, outbox: 0 } });
    await expect(later.askDay(day)).resolves.toEqual({ off: true });
    later.w.say({ state: { at: "syncing", outbox: 0 } });
    later.w.say({ state: { at: "synced", mark: 1, outbox: 0 } });
    void later.askDay(day);
    expect(later.w.sent).toHaveLength(1);
  });
  it("a sync refused: with the network the day is the server's, on a later page too; with none the device's; a sync that goes through ends it", async () => {
    const net = { onLine: true };
    vi.stubGlobal("navigator", net);
    const { askDay, dayReady, w } = await start();
    w.say({ state: { at: "synced", mark: 1, outbox: 1 } });
    w.say({ state: { at: "syncing", outbox: 1 } });
    w.say({ state: { at: "stopped", why: "conflict", detail: "23505", outbox: 1 } });
    expect(dayReady()).toBe(false);
    await expect(askDay(day)).resolves.toEqual({ off: true });
    vi.resetModules();
    FakeWorker.made = [];
    const later = await start();
    later.w.say({ state: { at: "synced", mark: 1, outbox: 1 } });
    await expect(later.askDay(day)).resolves.toEqual({ off: true });
    net.onLine = false;
    expect(later.dayReady()).toBe(true);
    void later.askDay(day);
    expect(later.w.sent).toHaveLength(1);
    net.onLine = true;
    later.w.say({ state: { at: "syncing", outbox: 1 } });
    later.w.say({ state: { at: "synced", mark: 2, outbox: 0 } });
    expect(later.dayReady()).toBe(true);
  });
});

describe("another person signs in, or out, on this device (W-237)", () => {
  const start = async (level: string) => {
    store.set("lifeos.locale", level);
    const m = await import("./start");
    m.startDevice();
    return { ...m, w: FakeWorker.made.at(-1)! };
  };
  const synced = { state: { at: "synced", mark: 1, outbox: 0 } } as const;
  const through = [{ state: { at: "syncing", outbox: 0 } } as const, synced];
  const act = { name: "addWater", args: [], now: "2026-12-18T12:00:00Z" };

  it("«Esci» or a sign-in shuts it at once: no day, no write, its worker gone; a sync that goes through opens it", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    for (const level of ["on", "oggi"]) {
      vi.resetModules();
      const { shut, isShut, askDay, askAct, w } = await start(level);
      w.say(synced);
      expect(isShut()).toBe(false);
      shut();
      expect([isShut(), w.ended]).toEqual([true, true]);
      await expect(askDay({ day: null, now: act.now, area: "oggi" })).resolves.toEqual({
        off: true,
      });
      // the next page: its worker opens, and nothing is asked of it till the server answered
      vi.resetModules();
      const next = await start(level);
      next.w.say(synced);
      await expect(next.askAct(act)).resolves.toEqual({ off: true });
      expect([next.isShut(), next.dayReady()]).toEqual([true, false]);
      for (const m of through) next.w.say(m);
      expect(next.isShut()).toBe(false);
    }
  });

  it("the weather kept for its days names the city: gone with «Esci», and with the switch off", async () => {
    const { shut, WEATHER } = await start("oggi");
    store.set(WEATHER, "{}");
    shut();
    expect(store.has(WEATHER)).toBe(false);
    store.set(WEATHER, "{}");
    vi.resetModules();
    vi.stubGlobal("location", { search: "?locale=no" });
    (await import("./start")).startDevice();
    expect(store.has(WEATHER)).toBe(false);
  });

  it("off, nothing is kept in the browser", async () => {
    store.clear();
    const { shut } = await import("./start");
    shut();
    expect([...store]).toEqual([]);
  });

  it("another's rows (403) shut it at either level; no session (401) only where the device draws the day", async () => {
    const stopped = (why: "not_owner" | "signed_out") =>
      ({ state: { at: "stopped", why, detail: "", outbox: 1 } }) as const;
    for (const [level, why, is] of [
      ["on", "not_owner", true],
      ["oggi", "not_owner", true],
      ["on", "signed_out", false],
      ["oggi", "signed_out", true],
    ] as const) {
      store.clear();
      vi.resetModules();
      const { isShut, w } = await start(level);
      w.say(stopped(why));
      expect(isShut(), `${level} ${why}`).toBe(is);
    }
  });
});

describe("the worker begun by the page itself, before its scripts (W-237)", () => {
  const run = async (level: string | null, search = "") => {
    if (level) store.set("lifeos.locale", level);
    else store.delete("lifeos.locale");
    vi.stubGlobal("location", { search });
    vi.stubGlobal("window", globalThis);
    const m = await import("./start");
    new Function(m.EARLY)();
    return m;
  };
  afterEach(() => {
    delete (globalThis as { lifeosEarly?: unknown }).lifeosEarly;
  });
  it("only at the level «oggi», and not while the switch is turned", async () => {
    await run(null);
    await run("on");
    await run("oggi", "?locale=no");
    expect(FakeWorker.made).toHaveLength(0);
  });
  it("is the page's one worker, and what it said before is heard", async () => {
    const { deviceState, dayReady, startDevice, askDay } = await run("oggi");
    const w = FakeWorker.made[0]!;
    w.say({ state: { at: "synced", mark: 7, outbox: 0 } });
    startDevice();
    expect(FakeWorker.made).toHaveLength(1);
    expect(deviceState()).toEqual([{ state: { at: "synced", mark: 7, outbox: 0 } }]);
    expect(dayReady()).toBe(true);
    void askDay({ day: null, now: "2026-12-16T12:00:00Z", area: "oggi" });
    expect(w.sent).toHaveLength(1);
  });
  it("is one, its script standing twice in the kept page (`sw.js`)", async () => {
    const { EARLY } = await run("oggi");
    new Function(EARLY)();
    expect(FakeWorker.made).toHaveLength(1);
  });
  it("its script not loaded, before the page's own were in: its end too", async () => {
    const { deviceOn, startDevice } = await run("oggi");
    FakeWorker.made[0]!.onerror?.({});
    startDevice();
    expect([deviceOn(), FakeWorker.made.length]).toEqual([false, 1]);
  });
  it("its end, said before: no other starts on this page", async () => {
    const { deviceOn, startDevice } = await run("oggi");
    const w = FakeWorker.made[0]!;
    w.say({ failed: "store held" });
    startDevice();
    startDevice();
    expect([deviceOn(), w.ended, FakeWorker.made.length]).toEqual([false, true, 1]);
  });
});

describe("the day a kept page asks by itself (W-237)", () => {
  const value = { day: { date: "2026-12-18" }, ms: 1 };
  const NOON = "2026-12-18T12:00:00.000Z";
  /** The page's own script run as a browser would, before the app's. */
  const began = async (pathname: string, search = "") => {
    store.set("lifeos.locale", "oggi");
    vi.stubGlobal("window", globalThis);
    vi.stubGlobal("location", { pathname, search });
    vi.stubGlobal("navigator", { onLine: true });
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(NOON) });
    const start = await import("./start");
    // another page load: nothing begun yet
    delete (globalThis as { lifeosEarly?: unknown }).lifeosEarly;
    (0, eval)(start.EARLY);
    return { ...start, w: FakeWorker.made[0]! };
  };
  afterEach(() => {
    vi.useRealTimers();
    delete (globalThis as { lifeosEarly?: unknown }).lifeosEarly;
  });
  const of = (day: string | null, now = NOON) => ({ day, now, area: "oggi" as const });

  it("is the first ask's answer, said before the app's scripts or after; the next ask is its own", async () => {
    for (const early of [true, false]) {
      vi.resetModules();
      FakeWorker.made = [];
      const { askDay, startDevice, w } = await began("/oggi");
      expect(w.sent).toEqual([{ ask: 0, day: of(null) }]);
      if (early) w.say({ dayAnswer: 0, value });
      startDevice();
      const got = askDay(of(null, "2026-12-18T12:00:00.300Z"));
      if (!early) w.say({ dayAnswer: 0, value });
      await expect(got).resolves.toEqual(value);
      expect(w.sent).toHaveLength(1);
      void askDay(of(null));
      expect(w.sent).toHaveLength(2);
    }
  });

  it("another day, a row to open, or a minute later: asked anew", async () => {
    for (const ask of [
      of("2026-12-17"),
      { ...of(null), openType: "sleep" },
      of(null, "2026-12-18T12:01:00.000Z"),
    ]) {
      vi.resetModules();
      FakeWorker.made = [];
      const { askDay, startDevice, w } = await began("/oggi");
      startDevice();
      void askDay(ask);
      expect(w.sent.at(-1)).toEqual({ ask: 1, day: ask });
    }
  });

  it("the day in the address; none of another address, and none drawn once shut", async () => {
    expect((await began("/oggi/2026-12-15")).w.sent).toEqual([
      { ask: 0, day: of("2026-12-15") },
    ]);
    FakeWorker.made = [];
    expect((await began("/oggi", "?apri=sleep")).w.sent).toEqual([]);
    FakeWorker.made = [];
    vi.resetModules();
    const { askDay, startDevice, w } = await began("/oggi");
    w.say({ dayAnswer: 0, value });
    startDevice();
    store.set("lifeos.locale.out", "1");
    await expect(askDay(of(null))).resolves.toEqual({ off: true });
  });
});

describe("a change set aside is said once (Q-683 (a))", () => {
  const synced = (aside?: number): FromWorker => ({
    state: { at: "synced", mark: 1, outbox: 0, ...(aside && { aside }) },
  });
  it("when it happens, each one once; not again on another page", async () => {
    const { startDevice } = await import("./start");
    const { asideToSay } = await import("./unsent");
    startDevice();
    const w = FakeWorker.made[0]!;
    expect(asideToSay()).toBe(0);
    w.say(synced());
    expect(asideToSay()).toBe(0);
    w.say(synced(1));
    expect([asideToSay(), asideToSay()]).toEqual([1, 0]);
    w.say(synced(3));
    expect([asideToSay(), asideToSay()]).toEqual([2, 0]);
    vi.resetModules();
    const next = await import("./start");
    next.startDevice();
    FakeWorker.made[1]!.say(synced(3));
    const again = await import("./unsent");
    expect(again.asideToSay()).toBe(0);
  });
  it("with nobody looking, at the next look", async () => {
    const { startDevice } = await import("./start");
    const { asideToSay } = await import("./unsent");
    startDevice();
    const page = { addEventListener: () => {}, visibilityState: "hidden" };
    vi.stubGlobal("document", page);
    FakeWorker.made[0]!.say(synced(1));
    expect(asideToSay()).toBe(0);
    page.visibilityState = "visible";
    expect([asideToSay(), asideToSay()]).toEqual([1, 0]);
  });
});

describe("the device's end on the page (DT-60)", () => {
  for (const word of [{ off: "taken" }, { failed: "store held" }] as FromWorker[]) {
    it(`«${Object.keys(word)[0]}»: the waiting ask answers off, the worker ends, none starts again`, async () => {
      const { ask, deviceOn, startDevice, heard } = await import("./start");
      startDevice();
      const w = FakeWorker.made[0]!;
      expect(deviceOn()).toBe(true);
      const words: FromWorker[] = [];
      heard((m) => words.push(m));
      const waiting = ask(read);
      w.say(word);
      await expect(waiting).resolves.toEqual({ off: true });
      expect(w.ended).toBe(true);
      expect(deviceOn()).toBe(false);
      expect(words).toEqual([word]);
      await expect(ask(read)).resolves.toEqual({ off: true });
      // a water box mounted later asks it to start: it stays off until the page is loaded again
      startDevice();
      expect(FakeWorker.made).toHaveLength(1);
    });
  }

  it("its script does not load: as «failed», the waiting ask answers off; an error once it spoke ends nothing", async () => {
    const { ask, deviceOn, heard, startDevice } = await import("./start");
    startDevice();
    const w = FakeWorker.made[0]!;
    const words: FromWorker[] = [];
    heard((m) => words.push(m));
    const waiting = ask(read);
    w.onerror?.({});
    await expect(waiting).resolves.toEqual({ off: true });
    expect([deviceOn(), w.ended]).toEqual([false, true]);
    expect(words).toEqual([{ failed: expect.any(String) }]);

    vi.resetModules();
    const spoke = await import("./start");
    spoke.startDevice();
    const it = FakeWorker.made.at(-1)!;
    it.say({ state: { at: "loading" } });
    it.onerror?.({});
    expect(spoke.deviceOn()).toBe(true);
  });

  it("a state word keeps it on", async () => {
    const { ask, deviceOn, startDevice } = await import("./start");
    startDevice();
    const w = FakeWorker.made[0]!;
    const waiting = ask(read);
    w.say({ state: { at: "loading" } });
    expect(deviceOn()).toBe(true);
    w.say({ answer: 1, value: { off: true } });
    await expect(waiting).resolves.toEqual({ off: true });
    expect(w.ended).toBe(false);
  });

  it("an act: asked by its number, answered apart from an ask; off when the worker goes", async () => {
    const { ask, askAct, heard, startDevice } = await import("./start");
    const act = {
      name: "addWater",
      args: ["2026-12-18", 250],
      now: "2026-12-18T12:00:00Z",
    };
    await expect(askAct(act)).resolves.toEqual({ off: true });
    startDevice();
    const w = FakeWorker.made[0]!;
    const words: FromWorker[] = [];
    heard((m) => words.push(m));
    const box = ask(read);
    const one = askAct(act);
    expect(w.sent.at(-1)).toEqual({ ask: 2, act });
    const value = { value: { id: "x", undo: "device:t" }, wrote: true, ms: 3 };
    w.say({ actAnswer: 2, value });
    await expect(one).resolves.toEqual(value);
    // its answer is no word of the device's state
    expect(words).toEqual([]);
    const two = askAct(act);
    w.say({ off: "taken" });
    await expect(two).resolves.toEqual({ off: true });
    await expect(box).resolves.toEqual({ off: true });
  });
});

describe("the switch turned off with changes to send (`leave.ts`, ADR-0070)", () => {
  const MARK = "lifeos.locale.leaving";
  const st = (state: object) => ({ state }) as FromWorker;
  const synced = (outbox: number, aside?: number) =>
    st({ at: "synced", mark: 1, outbox, ...(aside && { aside }) });
  const syncing = (outbox: number) => st({ at: "syncing", outbox });
  /** A signed-in page loaded; its worker, when one was begun. `made`: the store's folder is there. */
  const load = async (search = "", made: boolean | string = true) => {
    vi.resetModules();
    FakeWorker.made = [];
    vi.stubGlobal("location", { search });
    vi.stubGlobal("document", {
      addEventListener: () => {},
      removeEventListener: () => {},
      visibilityState: "visible",
    });
    const getDirectoryHandle = async () => {
      if (made !== true)
        throw Object.assign(new Error(), { name: made || "NotFoundError" });
    };
    vi.stubGlobal("navigator", {
      onLine: true,
      storage: { getDirectory: async () => ({ getDirectoryHandle }) },
    });
    const start = await import("./start");
    const leave = await import("./leave");
    start.startDevice();
    const end = leave.startLeaving();
    await new Promise((r) => setTimeout(r));
    const unsent = await import("./unsent");
    return { ...start, ...leave, ...unsent, end, w: FakeWorker.made[0] };
  };

  it("a worker for the send alone, on each page load till it is done; the level is off to all", async () => {
    const one = await load("?locale=no");
    expect([FakeWorker.made.length, one.w?.opts?.name]).toEqual([1, "leave"]);
    expect([one.localLevel(), one.deviceOn(), one.dayReady()]).toEqual([
      null,
      false,
      false,
    ]);
    await expect(one.ask(read)).resolves.toEqual({ off: true });
    await expect(one.askAct({} as never)).resolves.toEqual({ off: true });
    expect(one.w!.sent).toEqual([]);
    expect((await load()).w?.opts?.name).toBe("leave");
    expect(store.has("lifeos.locale")).toBe(false);
  });

  it("the store's first «synced» ends nothing; the server's answer with none left does", async () => {
    const { w, takeLeft } = await load("?locale=no");
    w!.say(synced(2));
    w!.say(synced(0));
    w!.say(syncing(2));
    w!.say(synced(1));
    expect([store.has(MARK), w!.ended, takeLeft()]).toEqual([true, false, null]);
    w!.say(syncing(1));
    w!.say(synced(0));
    expect([store.has(MARK), w!.ended]).toEqual([false, true]);
    expect(takeLeft()).toEqual({ at: "done", n: 0, sent: true });
    expect(takeLeft()).toBeNull();
    expect((await load()).w).toBeUndefined();
  });

  it("nothing waited: the server's page is not asked again; some were set aside: said", async () => {
    const none = await load("?locale=no");
    for (const m of [synced(0), syncing(0), synced(0)]) none.w!.say(m);
    expect(none.takeLeft()).toEqual({ at: "done", n: 0, sent: false });
    const aside = await load("?locale=no");
    for (const m of [synced(1), syncing(1), synced(0, 2)]) aside.w!.say(m);
    expect(aside.takeLeft()).toEqual({ at: "kept", n: 2, sent: true });
  });

  it("whatever else ends it, the mark stays for the next page load", async () => {
    const waiting = st({ at: "waiting", why: "offline", retryMs: 1, outbox: 2 });
    const stopped = (why: string) => st({ at: "stopped", why, detail: "", outbox: 2 });
    for (const [m, says] of [
      [waiting, { at: "waits", n: 2, sent: false }],
      [stopped("conflict"), { at: "kept", n: 2, sent: false }],
      [stopped("invalid"), { at: "kept", n: 2, sent: false }],
      [stopped("signed_out"), null],
      [stopped("not_owner"), null],
      [{ failed: "store held" }, { at: "waits", n: 2, sent: false }],
      [{ off: "taken" }, null],
    ] as [FromWorker, unknown][]) {
      const { w, takeLeft } = await load("?locale=no");
      for (const word of [synced(2), syncing(2), m]) w!.say(word);
      expect(takeLeft(), JSON.stringify(m)).toEqual(says);
      // tried again on this page: not said twice
      w!.say(m);
      expect(takeLeft()).toBeNull();
      expect(store.has(MARK)).toBe(true);
    }
    const left = await load();
    left.end();
    expect([left.w!.ended, store.has(MARK)]).toEqual([true, true]);
  });

  it("no store was ever made: no worker, done; a store that cannot be looked at is tried", async () => {
    const none = await load("?locale=no", false);
    expect([none.w, store.has(MARK)]).toEqual([undefined, false]);
    expect((await load("?locale=no", "SecurityError")).w).toBeDefined();
    const empty = await load();
    empty.w!.say({ empty: true });
    expect([empty.w!.ended, store.has(MARK)]).toEqual([true, false]);
    expect(empty.takeLeft()).toEqual({ at: "done", n: 0, sent: false });
  });

  it("a worker whose script never comes: another to send; for the day, the server's page", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const later = (ms: number) => vi.advanceTimersByTimeAsync(ms);
      const loaded = async (search: string) => {
        const got = load(search);
        await later(1);
        return got;
      };
      const off = await loaded("?locale=no");
      await later(8000);
      expect([FakeWorker.made.length, FakeWorker.made[0]!.ended]).toEqual([2, true]);
      const next = FakeWorker.made[1]!;
      for (const m of [{ begun: true } as const, synced(2), syncing(2), synced(0)])
        next.say(m);
      expect(off.takeLeft()).toEqual({ at: "done", n: 0, sent: true });
      await later(60_000);
      expect(FakeWorker.made).toHaveLength(2);

      const on = await loaded("?locale=oggi");
      const words: FromWorker[] = [];
      on.heard((m) => words.push(m));
      await later(8000);
      expect([words, on.deviceOn()]).toEqual([[{ failed: "not loaded" }], false]);
      // one that runs has all the time it needs: the first load is megabytes
      const slow = await loaded("");
      slow.w!.say({ begun: true });
      await later(60_000);
      expect(slow.deviceOn()).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("some waited and the store is gone: said lost, never «all sent»", async () => {
    for (const [made, words] of [
      [false, []],
      [true, [{ empty: true }]],
    ] as [boolean, FromWorker[]][]) {
      store.set("lifeos.locale.waits", "2");
      const { w, takeLeft } = await load("?locale=no", made);
      for (const m of words) w!.say(m);
      expect(takeLeft()).toEqual({ at: "lost", n: 2, sent: false });
      expect([store.has(MARK), store.has("lifeos.locale.waits")]).toEqual([false, false]);
    }
  });

  it("the switch on: what is not sent is said when the store does not open, once a page", async () => {
    const on = async (...words: FromWorker[]) => {
      const { w, takeUnsent } = await load("?locale=oggi");
      for (const m of words) w!.say(m);
      return takeUnsent;
    };
    const stop = (why: string) => st({ at: "stopped", why, detail: "", outbox: 2 });
    expect((await on({ failed: "store held" }))()).toBeNull();
    // counted by the page before
    expect((await on(syncing(2)))()).toBeNull();
    const said = await on({ failed: "store held" });
    expect([said(), said()]).toEqual([{ at: "here", n: 2 }, null]);
    expect((await on(synced(2), syncing(2), stop("invalid")))()?.at).toBe("here");
    expect((await on(synced(2), stop("signed_out")))()).toBeNull();
    // a server restored: they are set aside with the load, not lost
    expect((await on(synced(2), st({ at: "loading", outbox: 2 })))()).toBeNull();
    // a store never made, though some waited
    expect((await on(st({ at: "loading" })))()).toEqual({ at: "lost", n: 2 });
    expect((await on(st({ at: "loading" })))()).toBeNull();
  });

  it("turned on again: the mark goes, the device's own worker; its day waits for the server's word", async () => {
    await load("?locale=no");
    const { w, isShut, dayReady } = await load("?locale=oggi");
    expect(FakeWorker.made.map((x) => x.opts?.name)).toEqual([undefined]);
    expect(store.has(MARK)).toBe(false);
    w!.say(synced(1));
    // another may have signed in while it was off
    expect([isShut(), dayReady()]).toEqual([true, false]);
    w!.say(syncing(1));
    w!.say(synced(0));
    expect([isShut(), dayReady()]).toEqual([false, true]);
  });

  it("turned off in another tab: this one's device is off too, its old address turns nothing on", async () => {
    const { deviceOn, localLevel } = await load("?locale=oggi");
    expect(deviceOn()).toBe(true);
    store.delete("lifeos.locale");
    expect([deviceOn(), localLevel()]).toEqual([false, null]);
  });

  it("in the installed app's window: off, nothing begun, nothing of Chrome's changed", async () => {
    const alone = (q: string) => ({ matches: q === "(display-mode: standalone)" });
    vi.stubGlobal("matchMedia", alone);
    store.set("lifeos.locale", "oggi");
    for (const search of ["", "?locale=no", "?locale=si"]) {
      const { localLevel, deviceOn } = await load(search);
      expect([localLevel(), deviceOn(), FakeWorker.made.length]).toEqual([
        null,
        false,
        0,
      ]);
      expect([...store]).toEqual([["lifeos.locale", "oggi"]]);
    }
    store.clear();
    store.set(MARK, "1");
    expect((await load()).w).toBeUndefined();
    expect([...store]).toEqual([[MARK, "1"]]);
  });

  it("in that window the page kept on the device goes to the server's at once, and once", async () => {
    vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const { EARLY } = await import("./start");
    store.set("lifeos.locale", "oggi");
    const gone: string[] = [];
    for (const [pathname, search] of [
      ["/oggi", ""],
      ["/oggi/2026-12-15", "?apri=sleep"],
      ["/oggi", "?via=server"],
      ["/locale", ""],
    ]) {
      vi.stubGlobal("location", {
        pathname,
        search,
        replace: (to: string) => gone.push(to),
      });
      new Function(EARLY)();
    }
    expect(gone).toEqual(["/oggi?via=server", "/oggi/2026-12-15?apri=sleep&via=server"]);
    expect(FakeWorker.made).toHaveLength(0);
  });
});

describe("a write asked and the page closed before its answer (W-279)", () => {
  const act = (name: string) => ({ name, args: ["x"], now: "2026-12-18T12:00:00Z" });
  const noted = () => JSON.parse(store.get("lifeos.writes") ?? "[]") as unknown[];
  const asked = (w: FakeWorker) =>
    w.sent.filter((m) => typeof m === "object") as {
      ask: number;
      act?: { name: string };
    }[];
  /** A page that starts its worker; the one before it is gone. */
  const opened = async () => {
    vi.resetModules();
    const it = await import("./start");
    it.startDevice();
    return { ...it, w: FakeWorker.made.at(-1)! };
  };

  it("is asked again at the next start, with its own clock, and the day drawn again", async () => {
    void (await opened()).askAct(act("addWater"));
    expect(noted()).toHaveLength(1);
    const { heard, w } = await opened();
    const words: unknown[] = [];
    heard((m) => words.push(m));
    expect(asked(w)).toMatchObject([{ act: act("addWater") }]);
    w.say({ actAnswer: asked(w)[0]!.ask, value: { value: {}, wrote: true, ms: 1 } });
    await vi.waitFor(() => expect(words).toContainEqual({ again: true }));
    expect(noted()).toEqual([]);
    expect(asked((await opened()).w)).toEqual([]);
  });
  it("answered, whatever the answer, it is noted no more; a read never is", async () => {
    const { askAct, w } = await opened();
    void askAct(act("addWater"));
    void askAct(act("entryBand"));
    expect(noted()).toHaveLength(1);
    w.say({ actAnswer: asked(w)[0]!.ask, value: { failed: true } });
    expect(noted()).toEqual([]);
    expect(store.has("lifeos.undone")).toBe(false);
  });
  it("the store not opening: noted still; not written at last, or the diary shut: said", async () => {
    void (await opened()).askAct(act("addWater"));
    const failed = await opened();
    failed.w.say({ failed: "held" });
    await Promise.resolve();
    expect(noted()).toHaveLength(1);
    const { w } = await opened();
    w.say({ actAnswer: asked(w)[0]!.ask, value: { value: null, wrote: false, ms: 1 } });
    await vi.waitFor(() => expect(store.has("lifeos.undone")).toBe(true));
    expect(noted()).toEqual([]);
    store.delete("lifeos.undone");
    const last = await opened();
    void last.askAct(act("addWater"));
    last.shut();
    expect([noted(), store.has("lifeos.undone")]).toEqual([[], true]);
  });
});
