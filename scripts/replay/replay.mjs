// The replay (change 2026-12-13-names-folders, task 1; the rethink's «proof of equal», floors.md 5):
// his export, already loaded in a local PGlite folder, served by a production build at a frozen
// clock; every page the app links to is crawled (breadth first, sorted) and its <main> written,
// with his export file as the app builds it. Two runs are equal when their index.json are equal.
// A page is saved once it has settled: hydrated, its effects and their reads done (settle.mjs).
//
//   npx tsx scripts/replay/seeds.ts <his export.json> > <seeds.json>   (once per export)
//   node scripts/replay/replay.mjs --db <pglite folder with his export> --seeds <seeds.json> --out <dir> [--no-build]
//   node scripts/replay/replay.mjs --compare <dir a> <dir b>
//   --only <sample.json>: open only these pages, no links followed (sample.py; the full run stays the step's last check)
//   --compare <a> <b> --common: only the pages both runs hold (a sample against a full run)
//   --weather <file.json>: the forecast frozen (clock.mjs): the first run records it, the next reads it
//
// The folder is copied first: a run never writes the source. Needs the local preview account
// in that folder (handoff: agent-preview@example.invalid). Not covered: what a tap opens.
import { spawn, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { freePort } from "../free-port.ts";
import { settled, settleHook, watchNet } from "./settle.mjs";

const sha = (s) => createHash("sha256").update(s).digest("hex").slice(0, 16);
const argv = process.argv.slice(2);
const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const NOW = "2026-12-13T20:00:00.000Z"; // 13 Dec 21:00 Europe/Rome
const MAX = Number(opt("--max", "5000"));
const START = [
  "/oggi",
  "/cibo",
  "/corpo",
  "/mente",
  "/cibo/elenco",
  "/corpo/elenco",
  "/mente/elenco",
  "/oggi/andamento/come-valutiamo",
  "/oggi/andamento",
  "/oggi/andamento/obiettivi",
  "/oggi/piano",
  "/palestra",
  "/profilo",
  "/profilo/cestino",
  "/aggiungi",
];

if (argv[0] === "--compare") {
  // by the saved files, each page's <script> blocks taken out: React streams them in any order,
  // and they hold no content of his (13 Dec: 1 of 801 pages differed by that order alone)
  const norm = (d, f) =>
    sha(
      fs
        .readFileSync(path.join(d, f), "utf8")
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ""),
    );
  const [a, b] = [argv[1], argv[2]];
  const list = (d) => [
    "export.json",
    ...fs
      .readdirSync(path.join(d, "pages"))
      .filter((f) => f.endsWith(".html"))
      .map((f) => "pages/" + f),
  ];
  const common = argv.includes("--common");
  const all = common
    ? list(a)
        .filter((f) => fs.existsSync(path.join(b, f)))
        .sort()
    : [...new Set([...list(a), ...list(b)])].sort();
  const diff = all.filter((f) => {
    const has = (d) => fs.existsSync(path.join(d, f));
    return !has(a) || !has(b) || norm(a, f) !== norm(b, f);
  });
  for (const f of diff) console.log(`differs: ${f}`);
  console.log(`${all.length - diff.length} of ${all.length} equal`);
  process.exit(diff.length ? 1 : 0);
}

// two workers at once: each its own
const PORT = Number(process.env.REPLAY_PORT ?? (await freePort()));
const BASE = `http://localhost:${PORT}`;
const src = opt("--db");
// the server's secret comes from the checkout's .env.local (a worktree has none until copied)
if (!process.env.BETTER_AUTH_SECRET && !fs.existsSync(".env.local")) {
  console.error(
    "replay: no BETTER_AUTH_SECRET and no .env.local here: copy the repo's into this checkout",
  );
  process.exit(2);
}
const out = opt("--out");
if (!src || !out) {
  console.error("usage: replay.mjs --db <pglite folder> --out <dir> [--no-build]");
  process.exit(2);
}
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, "pages"), { recursive: true });
const db = path.join(out, "pglite");
execFileSync("cp", ["-a", src, db]);

// both names: the variable was V2_PGLITE_DIR until step 2 (task 4), and a replay runs old commits
const dir = path.resolve(db);
const env = {
  ...process.env,
  BETTER_AUTH_URL: BASE,
  PGLITE_DIR: dir,
  V2_PGLITE_DIR: dir,
};
delete env.DATABASE_URL;
// the Next app's folder in the commit replayed: `shells/web` since step 2 (task 4), the root before
const APP = fs.existsSync("shells/web/next.config.ts") ? ["shells/web"] : [];
if (!argv.includes("--no-build"))
  execFileSync("npx", ["next", "build", ...APP], { env, stdio: "inherit" });
