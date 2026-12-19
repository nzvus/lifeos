/**
 * His phone's tables against the server's (change `2026-12-19-read-door` slice 0, Q-600 (a);
 * DT-66): every table the device holds, a count and a hash each, read through his phone's own page
 * — no new route, no production command, no secret. The server's side is `/api/sync/load` fetched
 * in the page (his session; `core/sync/load.ts`), the phone's the worker's hook `lifeosHeld`
 * (`packages/app/src/device/worker.ts`, `core/sync/outbox.ts` `readHeld`); the PC compares
 * (`core/sync/digest.ts`), never a value printed: keys, field names and days.
 *
 *   npm run phone:tables -- --local   localhost:3200 in headless Chromium, the preview account (a dry run)
 *   npm run phone:tables              his S22 over adb: unlocked, «Wireless debugging» (or USB) on
 *
 * Exit 0: equal. 1: not equal (counts and the diff). 3: not comparable — the marks differ or the
 * outbox is not empty after 3 tries (unsent is no difference), or no worker holds his data.
 * 2: no phone, locked, no tab. Writes `~/Projects/LIFEOS/review/<day>/read-door/phone-tables-<HHMM>.json`.
 * Each try reads the server's whole load (≈ 800 KB, `floors.json` `route:/api/sync/load`).
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  chromium,
  type Browser,
  type BrowserContext,
  type Page,
  type Worker,
} from "playwright";
import { diffTables, digestTables, type Tables } from "../packages/core/src/sync/digest";

const LOCAL = process.argv.includes("--local");
const ORIGIN = LOCAL ? "http://localhost:3200" : "https://lifeos-8ezd.vercel.app";
const CHROME = "com.android.chrome";
const CDP = 9335;
const TRIES = 3;

type Held = { device: string; mark: number | null; outbox: number; tables: Tables };
type Load = { mark: number; tables: Tables };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const stop = (code: number, line: string): never => {
  console.log(line);
  process.exit(code);
};

// ---- adb: the one phone, by cable or by «Wireless debugging» (its `adb mdns services` name)
let serial = "";
const adb = (...args: string[]) =>
  execFileSync("adb", [...(serial ? ["-s", serial] : []), ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();

function findPhone(): void {
  const listed = () =>
    adb("devices")
      .split("\n")
      .slice(1)
      .filter((l) => /\tdevice$/.test(l))
      .map((l) => l.split("\t")[0]!);
  let phones = listed();
  if (!phones.length) {
    const mdns = adb("mdns", "services")
      .split("\n")
      .filter((l) => l.includes("_adb-tls-connect"))
      .map((l) => l.trim().split(/\s+/));
    if (mdns.length !== 1)
      stop(
        2,
        `no phone (${mdns.length} on the network): unlock it, «Wireless debugging» on`,
      );
    adb("connect", mdns[0]!.at(-1)!);
    phones = listed();
  }
  if (phones.length !== 1) stop(2, `${phones.length} phones: leave one connected`);
  serial = phones[0]!;
  if (/isKeyguardShowing=true/.test(adb("shell", "dumpsys", "window")))
    stop(2, "the phone is locked: unlock it");
}

async function phonePage(): Promise<{ browser: Browser; page: Page }> {
  findPhone();
  const sockets = () =>
    /chrome_devtools_remote\b/.test(adb("shell", "cat", "/proc/net/unix"));
  if (!sockets()) adb("shell", "monkey", "-p", CHROME, "1");
  for (let i = 0; i < 40 && !sockets(); i++) await sleep(250);
  if (!sockets()) stop(2, "no Chrome debugging socket: open Chrome on the phone");
  adb("forward", `tcp:${CDP}`, "localabstract:chrome_devtools_remote");
  const browser = await chromium.connectOverCDP(`http://localhost:${CDP}`);
  const tabs = () =>
    browser
      .contexts()
      .flatMap((c) => c.pages())
      .find((p) => p.url().startsWith(ORIGIN));
  let page = tabs();
  if (!page) {
    // not open: the app's page opened in his Chrome (its own session's cookie)
    adb(
      "shell",
      "am",
      "start",
      "-a",
      "android.intent.action.VIEW",
      "-n",
      `${CHROME}/com.google.android.apps.chrome.Main`,
      "-d",
      `${ORIGIN}/oggi`,
    );
    for (let i = 0; i < 60 && !page; i++) {
      await sleep(250);
      page = tabs();
    }
  }
  if (!page) return stop(2, `no tab of ${ORIGIN} in Chrome`);
  return { browser, page };
}

async function localPage(): Promise<{ browser: BrowserContext; page: Page }> {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 360, height: 649 } });
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/sign-in`, { timeout: 120_000 });
  // the local preview account (dev database only: `.claude/skills/verify`)
  await page.fill('input[type="email"]', "agent-preview@example.invalid");
  await page.fill('input[type="password"]', "preview-password-123");
  await page.click('button[type="submit"]');
  await page.waitForURL((u) => !u.pathname.startsWith("/sign-in"), { timeout: 120_000 });
  // the switch on in this fresh profile (`device/start.ts` `localOn`); his phone's is his own
  await page.goto(`${ORIGIN}/oggi?locale=si`, { timeout: 120_000 });
  return { browser: ctx, page };
}

/** The page loaded again, its worker caught and waited for until its hook is there. */
async function worker(page: Page): Promise<Worker> {
  const next = page.waitForEvent("worker", { timeout: 60_000 }).catch(() => null);
  await page.reload({ timeout: 120_000 });
  const w = await next;
  if (!w)
    return stop(3, "not comparable: no worker on the page (the switch «locale» is off?)");
  for (let i = 0; i < 240; i++) {
    const has = await w
      .evaluate(
        () => typeof (globalThis as { lifeosHeld?: unknown }).lifeosHeld === "function",
      )
      .catch(() => false);
    if (has) return w;
    await sleep(250);
  }
  return stop(3, "not comparable: the worker never opened the store");
}

