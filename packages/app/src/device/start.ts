/**
 * The switch Q-585 (a) names, and the worker's start (DT-60; change `2026-12-18-acqua-local`,
 * slice 7): off unless this browser was turned on by the link `?locale=si` (kept in its
 * `localStorage`; `?locale=no` turns it off), so the computer and every other browser stay as
 * today. On: the device's worker starts once per page load, hears «show» when the page is shown
 * again, and its last word is `deviceState()`. Slice 8: the page asks it (`ask`, `asks.ts`) and
 * hears each word (`heard`): Oggi's water box is drawn from it (`features/day/water-here.ts`).
 * Its `failed` (the store did not open, or its script did not load) or `off` (a newer tab's worker took the store, `hold.ts`)
 * ends it: every ask then answers `off` at once, those waiting too, and the page takes the server's
 * way until it is loaded again.
 * A second level (W-237 A2), `?locale=oggi`: all of the first, and Oggi drawn whole from the
 * device (`askDay`; the web shell's `locale/`), kept by the service worker so it opens with no
 * network (`shell.ts`). `?locale=si` goes back to the first, `?locale=no` takes both off: what
 * still waits to be sent is then sent by `leave.ts`.
 * In a window of the app installed from Chrome («Aggiungi a schermata Home»), which shares
 * Chrome's storage, it is off and turns nothing: the switch is Chrome's alone.
 */
import type { ActAsk, Acted } from "./acts";
import type { Answered, Ask } from "./asks";
import type { DayAnswered, DayAsk } from "./day";
import type { DeviceState } from "./device";
import { isLook, type Looks } from "./looks";
import type { FromWorker, ToWorker } from "./worker";

const KEY = "lifeos.locale";
/** The weather kept for the days drawn here (`features/day/weather-kept.ts`): it names the city. */
export const WEATHER = "lifeos.locale.meteo";
let worker: Worker | null = null;
/** Ended by its `failed` or `off`: never started again before the page is loaded again. */
let ended = false;
let last: FromWorker[] = [];
/** His rows are in the store: said by «synced», undone while a load puts them there. */
let loaded = false;
/** When the last «synced» was heard, by `performance.now()`. */
let syncedAt = -Infinity;
let asked = 0;
const waiting = new Map<number, (a: Answered) => void>();
const acting = new Map<number, (a: Acted) => void>();
const days = new Map<number, (a: DayAnswered) => void>();
const ears = new Set<(m: FromWorker) => void>();

/** The worker's words since it started (its open, then its states), for a screen and a check. */
export const deviceState = (): readonly FromWorker[] => last;

/** «on»: the water box; «oggi»: that, and Oggi whole, with no network too. */
export type Level = "on" | "oggi";
const LEVELS: Record<string, Level> = { si: "on", oggi: "oggi" };

/** Turned off, and what waited not known to be sent yet: `leave.ts` works on it, and ends it. */
export const LEAVING = "lifeos.locale.leaving";

/** Whether the mark stands. */
export const isLeaving = () => !!localStorage.getItem(LEAVING);

/** Whether this page is a window of the installed app, not a tab of the browser. */
export const installed = () =>
  !!globalThis.matchMedia?.("(display-mode: standalone)").matches;

/** The address whose word was read: a word turns the switch once, not each time it is asked. */
let taken: string | null = null;
function turn(q: string | null) {
  if (q === "no") {
    // the mark first: closed between the two, nothing is forgotten
    localStorage.setItem(LEAVING, "1");
    for (const k of [KEY, WEATHER]) localStorage.removeItem(k);
  } else if (q !== null && Object.hasOwn(LEVELS, q)) {
    // while it was off nobody told it who signed in: shut till the server says whose it is
    if (!localStorage.getItem(KEY)) localStorage.setItem(OUT, "1");
    localStorage.setItem(KEY, LEVELS[q]!);
    localStorage.removeItem(LEAVING);
  }
}

