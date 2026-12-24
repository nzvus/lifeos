/**
 * The waits this phone timed (Q-502 (a), ADR-0067, DT-64), held in the page's memory only (DT-60)
 * and sent by beacon to `/api/tempi` as the page hides or every `BATCH`. Three kinds, each by the
 * browser's own clock: a page load (from the page asked to the app ready), a move by the app's
 * script (from the tap to the new page drawn), a tap's action (from the press to its answer read
 * and drawn). Browser only; no React.
 */
export type Timed = {
  at: number;
  kind: "load" | "move" | "tap";
  path: string;
  ms: number;
  bytes: number | null;
  device: "phone" | "computer";
};

const BATCH = 20;
const queue: Timed[] = [];
let moveAt: number | null = null;
/** The move's answer read whole (its bytes): the end of its wait. */
let moveRead: Promise<number> | null = null;

const device = (): Timed["device"] =>
  window.matchMedia("(pointer: coarse)").matches ? "phone" : "computer";
/** A time of `performance.now()` as the wall clock's milliseconds. */
const wall = (t: number) => Math.round(performance.timeOrigin + t);

export function flushTimed() {
  if (queue.length === 0) return;
  const body = JSON.stringify(queue.splice(0));
  navigator.sendBeacon("/api/tempi", new Blob([body], { type: "application/json" }));
}

function put(kind: Timed["kind"], from: number, bytes: number | null) {
  queue.push({
    at: wall(from),
    kind,
    path: window.location.pathname,
    ms: Math.max(0, Math.round(performance.now() - from)),
    bytes,
    device: device(),
  });
  if (queue.length >= BATCH) flushTimed();
}

/** A move by the app's script starts (`AppGo`). */
export function moveStarts() {
  moveAt = performance.now();
  moveRead = null;
}

/**
 * The page the move led to is shown: its time once its answer is read whole and drawn (the
 * address changes before the answer comes, so the address alone is not the end).
 */
export function moveDrawn() {
  if (moveAt === null) return;
  const from = moveAt;
  moveAt = null;
  // its fetch may start a frame after the address changed: wait for it a few frames
  let frames = 0;
  const end = () => {
    if (!moveRead && frames++ < 30) return void window.requestAnimationFrame(end);
    void (moveRead ?? Promise.resolve(0)).then((bytes) =>
      window.requestAnimationFrame(() => put("move", from, bytes || null)),
    );
  };
  end();
}

/** A day drawn on the device (W-237 A2): from the touch to its frame, nothing over the network. */
export const movedHere = (from: number) =>
  window.requestAnimationFrame(() => put("move", from, null));

/** The page load: from the page asked to the app ready, its bytes once the browser counted them. */
export function loadReady() {
  const ms = Math.round(performance.now());
  const path = window.location.pathname; // the page loaded, even if a move follows at once
  window.setTimeout(() => {
    const nav = performance.getEntriesByType("navigation")[0] as
      PerformanceNavigationTiming | undefined;
    queue.push({
      at: wall(0),
      kind: "load",
      path,
      ms,
      bytes: nav?.decodedBodySize || null,
      device: device(),
    });
  }, 1000);
}

async function counted(body: ReadableStream<Uint8Array> | null): Promise<number> {
  if (!body) return 0;
  const r = body.getReader();
  let n = 0;
  try {
    for (;;) {
      const { done, value } = await r.read();
      if (done) break;
      n += value.byteLength;
    }
  } catch {
    // cut: what came until then
  }
  return n;
}

let wrapped = false;
/** The app's own requests timed: an action's (a tap) and a move's answer (its bytes). */
export function wrapFetch() {
  if (wrapped) return;
  wrapped = true;
  const plain = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const h = new Headers(
      init?.headers ?? (input instanceof Request ? input.headers : undefined),
    );
    const tap = h.has("next-action");
    const move = !tap && h.has("rsc");
    if (!tap && !move) return plain(input, init);
    const from = performance.now();
    const res = await plain(input, init);
    const read = counted(res.clone().body);
    // a move may fetch twice (a redirect, then the page): its bytes are all its answers'
    if (move) {
      const before = moveRead ?? Promise.resolve(0);
      moveRead = Promise.all([before, read]).then(([a, b]) => a + b);
    } else
      void read.then((bytes) =>
        window.requestAnimationFrame(() => put("tap", from, bytes)),
      );
    return res;
  };
}