const held = async (w: Worker): Promise<Held | null> => {
  const t = await w.evaluate(() =>
    (globalThis as unknown as { lifeosHeld: () => Promise<string | null> }).lifeosHeld(),
  );
  return t ? (JSON.parse(t) as Held) : null;
};

const load = async (page: Page): Promise<Load> => {
  const r = await page.evaluate(async () => {
    const res = await fetch("/api/sync/load");
    if (!res.ok || !res.body) return { status: res.status, text: "" };
    const text = await new Response(
      res.body.pipeThrough(new DecompressionStream("gzip")),
    ).text();
    return { status: res.status, text };
  });
  if (r.status !== 200)
    return stop(3, `not comparable: /api/sync/load answered ${r.status}`);
  return JSON.parse(r.text) as Load;
};

const { browser, page } = LOCAL ? await localPage() : await phonePage();
const w = await worker(page);
let phone: Held | null = null;
let server: Load | null = null;
let tries = 0;
while (tries < TRIES) {
  tries++;
  phone = await held(w);
  if (!phone) break;
  server = await load(page);
  if (phone.mark === server.mark && phone.outbox === 0) break;
  await sleep(2_000);
}
await (LOCAL ? browser.close() : (browser as Browser).close().catch(() => {}));

const now = new Date();
const pad = (n: number) => String(n).padStart(2, "0");
const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const dir = path.join(os.homedir(), "Projects/LIFEOS/review", day, "read-door");
const file = path.join(
  dir,
  `phone-tables-${pad(now.getHours())}${pad(now.getMinutes())}.json`,
);
const save = (out: object) => {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    file,
    JSON.stringify({ at: now.toISOString(), origin: ORIGIN, tries, ...out }, null, 1),
  );
};

if (!phone) {
  save({ comparable: false, why: "the device has not loaded yet" });
  stop(3, `not comparable: the device holds nothing yet (no first load) · ${file}`);
}
const state = {
  device: phone!.device,
  mark: phone!.mark,
  outbox: phone!.outbox,
  serverMark: server!.mark,
};
if (phone!.mark !== server!.mark || phone!.outbox !== 0) {
  save({ comparable: false, state });
  stop(3, `not comparable after ${tries} tries: ${JSON.stringify(state)} · ${file}`);
}
const digests = {
  phone: await digestTables(phone!.tables),
  server: await digestTables(server!.tables),
};
const diff = await diffTables(phone!.tables, server!.tables);
save({ comparable: true, state, equal: !diff.length, digests, diff });
const total = Object.keys(digests.server).length;
const rows = Object.values(digests.server).reduce((n, d) => n + d.count, 0);
if (!diff.length)
  stop(0, `${total} of ${total} equal, ${rows} rows, mark ${server!.mark} · ${file}`);
console.log(`${total - diff.length} of ${total} equal, mark ${server!.mark}; not equal:`);
for (const d of diff)
  console.log(
    `  ${d.table}: phone ${d.phone.count}, server ${d.server.count} · only phone ${d.onlyPhone.length}, only server ${d.onlyServer.length}, changed ${d.changed.length}` +
      (d.changed.length
        ? ` (fields: ${[...new Set(d.changed.flatMap((c) => c.fields))].join(", ")})`
        : ""),
  );
stop(1, `the keys, fields and days: ${file}`);