/** The level this browser was turned to; null: off. */
export function localLevel(): Level | null {
  if (installed()) return null;
  if (location.search !== taken) {
    taken = location.search;
    turn(new URLSearchParams(taken).get("locale"));
  }
  const kept = localStorage.getItem(KEY);
  return kept === "on" || kept === "oggi" ? kept : null;
}

/** Whether this browser holds his data (the switch, either level). */
export const localOn = () => localLevel() !== null;

/**
 * The server said nobody is signed in here, or somebody else: the device then draws no day until
 * a sync goes through again. Kept, so a page opened later with no network draws none either.
 */
const OUT = "lifeos.locale.out";
/**
 * The server refused what this device sends, or the two cannot be joined (`device.ts`): the outbox
 * stays whole, but nothing written elsewhere comes in any more. While the network is there the
 * server draws the day, so it is never an old one; with none, the device does.
 */
const REFUSED = "lifeos.locale.refused";
function hearSync(m: FromWorker) {
  if (!("state" in m)) return;
  // at «on» the server draws the page, so with no session there is none: only another's rows count
  const whole = localLevel() === "oggi";
  const { state } = m;
  const before = last.at(-1);
  if (state.at === "stopped") {
    if (state.why === "not_owner" || (whole && state.why === "signed_out"))
      localStorage.setItem(OUT, "1");
    else if (whole) localStorage.setItem(REFUSED, "1");
  }
  // «synced» is also the store's first word, before it asked the server: only after a send
  else if (state.at === "synced" && before && "state" in before)
    if (before.state.at === "syncing") {
      localStorage.removeItem(OUT);
      localStorage.removeItem(REFUSED);
    }
}

/**
 * How many changes the store had still to send when last heard: what a page may say of them when
 * the store does not open, or is gone (ADR-0070).
 */
export const WAITS = "lifeos.locale.waits";
export const waitsKept = () => Number(localStorage.getItem(WAITS));
/**
 * Keeps the count of one more word of the worker; answers how many are lost with the store: some
 * waited, and it loads as one never made (cleared by the phone, or by hand).
 */
export function keepWaits(m: FromWorker): number {
  if (!("state" in m) || m.state.at === "closed") return 0;
  const n = ("outbox" in m.state && m.state.outbox) || 0;
  const was = waitsKept();
  if (n) localStorage.setItem(WAITS, String(n));
  else if (was) localStorage.removeItem(WAITS);
  return m.state.at === "loading" && !n ? was : 0;
}

/** What to say, the switch on, of changes not sent: they wait here, or went with the store. */
export type Unsent = { at: "here" | "lost"; n: number };
let unsent: Unsent | null = null;
/** Whether they were said on this page: it says once that they wait. */
let unsentSaid = false;
function hearUnsent(m: FromWorker, lost: number) {
  if (lost) unsent = { at: "lost", n: lost };
  // the store does not open, or the server takes nothing: its own page shows the day without them
  const none =
    "failed" in m ||
    ("state" in m &&
      m.state.at === "stopped" &&
      (m.state.why === "invalid" || m.state.why === "conflict"));
  const n = waitsKept();
  if (none && n && !unsentSaid) {
    unsentSaid = true;
    unsent = { at: "here", n };
  }
}
/** Given once, and only to a page somebody looks at. */
export function takeUnsent(): Unsent | null {
  if (document.visibilityState !== "visible") return null;
  const now = unsent;
  unsent = null;
  return now;
}

/** How many changes set aside (`device.ts`, Q-683 (a)) were already said on a page. */
const SAID = "lifeos.locale.aside";

/**
 * How many changes were set aside since it was last said, and from now on said: 0 while no one
 * looks at the page, so what happened then is told at the next look.
 */
export function asideToSay(): number {
  const word = last.findLast((m) => "state" in m);
  if (!word || document.visibilityState !== "visible") return 0;
  const [n, said] = [word.state.aside ?? 0, Number(localStorage.getItem(SAID))];
  if (n !== said) localStorage.setItem(SAID, String(n));
  return Math.max(0, n - said);
}

