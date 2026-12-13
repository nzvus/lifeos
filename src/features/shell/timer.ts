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
let moveBytes = 0;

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
  moveBytes = 0;
}

/** The page the move led to is drawn: its time once its answer's bytes are counted. */
export function moveDrawn() {
  if (moveAt === null) return;
  const from = moveAt;
  moveAt = null;
  const drawn = performance.now();
  // the answer may still be counted (Next cuts it once read): its bytes a moment later
  window.setTimeout(() => {
    queue.push({
      at: wall(from),
      kind: "move",
      path: window.location.pathname,
      ms: Math.round(drawn - from),
      bytes: moveBytes || null,
      device: device(),
    });
    if (queue.length >= BATCH) flushTimed();
  }, 1000);
}

/** The page load: from the page asked to the app ready (its first draw's effect). */
export function loadReady() {
  const nav = performance.getEntriesByType("navigation")[0] as
    PerformanceNavigationTiming | undefined;
  put("load", 0, nav?.decodedBodySize || null);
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
    void counted(res.clone().body).then((bytes) => {
      if (move) moveBytes += bytes;
      else window.requestAnimationFrame(() => put("tap", from, bytes));
    });
    return res;
  };
}