const clock = new URL("./clock.mjs", import.meta.url).href;
const WEATHER = opt("--weather");
if (WEATHER) {
  env.REPLAY_WEATHER = path.resolve(WEATHER);
  // Next keeps a fetch an hour in its own cache: a kept live answer would skip the frozen one
  fs.rmSync(path.join(APP[0] ?? ".", ".next/cache/fetch-cache"), {
    recursive: true,
    force: true,
  });
}
const server = spawn("npx", ["next", "start", ...APP, "-p", String(PORT)], {
  env: { ...env, REPLAY_NOW: NOW, NODE_OPTIONS: `--import ${clock}` },
  stdio: ["ignore", "pipe", "pipe"],
  detached: true,
});
let log = "";
server.stdout.on("data", (d) => (log += d));
server.stderr.on("data", (d) => (log += d));
const stop = () => {
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {}
};
process.on("exit", stop);
for (let i = 0; i < 120 && !/Ready|started server/i.test(log); i++)
  await new Promise((r) => setTimeout(r, 500));

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 360, height: 649 },
  timezoneId: "Europe/Rome",
});
// a page is saved once it has settled, its client effects run (Q-618 (a), settle.mjs)
await ctx.addInitScript(settleHook);
const page = await ctx.newPage();
const net = watchNet(page);
await page.clock.setFixedTime(new Date(NOW));
await page.goto(BASE + "/sign-in", { timeout: 120000 });
await page.fill(
  "input[type=email]",
  process.env.REPLAY_EMAIL ?? "agent-preview@example.invalid",
);
await page.fill(
  "input[type=password]",
  process.env.REPLAY_PASSWORD ?? "preview-password-123",
);
await Promise.all([
  page.waitForURL((u) => !u.pathname.startsWith("/sign-in")),
  page.click("button[type=submit]"),
]);

const index = {};
const broken = [];
const unsettled = [];
let waited = 0;
const seeds = opt("--seeds") ? JSON.parse(fs.readFileSync(opt("--seeds"), "utf8")) : [];
const ONLY = opt("--only") ? JSON.parse(fs.readFileSync(opt("--only"), "utf8")) : null;
const queue = ONLY ? [...ONLY] : [...new Set([...START, ...seeds])];
const seen = new Set(queue);
const t0 = Date.now();
while (queue.length && Object.keys(index).length < MAX) {
  const url = queue.shift();
  const res = await page
    .goto(BASE + url, { timeout: 120000, waitUntil: "networkidle" })
    .catch(() => null);
  const status = res ? res.status() : 0;
  const w0 = Date.now();
  if (!(await settled(page, net))) unsettled.push(url);
  waited += Date.now() - w0;
  const finalPath = new URL(page.url()).pathname + new URL(page.url()).search;
  const html = await page
    .$eval("main", (m) => m.outerHTML)
    .catch(() => page.evaluate(() => document.body.outerHTML));
  const text = await page.evaluate(() => document.body.innerText);
  const body = `${status} ${finalPath}\n${html}`;
  const name =
    url.replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 150) + "-" + sha(url).slice(0, 6);
  fs.writeFileSync(path.join(out, "pages", name + ".html"), body);
  fs.writeFileSync(path.join(out, "pages", name + ".txt"), text);
  index[url] = sha(body);
  // a page the server failed (Next's error digest, or no 200) proves nothing: counted, and the run fails
  if (status !== 200 || /\bERROR \d{6,}\b|digest/.test(text))
    broken.push(`${status} ${url}`);
  const links = await page.$$eval("a[href]", (as) =>
    as.map((a) => a.getAttribute("href")),
  );
  for (const h of ONLY ? [] : [...new Set(links)].sort()) {
    if (!h || !h.startsWith("/") || h.startsWith("//")) continue;
    const u = h.split("#")[0];
    if (!u || /^\/(api|sign-|kit|profilo\/esporta|profilo\/da-v1)/.test(u) || seen.has(u))
      continue;
    seen.add(u);
    queue.push(u);
  }
}
const exp = await page.request.get(BASE + "/profilo/esporta");
const expBody = await exp.text();
fs.writeFileSync(path.join(out, "export.json"), expBody);
index["/profilo/esporta"] = sha(`${exp.status()} ${expBody}`);
fs.writeFileSync(path.join(out, "index.json"), JSON.stringify(index, null, 1) + "\n");
fs.writeFileSync(path.join(out, "server.log"), log);
console.log(
  `${Object.keys(index).length} pages (+ the export) in ${Math.round((Date.now() - t0) / 1000)} s; ${queue.length} left in the queue (cap ${MAX})`,
);
fs.writeFileSync(path.join(out, "broken.txt"), broken.join("\n") + "\n");
console.log(`${broken.length} pages the server failed (broken.txt)`);
// a page saved before it settled may differ by timing alone: named, and the run fails (Q-618)
fs.writeFileSync(path.join(out, "unsettled.txt"), unsettled.join("\n") + "\n");
console.log(
  `${unsettled.length} pages saved before they settled (unsettled.txt); ${(waited / 1000).toFixed(1)} s waited for them`,
);
await browser.close();
stop();
process.exit(broken.length || unsettled.length ? 1 : 0);