/** Whether his diary is shut on this device (`OUT`): nothing is drawn from it nor written in it. */
export const isShut = () => !!localStorage.getItem(OUT);

/**
 * «Esci», or a sign-in (who comes in may be another): shut at once, with no network too, until the
 * server takes a sync of the one signed in. What was not sent stays in the store.
 */
export function shut(): void {
  if (!localStorage.getItem(KEY)) return;
  localStorage.setItem(OUT, "1");
  localStorage.removeItem(WEATHER);
  if (worker) end();
}

/** Whether the device, its rows loaded or not, leaves the day to the server (level «oggi»). */
export const standsAside = () =>
  isShut() || (!!localStorage.getItem(REFUSED) && navigator.onLine);

/** The worker's address, built apart from the pages (`scripts/device-worker.mjs`, Q-595 (a)). */
export const WORKER = process.env.LIFEOS_DEVICE_WORKER;

/** Whether the device holds his rows and may draw a day of them now (level «oggi»). */
export const dayReady = () => deviceOn() && loaded && !standsAside();

/** Whether this page's worker runs (the switch on, not turned off in another tab since). */
export const deviceOn = () => worker !== null && localOn();

/** The mark of his rows here, the last sync's; null: none said yet on this page load. */
export function syncedMark(): number | null {
  for (const m of [...last].reverse())
    if ("state" in m && m.state.at === "synced") return m.state.mark;
  return null;
}

/**
 * A sync asked now, unless one ended less than `older` ms ago: what the server has and the device
 * lacks (written by another device, or by a page the server draws) comes, said by «synced».
 */
export function syncNow(older = 0): void {
  if (navigator.onLine && performance.now() - syncedAt >= older)
    worker?.postMessage("show" satisfies ToWorker);
}

/** An ask to the worker; `off` when none runs. */
export function ask(req: Ask): Promise<Answered> {
  if (!deviceOn()) return Promise.resolve({ off: true });
  const n = ++asked;
  return new Promise((done) => {
    waiting.set(n, done);
    worker!.postMessage({ ask: n, req } satisfies ToWorker);
  });
}

/** One of Oggi's writes asked of the worker (`acts.ts`); `off` when none runs, or it is shut. */
export function askAct(act: ActAsk): Promise<Acted> {
  if (!deviceOn() || isShut()) return Promise.resolve({ off: true });
  const n = ++asked;
  return new Promise((done) => {
    acting.set(n, done);
    worker!.postMessage({ ask: n, act } satisfies ToWorker);
  });
}

/** The day a kept page asked by itself (`EARLY`), for the first ask of the same one. */
let begunDay: { day: DayAsk; got: Promise<DayAnswered> } | null = null;

/** An ask for a whole day (`day.ts`); `off` when no worker runs, or the device stands aside. */
export function askDay(req: DayAsk): Promise<DayAnswered> {
  const begun = begunDay;
  begunDay = null;
  if (!deviceOn() || standsAside()) return Promise.resolve({ off: true });
  // read a moment ago, at the page's start: a day asked later is another minute's
  if (
    begun?.day.day === req.day &&
    begun.day.area === req.area &&
    !req.openType &&
    Math.abs(Date.parse(req.now) - Date.parse(begun.day.now)) < 30_000
  )
    return begun.got;
  const n = ++asked;
  return new Promise((done) => {
    days.set(n, done);
    worker!.postMessage({ ask: n, day: req } satisfies ToWorker);
  });
}

/** Each word the worker says from now on; answers the way to stop hearing. */
export function heard(ear: (m: FromWorker) => void): () => void {
  ears.add(ear);
  return () => void ears.delete(ear);
}

/** The worker gone: no ask waits for it, none is sent to it. */
function end() {
  worker?.terminate();
  worker = null;
  ended = true;
  waiting.forEach((done) => done({ off: true }));
  waiting.clear();
  acting.forEach((done) => done({ off: true }));
  acting.clear();
  days.forEach((done) => done({ off: true }));
  days.clear();
}

