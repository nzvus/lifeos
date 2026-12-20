// The replay's wait before it saves a page (Q-618 (a), floors.md 5): two runs of one build saved
// /oggi before PartsBand's effect lit a part (no `dim`) and Elenco boxes before their read on open
// (no kcal), so equal pages looked changed. «Network idle» is not enough: on a cold server the
// page can hydrate after it. A page has settled when React has committed at least once (it has
// hydrated), no request is in flight, React has no render scheduled, and two frames and a task
// pass with no commit, no run of effects and no request: an effect's state, and what its fetch
// brings back, are on the page. A render yields to the frames as it goes, so «two quiet frames»
// alone saved /oggi 16 Dec mid-render 2 of 10 times with the CPU slowed 6× (q618/README.txt).

/**
 * Runs in the page before its scripts (`addInitScript`): React DOM, in a production build too,
 * tells the DevTools hook each commit and each run of passive effects; this hook counts them and
 * keeps each root, to see a render it has scheduled (`callbackNode`). Nothing on the page changes.
 */
export function settleHook() {
  const r = (window.__replaySettle = { commits: 0, events: 0, roots: new Set() });
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    supportsFiber: true,
    renderers: new Map(),
    inject: () => 1,
    onCommitFiberRoot: (_, root) => {
      r.roots.add(root);
      r.commits++;
      r.events++;
    },
    onPostCommitFiberRoot: () => {
      r.events++;
    },
    onCommitFiberUnmount: () => {},
    checkDCE: () => {},
  };
}

/**
 * What can still change the page: a fetch (a server action, a read on open, a router move) or a
 * script (a lazy piece). Not fonts, pictures or styles: Playwright can leave a cached font's request
 * open for ever (/oggi's Barlow, 20 Dec), and they change no markup.
 */
const MOVES = new Set(["fetch", "xhr", "script"]);

/** The page's requests counted from Playwright's events: started, finished or failed. */
export function watchNet(page) {
  const open = new Set();
  const net = {
    get inflight() {
      return open.size;
    },
    events: 0,
  };
  page.on("request", (r) => {
    if (!MOVES.has(r.resourceType())) return;
    open.add(r);
    net.events++;
  });
  for (const e of ["requestfinished", "requestfailed"])
    page.on(e, (r) => {
      if (open.delete(r)) net.events++;
    });
  return net;
}

/** One look: has the page hydrated, and did nothing happen in two frames and a task? */
export const quiet = () =>
  new Promise((done) => {
    const r = window.__replaySettle;
    if (!r) return done({ hydrated: false, still: false });
    // a render React has scheduled or is in (it yields to the frames as it goes): not settled
    const busy = () => [...r.roots].some((root) => root.callbackNode != null);
    const n = r.events;
    const was = busy();
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        setTimeout(
          () =>
            done({
              hydrated: r.commits > 0,
              still: r.events === n && !was && !busy(),
            }),
          0,
        ),
      ),
    );
  });

/**
 * Waits until the page has settled; false after `cap` ms (the page is then saved anyway and
 * named, so a run that saved one unsettled says so).
 */
export async function settled(page, net, cap = 20000) {
  const end = Date.now() + cap;
  while (Date.now() < end) {
    const before = net.events;
    // a look fails when the page navigates under it (a redirect): look again
    const s = await page.evaluate(quiet).catch(() => ({ hydrated: false, still: false }));
    if (s.hydrated && s.still && net.inflight === 0 && net.events === before) return true;
  }
  return false;
}
