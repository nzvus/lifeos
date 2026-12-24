// The cold start of /oggi cut in its parts, on this computer (24 Dec: «ci mette 30 anni ad
// avviarsi»). Every turn: a new process (`cold-child.mjs`, started by the request as Vercel
// does), a database elsewhere (a real Postgres behind a proxy that adds the network) that sleeps
// until its first connection. Made-up data only (`e2e/made-up.ts`).
//
//   npm run build && node scripts/floors/cold.mjs --out <folder> [--turns 3] [--browser]
//     --launcher server|adapter   which of Vercel's two (cold-child.mjs)
//     --rtt 5      ms there and back to the database, on every statement and every handshake
//     --wake 500   ms the sleeping database takes from the first word it hears to its answer
//     --kv 5       ms an answer of the Runtime Cache takes
//     --outside 70 ms the weather's service takes
//     --cores 1    how many processors the function has
//     --browser    also Chrome headless, a phone's window, the processor slowed `--slow 4` times
// What it cannot say: Vercel's own start of the machine before the process, the phone's network.
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import tls from "node:tls";
import { parseArgs } from "node:util";
import { brotliCompressSync } from "node:zlib";
import { median } from "./wire.mjs";

const { values: o } = parseArgs({
  options: {
    out: { type: "string" },
    turns: { type: "string", default: "3" },
    launcher: { type: "string", default: "server" },
    rtt: { type: "string", default: "5" },
    wake: { type: "string", default: "500" },
    kv: { type: "string", default: "5" },
    outside: { type: "string", default: "70" },
    cores: { type: "string", default: "1" },
    slow: { type: "string", default: "4" },
    port: { type: "string", default: "3341" },
    browser: { type: "boolean", default: false },
  },
});
if (!o.out) throw new Error("--out <folder>");
const ROOT = path.resolve(import.meta.dirname, "../..");
const WEB = path.join(ROOT, "shells/web");
const OUT = path.resolve(o.out);
const PORT = Number(o.port);
const [PROXY, PG, CHILD] = [PORT + 1, PORT + 2, PORT + 3];
let now = "2026-12-16T17:30:00.000Z"; // e2e/places.ts
const WHO = { email: "made-up@example.invalid", password: "made-up-password-123" };
const KV = path.join(OUT, "kv");
const TOLD = path.join(OUT, "told.json");
fs.mkdirSync(KV, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const URL_OF = (port) => `postgres://lifeos:lifeos@127.0.0.1:${port}/lifeos`;

// — the database: a Postgres of this measure's own, filled once with the made-up account
const cluster = path.join(OUT, "pg");
const fresh = !fs.existsSync(path.join(cluster, "PG_VERSION"));
if (fresh) {
  fs.writeFileSync(path.join(OUT, "pw"), "lifeos");
  execFileSync("initdb", [
    ...["-D", cluster, "-U", "lifeos", "-A", "scram-sha-256"],
    ...["--pwfile", path.join(OUT, "pw"), "-E", "UTF8", "--locale=C.UTF-8"],
  ]);
}
const pgLog = fs.openSync(path.join(OUT, "pg.log"), "w");
const postgres = spawn(
  "postgres",
  ["-D", cluster, "-p", String(PG), "-h", "127.0.0.1", "-k", OUT],
  { stdio: ["ignore", pgLog, pgLog] },
);
let child = null;
process.once("exit", () => {
  postgres.kill("SIGINT");
  child?.kill("SIGKILL");
});
const { default: pg } = await import("pg");
async function admin(url, f) {
  for (let i = 0; ; i++) {
    const c = new pg.Client(url);
    try {
      await c.connect();
      try {
        return await f(c);
      } finally {
        await c.end();
      }
    } catch (e) {
      if (i > 40 || !/ECONNREFUSED|starting up/.test(String(e.code) + e.message)) throw e;
      await wait(100);
    }
  }
}
if (fresh) {
  const folder = path.join(OUT, "made-up");
  execFileSync("npx", ["tsx", "e2e/made-up.ts", folder], { cwd: ROOT, stdio: "inherit" });
  await admin(URL_OF(PG).replace(/lifeos$/, "postgres"), (c) =>
    c.query("create database lifeos"),
  );
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const { migrate } = await import("drizzle-orm/node-postgres/migrator");
  const { PGlite } = await import("@electric-sql/pglite");
  const from = new PGlite(folder);
  await admin(URL_OF(PG), async (c) => {
    await migrate(drizzle(c), { migrationsFolder: path.join(ROOT, "drizzle") });
    await c.query("set session_replication_role = replica");
    const { rows } = await from.query(
      "select tablename as t from pg_tables where schemaname = 'public'",
    );
    for (const { t } of rows) {
      const all = await from.query(
        `select coalesce(json_agg(x), '[]')::text as j from "${t}" x`,
      );
      await c.query(`truncate "${t}" cascade`);
      await c.query(
        `insert into "${t}" overriding system value select * from json_populate_recordset(null::"${t}", $1)`,
        [all.rows[0].j],
      );
    }
    await c.query("analyze");
  });
  await from.close();
}

// — the network to it, and its sleep. As Neon's door: the address looked up, TCP, the asking for
// TLS, TLS 1.3, and only then the first word that names the database, which is what wakes it. So
// the client needs a free turn of its own loop at each step, and a process busy loading modules
// asks late.
const RTT = Number(o.rtt);
let awake = 0; // when it is up; Infinity: asleep, nobody asked yet
let asked = null;
let sentOut = 0; // the bytes Postgres sent since the last count, before TLS
const [KEY, CERT] = ["key.pem", "cert.pem"].map((f) => path.join(OUT, f));
if (!fs.existsSync(CERT))
  execFileSync(
    "openssl",
    [
      ...["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1"],
      ...[
        "-nodes",
        "-days",
        "30",
        "-subj",
        "/CN=localhost",
        "-keyout",
        KEY,
        "-out",
        CERT,
      ],
    ],
    { stdio: "ignore" },
  );
const pass = (x, y, ms) => {
  x.on("data", (d) => setTimeout(() => y.destroyed || y.write(d), ms()));
  x.on("close", () => setTimeout(() => y.destroy(), RTT / 2));
  x.on("error", () => {});
};
const DOOR = path.join(OUT, "door.sock");
fs.rmSync(DOOR, { force: true });
net
  .createServer((s) => {
    s.on("error", () => {});
    s.once("data", () => {
      s.write("S");
      const safe = new tls.TLSSocket(s, {
        isServer: true,
        key: fs.readFileSync(KEY),
        cert: fs.readFileSync(CERT),
      });
      safe.on("error", () => {});
      safe.once("data", async (first) => {
        safe.pause();
        if (awake === Infinity) {
          asked = performance.now();
          awake = asked + Number(o.wake);
        }
        await wait(Math.max(awake - performance.now(), 0));
        const b = net.connect(PG, "127.0.0.1");
        b.setNoDelay(true);
        b.write(first);
        pass(safe, b, () => 0);
        pass(b, safe, () => 0);
        b.on("data", (d) => (sentOut += d.length));
        safe.resume();
      });
    });
  })
  .listen(DOOR);
net
  .createServer((a) => {
    a.setNoDelay(true);
    const b = net.connect(DOOR);
    let first = true;
    // the first word leaves once TCP's own turn is done
    pass(a, b, () => RTT / 2 + (first ? ((first = false), RTT) : 0));
    pass(b, a, () => RTT / 2);
  })
  .listen(PROXY, "127.0.0.1");

// — the function, started by the request that finds none
let up = null;
function start() {
  const log = fs.openSync(path.join(OUT, "child.log"), "a");
  const env = {
    ...process.env,
    NODE_ENV: "production",
    NEXT_TELEMETRY_DISABLED: "1",
    DATABASE_URL: `postgres://lifeos:lifeos@localhost:${PROXY}/lifeos?sslmode=no-verify`,
    BETTER_AUTH_SECRET: "floors-measure-only-0123456789abcdef",
    BETTER_AUTH_URL: `http://localhost:${PORT}`,
    REPLAY_NOW: now,
    COLD_LAUNCHER: o.launcher,
    COLD_OUTSIDE: o.outside,
    COLD_KV: o.kv,
    COLD_KV_DIR: KV,
    COLD_PORT: String(CHILD),
    COLD_TOLD: TOLD,
  };
  delete env.PGLITE_DIR;
  const cores = `2-${1 + Number(o.cores)}`;
  child = spawn(
    "taskset",
    ["-c", cores, process.execPath, path.join(import.meta.dirname, "cold-child.mjs")],
    { cwd: WEB, env, stdio: ["ignore", log, log, "ipc"] },
  );
  up = new Promise((ok, no) => {
    child.once("message", ok);
    // a function that dies as it starts is said, not waited for
    child.once("exit", () => no(new Error("the function died: child.log")));
  });
}
async function sleep() {
  if (child) {
    const gone = new Promise((r) => child.once("exit", r));
    child.kill("SIGKILL");
    await gone;
  }
  child = up = asked = null;
  awake = Infinity;
}

// — what stands before it: the files from the CDN, the rest to the function
const packed = new Map();
const TYPES = {
  js: "text/javascript",
  css: "text/css",
  svg: "image/svg+xml",
  woff2: "font/woff2",
};
http
  .createServer(async (req, res) => {
    const at = new URL(req.url, "http://n").pathname;
    const file = at.startsWith("/_next/static/")
      ? path.join(WEB, ".next", at.slice(6))
      : path.join(WEB, "public", at);
    if (at !== "/" && fs.existsSync(file) && fs.statSync(file).isFile()) {
      if (!packed.has(file)) packed.set(file, brotliCompressSync(fs.readFileSync(file)));
      res.setHeader(
        "content-type",
        TYPES[path.extname(file).slice(1)] ?? "application/octet-stream",
      );
      res.setHeader("content-encoding", "br");
      res.setHeader("cache-control", "public, max-age=31536000, immutable");
      return res.end(packed.get(file));
    }
    // the timings the page sends as it hides are read in the page itself
    if (at === "/api/tempi") return res.writeHead(204).end();
    if (!child) start();
    await up;
    const to = http.request(
      {
        host: "127.0.0.1",
        port: CHILD,
        method: req.method,
        path: req.url,
        headers: req.headers,
      },
      (r) => {
        res.writeHead(r.statusCode, r.headers);
        r.pipe(res);
      },
    );
    to.on("error", () => res.destroy());
    req.pipe(to);
  })
  .listen(PORT, "127.0.0.1");

function ask(url, headers = {}, method = "GET", body) {
  return new Promise((ok, no) => {
    const t0 = performance.now();
    sentOut = 0;
    const req = http.request(
      {
        ...{ host: "127.0.0.1", port: PORT, path: url, method },
        headers: { host: `localhost:${PORT}`, ...headers },
      },
      (res) => {
        const chunks = [];
        const first = performance.now() - t0;
        res.on("data", (c) => chunks.push({ at: performance.now() - t0, c }));
        res.on("end", () =>
          ok({
            ...{ t0, first, status: res.statusCode, headers: res.headers, chunks },
            end: performance.now() - t0,
            out: sentOut,
            text: Buffer.concat(chunks.map((x) => x.c)).toString("utf8"),
          }),
        );
      },
    );
    req.on("error", no);
    req.end(body);
  });
}
const told = async () => {
  for (let i = 0; i < 100 && !fs.existsSync(TOLD); i++) await wait(20);
  const got = JSON.parse(fs.readFileSync(TOLD, "utf8"));
  fs.rmSync(TOLD);
  return got;
};

/** Of some statements: how many, the longest line of them one after another, the ms with one out. */
function shape(list) {
  const s = list.filter((x) => x.to).sort((a, b) => a.from - b.from);
  let [longest, busy, until] = [0, 0, 0];
  for (const x of s) {
    x.turn = 1 + Math.max(0, ...s.filter((y) => y.to <= x.from).map((y) => y.turn));
    longest = Math.max(longest, x.turn);
    busy += Math.max(0, x.to - Math.max(x.from, until));
    until = Math.max(until, x.to);
  }
  return { n: s.length, longest, busy };
}

const round = (x) => (x === undefined || Number.isNaN(x) ? null : Math.round(x));
/** One turn's parts, in ms from the address asked. `t`: the child's marks; `lag`: its 0. */
function parts(got, t) {
  const m = t.marks;
  const s = t.statements.filter((x) => x.to);
  const lag = m.request === undefined ? 0 : m.request;
  const session = s.filter((x) => /"session"|"user"/.test(x.text));
  const page = s.filter((x) => !session.includes(x));
  const [a, b] = [shape(session), shape(page)];
  const kb = got.chunks.reduce((n, x) => n + x.c.length, 0) / 1024;
  return {
    "node up": round(m["node up"]),
    "launcher ready, listens": round(m["listens"]),
    "request in the process": round(lag),
    "first connection asked": round(t.connects[0]?.from),
    "the database hears of it": round(
      asked === null ? undefined : asked + performance.timeOrigin - t.origin,
    ),
    "first connection open": round(t.connects[0]?.to),
    "connections opened": t.connects.length,
    "first statement sent": round(t.statements[0]?.from),
    "session: statements": a.n,
    "session: ms": round(a.busy),
    "page: first statement": round(page[0]?.from),
    "page: last answer": round(Math.max(...page.map((x) => x.to))),
    "page: statements": b.n,
    "page: one after another": b.longest,
    "KB from the database": Math.round(got.out / 102.4) / 10,
    "page: ms with one out": round(b.busy),
    "page: ms with none out": round(
      Math.max(...page.map((x) => x.to)) - (page[0]?.from ?? 0) - b.busy,
    ),
    "weather: from": round(t.outside[0]?.from),
    "weather: ms": round(t.outside[0] && t.outside[0].to - t.outside[0].from),
    "answered (process)": round(m.answered),
    "first byte": round(got.first),
    "whole HTML in": round(got.end),
    "HTML KB": round(kb),
  };
}
const table = (rows) => {
  const names = Object.keys(rows[0]);
  return names.map((k) => {
    const all = rows.map((r) => r[k]);
    return [k, all.every((x) => x === null) ? null : median(all), all.join(" · ")];
  });
};
const print = (title, rows) => {
  console.log(`\n## ${title}`);
  for (const [k, mid, all] of table(rows))
    console.log(`${k.padEnd(28)} ${String(mid).padStart(6)}   (${all})`);
};

// — signed in once; the session's 5-minute copy left out, as after an hour away
fs.writeFileSync(path.join(OUT, "child.log"), "");
awake = 0;
const json = { "content-type": "application/json", origin: `http://localhost:${PORT}` };
await admin(URL_OF(PG), (c) => c.query("delete from rate_limit"));
const signed = await ask("/api/auth/sign-in/email", json, "POST", JSON.stringify(WHO));
if (signed.status !== 200) throw new Error(`sign-in ${signed.status} ${signed.text}`);
const cookie = signed.headers["set-cookie"]
  .map((c) => c.split(";")[0])
  .find((c) => c.includes("session_token"));
const page = { cookie, "sec-fetch-dest": "document", accept: "text/html" };
// what other visits left: the day's rows written once, the answers in the shared store
for (let i = 0; i < 2; i++) await ask("/oggi", page);

// what a server writes after its answer went out (the answers, their list) is let end
const written = () => wait(2600);
await written();
const cold = [];
const warm = [];
const newDay = [];
let texts = null;
for (let i = 0; i < Number(o.turns); i++) {
  await sleep();
  fs.rmSync(TOLD, { force: true });
  const got = await ask("/oggi", page);
  const t = await told();
  if (got.status !== 200 || !got.text.includes("oggi-giorno"))
    throw new Error(`/oggi ${got.status}: no day in it`);
  cold.push(parts(got, t));
  texts = t;
  const three = [];
  for (let k = 0; k < 4; k++) {
    const g = await ask("/oggi", { ...page, "x-cold-read": "1" });
    three.push(parts(g, await told()));
  }
  warm.push(three.at(-1));
  await written();
}
// the first opening of a morning: each turn a day nobody has opened yet
const today = now;
for (let i = 1; i <= Number(o.turns); i++) {
  now = new Date(Date.parse("2026-12-16T05:30:00Z") + i * 864e5).toISOString();
  await sleep();
  fs.rmSync(TOLD, { force: true });
  const got = await ask("/oggi", page);
  const t = await told();
  if (got.status !== 200 || !got.text.includes("oggi-giorno"))
    throw new Error(`/oggi of a new day ${got.status}: no day in it`);
  newDay.push(parts(got, t));
  await written();
}
now = today;
fs.writeFileSync(
  path.join(OUT, `last-${o.launcher}.json`),
  JSON.stringify(texts, null, 1),
);
console.log(
  `launcher ${o.launcher} · database ${o.rtt} ms away, wakes in ${o.wake} · store ${o.kv} · weather ${o.outside} · ${o.cores} core(s) · load ${fs.readFileSync("/proc/loadavg", "utf8").slice(0, 14)}`,
);
print("cold, ms from the process asked", cold);
print("warm (the fourth load; ms from the process's own start)", warm);

print("cold, a new day, ms from the process asked", newDay);

if (o.browser) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({
    channel: process.env.E2E_CHANNEL || undefined,
  });
  const see = async () => {
    const context = await browser.newContext({
      ...{ viewport: { width: 360, height: 649 }, deviceScaleFactor: 3 },
      ...{ isMobile: true, hasTouch: true, colorScheme: "dark" },
    });
    const [name, value] = [
      cookie.slice(0, cookie.indexOf("=")),
      cookie.slice(cookie.indexOf("=") + 1),
    ];
    await context.addCookies([{ name, value, domain: "localhost", path: "/" }]);
    await context.addInitScript(() => {
      navigator.sendBeacon = (_, body) => (
        body.text().then((t) => (window.__sent = t)),
        true
      );
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) window.__long = (window.__long ?? 0) + e.duration;
      }).observe({ type: "longtask", buffered: true });
    });
    const tab = await context.newPage();
    const cdp = await context.newCDPSession(tab);
    await cdp.send("Performance.enable");
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: Number(o.slow) });
    await tab.goto(`http://localhost:${PORT}/oggi`, { waitUntil: "load" });
    await tab.locator("#oggi-giorno").waitFor();
    await tab.waitForTimeout(3000);
    const got = await tab.evaluate(async () => {
      window.dispatchEvent(new Event("pagehide"));
      await new Promise((r) => setTimeout(r, 200));
      const nav = performance.getEntriesByType("navigation")[0];
      const js = performance
        .getEntriesByType("resource")
        .filter((r) => /\.js/.test(r.name));
      return {
        "first byte": nav.responseStart,
        "skeleton drawn (FCP)": performance.getEntriesByName("first-contentful-paint")[0]
          ?.startTime,
        "whole HTML in": nav.responseEnd,
        "page ready (loadReady)": JSON.parse(window.__sent ?? "[]").find(
          (x) => x.kind === "load",
        )?.ms,
        "scripts KB, brotli": js.reduce((n, r) => n + r.encodedBodySize, 0) / 1024,
        "scripts KB, open": js.reduce((n, r) => n + r.decodedBodySize, 0) / 1024,
        "long tasks, ms": window.__long ?? 0,
      };
    });
    const { metrics } = await cdp.send("Performance.getMetrics");
    got["scripts run, ms"] =
      metrics.find((x) => x.name === "ScriptDuration").value * 1000;
    await context.close();
    return Object.fromEntries(Object.entries(got).map(([k, v]) => [k, round(v)]));
  };
  const [first, again] = [[], []];
  for (let i = 0; i < Number(o.turns); i++) {
    await sleep();
    first.push(await see());
    again.push(await see());
  }
  print(`browser, cold server, processor ${o.slow} times slower`, first);
  print("browser, the same with the server up", again);
  await browser.close();
}
await sleep();
process.exit(0);