/**
 * The worker a kept page began by itself, what it said until its scripts were in, and the day of
 * the address, asked of it as number 0.
 */
type Early = {
  lifeosEarly?: [Worker, MessageEvent<FromWorker>[], DayAsk | undefined] | undefined;
};

/** The kept page in the installed app's window: the server's page at once, asked once (`via`). */
const AWAY = `if(window.matchMedia&&matchMedia("(display-mode: standalone)").matches){if(!/[?&]via=/.test(location.search)&&/^\\/oggi/.test(location.pathname))location.replace(location.pathname+(location.search?location.search+"&":"?")+"via=server")}else `;

/**
 * What the page kept on the device runs before its scripts are read (level «oggi»): the store
 * opens and the day is read meanwhile, and `startDevice` takes the worker over with the words it
 * said.
 */
export const EARLY = WORKER
  ? `try{${AWAY}if(!window.lifeosEarly&&localStorage.getItem("${KEY}")==="oggi"&&!/[?&]locale=/.test(location.search)){var w=new Worker(${JSON.stringify(WORKER)},{type:"module"}),q=[];w.onmessage=function(e){q.push(e)};w.onerror=function(){q.length||q.push({data:{failed:"not loaded"}})};var m=/^\\/oggi(?:\\/(\\d{4}-\\d\\d-\\d\\d))?$/.exec(location.pathname),d;if(m&&!location.search)w.postMessage({ask:0,day:d={day:m[1]||null,now:new Date().toISOString(),area:"oggi"}});window.lifeosEarly=[w,q,d]}}catch(e){}`
  : "";

/** The page's levels and filters, told to the worker for the hours it draws ahead (`painted.ts`). */
export function sayLooks(): void {
  const looks: Looks = {};
  for (let n = 0; n < localStorage.length; n += 1) {
    const key = localStorage.key(n)!;
    if (isLook(key)) looks[key] = localStorage.getItem(key)!;
  }
  worker?.postMessage({ looks } satisfies ToWorker);
}

export function startDevice(): void {
  if (worker || ended || !WORKER || !localOn()) return;
  const own = globalThis as Early;
  const [begun, said, day] = own.lifeosEarly ?? [null, []];
  own.lifeosEarly = undefined;
  worker = begun ?? new Worker(/* turbopackIgnore: true */ WORKER, { type: "module" });
  last = [];
  if (day) begunDay = { day, got: new Promise((done) => days.set(0, done)) };
  worker.onmessage = (e: MessageEvent<FromWorker>) => {
    const m = e.data;
    if ("answer" in m) {
      waiting.get(m.answer)?.(m.value);
      waiting.delete(m.answer);
      return;
    }
    if ("actAnswer" in m) {
      acting.get(m.actAnswer)?.(m.value);
      acting.delete(m.actAnswer);
      return;
    }
    if ("dayAnswer" in m) {
      days.get(m.dayAnswer)?.(m.value);
      days.delete(m.dayAnswer);
      return;
    }
    hearSync(m);
    hearUnsent(m, keepWaits(m));
    if ("state" in m && m.state.at === "synced") {
      loaded = true;
      syncedAt = performance.now();
    }
    if ("state" in m && m.state.at === "loading") loaded = false;
    last = [...last.slice(-19), m];
    if ("failed" in m || "off" in m) end();
    ears.forEach((ear) => ear(m));
  };
  // its script did not load, so no word ever comes; once it spoke, an error of it ends nothing
  worker.onerror = () => {
    if (!last.length)
      worker?.onmessage?.({ data: { failed: "not loaded" } } as MessageEvent<FromWorker>);
  };
  // a word may end it: the rest are then nobody's
  for (const e of said) worker?.onmessage?.(e);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible")
      worker?.postMessage("show" satisfies ToWorker);
  });
  // a worker cannot ask it (ADR-0069): the page asks once that the browser keep the store
  void navigator.storage?.persist?.();
}

export type { DeviceState };
