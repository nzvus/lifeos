// What a page asks the browser to load, weighed on a build (W-237): every script its manifests
// name, each packed with gzip.
//
//   npm run build && node scripts/client-weight.mjs          the pages, and red on one too heavy
//   node scripts/client-weight.mjs <another .next folder>    the same, of a build kept aside
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

/** The most a page may weigh, KB packed: 24 Dec's build and about 2 % over (the first line that
 *  names it; the last is every other page's). Raised only for something the page gained: 25 Dec,
 *  «Ripeti» and the one clock that keeps the finger, 0.3 to 3.6 KB a page (PL-44, VIS-86), and
 *  the day's own bar, 1 to 2 KB (BD-46), and two meals joined, a rough one typed in its box, 1 to
 *  2 KB (W-159, W-56), and the numbers set aside and a ricetta offered, 0.9 KB on Oggi (Q-685).
 *  25 Dec, lowered 5 to 7 KB: the «cos'è» texts come after the page is drawn (`AppWords`, W-56).
 *  26 Dec, 1 KB: what is typed is kept however its place is left, «1.000» read as said (PAT-13).
 *  26 Dec, 2 KB on `/locale` alone: a save with no answer is said (PAT-72), and the bundler put the
 *  forms' time and recurrence fields, 6 KB, in a file Oggi shares: not Oggi's own, a cut to make.
 *  26 Dec, 10 KB less on the days: a session's gym pieces and the lines that roll come after the
 *  drawing (`useLater`), and seven forms of `…/nuovo` and `…/componi` only there (`own-forms.tsx`).
 *  1 Jan, 28 to 38 KB less where a box or a day is drawn: zod is the server's (`checked`, W-286);
 *  about 4.5 KB over the build. And 2 KB less on the live session: its list of exercises to add comes
 *  after the drawing (`GymAdd`, W-284).
 *  2 Jan, 1 KB on the days: the alcohol and EPA+DHA of that day (W-288), the water's row and the keys
 *  of the rows under the hours (W-269 (1)), the grams of a dish weighed cooked on its row (W-159, FD-74).
 *  The numbers are CI's: the same files pack about 0.3 % smaller on the desktop. */
export const MOST = [
  [/\/\[\[\.\.\.day\]\]$/, 347],
  [/\]\/elenco$/, 350.5],
  // Oggi drawn on the device: with its weather, the sign of what waits and its start (25 Dec)
  [/^\/locale$/, 352],
  [/\/\[type\]\/\[id\]$/, 314],
  // the gallery, nobody's page: each pair of a value not known and known (25 Dec, PAT-103), and
  // the days of one thing, which only it draws (26 Dec, W-219), and a macro's ring grown (27 Dec, W-273),
  // and what only the holds' trial presses (27 Dec, W-216)
  [/^\/kit$/, 331],
  // the one sign of a hold, which every held piece carries (27 Dec, W-216); the page goes (24 Dec)
  [/^\/oggi\/andamento$/, 241],
  [/\/sessione\/\[id\]$/, 262],
  [/\/componi$|^\/voce\/|^\/aggiungi\/pasto$/, 278],
  [/./, 240],
];
const most = (page) => MOST.find(([is]) => is.test(page))[1];

const names = (file) =>
  fs.readFileSync(file, "utf8").matchAll(/static\/chunks\/([^"\\]+\.js)/g);

/** A word only zod's own code has: the checker, 30 KB packed, is the server's (1 Jan: the registry
 *  was parsed on every page; W-286). A page that needs a check of its own asks for it late. */
const CHECKER = "invalid_type";

/** Every page of a build: its scripts, their KB as they are and packed, zod among them or not. */
export function weigh(build) {
  const app = path.join(build, "server/app");
  const packed = new Map();
  const size = (name) => {
    if (!packed.has(name)) {
      const bytes = fs.readFileSync(path.join(build, "static/chunks", name));
      packed.set(name, [bytes.length, gzipSync(bytes).length, bytes.includes(CHECKER)]);
    }
    return packed.get(name);
  };
  return fs
    .globSync("**/page_client-reference-manifest.js", { cwd: app })
    .map((at) => {
      const dir = path.dirname(at);
      const all = new Set(
        [at, path.join(dir, "page/build-manifest.json")].flatMap((f) =>
          [...names(path.join(app, f))].map((m) => m[1]),
        ),
      );
      const sum = (i) => [...all].reduce((n, name) => n + size(name)[i], 0) / 1024;
      const page = "/" + dir.replace(/\([^)]*\)\/?/g, "");
      const checker = [...all].some((name) => size(name)[2]);
      return { page, files: all.size, kb: sum(0), packed: sum(1), checker };
    })
    .sort((a, b) => b.packed - a.packed);
}

export const tooHeavy = (pages) => pages.filter((p) => p.packed > most(p.page));
/** What a page with zod in its first scripts is told; null: none has it. */
export const checked = (pages) => {
  const on = pages.filter((p) => p.checker).map((p) => p.page);
  return on.length
    ? `zod is in the first scripts of ${on.join(", ")}: a module they load imports it (core's \`kinds/types.ts\` says how the registry does without)`
    : null;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pages = weigh(process.argv[2] ?? "shells/web/.next");
  if (!pages.length) throw new Error("no page found: build the app first");
  for (const p of pages)
    console.log(
      `${p.page.padEnd(34)} ${p.files} files, ${p.kb.toFixed(1)} KB, ${p.packed.toFixed(1)} packed`,
    );
  const over = tooHeavy(pages);
  for (const p of over)
    console.error(`${p.page}: ${p.packed.toFixed(1)} KB packed, at most ${most(p.page)}`);
  const zod = checked(pages);
  if (zod) console.error(zod);
  if (over.length || zod) process.exit(1);
}
