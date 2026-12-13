// A design round's photos, measured as they are taken (design.md 6; RULES_LOG 4 Dec).
// A round reaches its states by taps no address reaches (`ui-check --pages` cannot), so the
// same siblings measure runs here, on each state, right before its photo, and each piece of a
// sideways row is compared with the same piece in the `/kit` gallery (`piecesOff`: one piece,
// one look — its height, border, ground, fill, score); the findings print
// with the photo's name and the run ends with exit 1 while any is left.
//
// usage, in a round's script (folder under LIFEOS/review/<day>/<round>/):
//   import { round } from "/home/nzvus/Projects/lifeos/scripts/round-lib.mjs";
//   const { page, open, shoot, done } = round(import.meta.url);
//   const p = await page(360);
//   await open(p, "/oggi/2026-11-30");            // goto + the page's own findings, untapped
//   ...taps...
//   await shoot(p, "A1-proteine-360");            // or shoot(p, name, { clip: locator })
//   await done({ answered: ["W-54"] });  // his open remarks on the touched files, each met
// A finding the page already had at `open`, untapped, prints as «known», apart; only the new
// ones (what the round's taps and changes added) count for the exit.
// Needs the dev server (`npx next dev -p 3200`) and the local preview account.
import { chromium } from "playwright";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { piecesInPage, piecesOff, siblingsInPage } from "./ui-measure.mjs";
import { openRemarks, touched } from "./open-remarks.mjs";

export const BASE = process.env.ROUND_BASE ?? "http://localhost:3200";
// the gallery's pieces kept in a file (`GALLERY_JSON`): read from it when it is there, else read
// from the server and saved — so an older build, checked out, is measured against today's gallery
const GALLERY_JSON = process.env.GALLERY_JSON;
const EMAIL = process.env.UI_CHECK_EMAIL ?? "agent-preview@example.invalid";
const PASSWORD = process.env.UI_CHECK_PASSWORD ?? "preview-password-123";

export function round(scriptUrl, { band = 24 } = {}) {
  const dir = dirname(fileURLToPath(scriptUrl));
  const STATE = join(dir, "state.json");
  let b;
  const found = [];
  let known = new Set();
  // the gallery's pieces, read once per width (one piece, one look: RULES_LOG 4 Dec)
  const gallery = new Map();
  async function galleryAt(p) {
    const w = p.viewportSize().width;
    if (gallery.size === 0 && GALLERY_JSON && existsSync(GALLERY_JSON))
      for (const [k, v] of Object.entries(JSON.parse(readFileSync(GALLERY_JSON, "utf8"))))
        gallery.set(Number(k), v);
    if (!gallery.has(w)) {
      const g = await p.context().newPage();
      await g.goto(BASE + "/kit", { waitUntil: "networkidle", timeout: 120000 });
      gallery.set(w, await g.evaluate(piecesInPage));
      await g.close();
      if (GALLERY_JSON)
        writeFileSync(GALLERY_JSON, JSON.stringify(Object.fromEntries(gallery)));
    }
    return gallery.get(w);
  }
  const measureAll = async (p) => [
    ...(await p.evaluate(siblingsInPage, band)),
    ...piecesOff(await p.evaluate(piecesInPage), await galleryAt(p)),
  ];
  const optsAt = (width) => ({
    viewport: { width, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    colorScheme: "dark",
    locale: "it-IT",
    timezoneId: "Europe/Rome",
    reducedMotion: "reduce",
  });
  /** A context signed in to `base`, its cookies kept in `state` beside the script. */
  async function signedIn(base, state, width) {
    b ??= await chromium.launch();
    const opts = optsAt(width);
    if (!existsSync(state)) {
      const c = await b.newContext(opts);
      const p = await c.newPage();
      await p.goto(base + "/sign-in");
      await p.fill('input[type="email"]', EMAIL);
      await p.fill('input[type="password"]', PASSWORD);
      await Promise.all([
        p.waitForURL((u) => !u.pathname.includes("sign-in"), { timeout: 60000 }),
        p.click('button[type="submit"]'),
      ]);
      await c.storageState({ path: state });
      await c.close();
    }
    return b.newContext({ ...opts, storageState: state });
  }
  async function page(width) {
    const c = await signedIn(BASE, STATE, width);
    const p = await c.newPage();
    p.setDefaultTimeout(20000);
    return p;
  }
  /** Goes to a path and notes the findings it has before any tap. */
  async function open(p, path) {
    await p.goto(BASE + path, { waitUntil: "networkidle", timeout: 120000 });
    // only the siblings' findings can be the page's own: a piece off the gallery is never «known»
    known = new Set(await p.evaluate(siblingsInPage, band));
    return p;
  }
  /** Measures the state on screen, then takes its photo (`clip`: a locator to crop to). */
  async function shoot(p, name, { clip, measure = true } = {}) {
    if (measure)
      for (const s of await measureAll(p)) {
        if (known.has(s)) {
          console.log(`${name}  known: ${s}`);
          continue;
        }
        found.push(`${name}: ${s}`);
        console.log(`${name}  siblings: ${s}`);
      }
    const path = join(dir, name + ".png");
    if (clip) await clip.screenshot({ path });
    else await p.screenshot({ path });
    return path;
  }
  /** `answered`: the IDs of his open remarks on the touched files the report says how it meets. */
  async function done({ answered = [] } = {}) {
    await b?.close();
    console.log(
      found.length
        ? `${found.length} siblings findings: fix each, or name it with a pick (design.md 6)`
        : "siblings: none",
    );
    // his open remarks on the files this round touches (RULES_LOG 5 Dec, W-107: W-54 (4) left open)
    const left = openRemarks(touched()).filter(([id]) => !answered.includes(id));
    for (const [id, hit, head] of left)
      console.log(`open remark ${id} (${hit}): ${head}`);
    if (left.length)
      console.log(
        `${left.length} open remarks: meet each in the round, list it in done({ answered })`,
      );
    if (found.length || left.length) process.exitCode = 1;
  }
  return { page, open, shoot, done, found };
}
