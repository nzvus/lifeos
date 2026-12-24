// One function instance as Vercel starts it, for `cold.mjs`: a new process, the app's own server
// or the route's own handler, nothing loaded before the request that woke it.
//   COLD_LAUNCHER  `server`  Vercel's launcher of `@vercel/next` (dist/server-launcher.js, read in
//                            29.0.0): Next's own server in minimal mode
//                  `adapter` its other one (dist/adapter/node-handler.js, NEXT_ENABLE_ADAPTER=1):
//                            the route's file asked first, then its `handler`
//   REPLAY_NOW     the clock's instant (scripts/replay/clock.mjs)
//   COLD_OUTSIDE   the ms an outside service takes to answer (stand-in.mjs: nothing leaves here)
//   COLD_PORT      where it listens; COLD_TOLD: the file its marks are written to
// The marks: performance.now() of this process (0 = the process asked for) of each step, and of
// each statement's start and end, taken on the `pg` driver itself.
import fs from "node:fs";
import http from "node:http";
import Module, { createRequire } from "node:module";
import path from "node:path";
import "../replay/clock.mjs";
import { standIn } from "./stand-in.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");
const WEB = path.join(ROOT, "shells/web");
const told = {
  origin: performance.timeOrigin,
  marks: {},
  connects: [],
  statements: [],
  outside: [],
  modules: [],
};
const mark = (name) => (told.marks[name] ??= performance.now());
mark("node up");

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
globalThis.fetch = async (input) => {
  const url = typeof input === "string" ? input : (input?.url ?? String(input));
  const one = { host: new URL(url).hostname, from: performance.now() };
  told.outside.push(one);
  await wait(Number(process.env.COLD_OUTSIDE ?? 0));
  const { status, body } = standIn(url);
  one.to = performance.now();
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
};

// The driver watched from the first time anyone asks for it, whoever does.
const load = Module._load;
let depth = 0;
Module._load = function (id, ...rest) {
  const from = performance.now();
  depth++;
  let got;
  try {
    got = load.call(this, id, ...rest);
  } finally {
    depth--;
  }
  const ms = performance.now() - from;
  if (ms > 5) told.modules.push({ id: String(id).slice(-90), depth, from, ms });
  // Next's build names it `pg-<hash>`, and an `import` asks by the file
  if (/^pg(-[0-9a-f]+)?$|[/]pg[/]lib[/]index\.js$/.test(id) && !got.__watched) watch(got);
  return got;
};
function watch(pg) {
  Object.defineProperty(pg, "__watched", { value: true });
  const { connect, query } = pg.Client.prototype;
  pg.Client.prototype.connect = function (cb) {
    const one = { from: performance.now() };
    told.connects.push(one);
    this.once("connect", () => (one.to = performance.now()));
    return connect.call(this, cb);
  };
  pg.Client.prototype.query = function (config, ...rest) {
    const text = typeof config === "string" ? config : (config?.text ?? "");
    const one = {
      text: text.replace(/\s+/g, " ").slice(0, 900),
      from: performance.now(),
    };
    told.statements.push(one);
    const at = rest.findIndex((x) => typeof x === "function");
    const end = () => (one.to = performance.now());
    if (at >= 0) {
      const cb = rest[at];
      rest[at] = (...a) => (end(), cb(...a));
      return query.call(this, config, ...rest);
    }
    const got = query.call(this, config, ...rest);
    got?.then?.(end, end);
    return got;
  };
}

process.chdir(WEB);
const need = createRequire(path.join(WEB, "package.json"));
const dist = path.join(WEB, ".next");
const json = (f) => JSON.parse(fs.readFileSync(path.join(dist, f), "utf8"));
let handler;
if (process.env.COLD_LAUNCHER === "adapter") {
  need("next/dist/build/adapter/setup-node-env.external"); // `next/setup-node-env` on Vercel
  const { dynamicRoutes, staticRoutes } = json("routes-manifest.json");
  const files = Object.fromEntries(
    Object.entries(json("app-path-routes-manifest.json")).map(([k, v]) => [v, k]),
  );
  const routes = [...staticRoutes, ...dynamicRoutes];
  handler = async (req, res) => {
    const at = new URL(req.url, "http://n").pathname;
    const { page } =
      routes.find((r) => r.page === at) ??
      routes.find((r) => new RegExp(r.regex).test(at));
    const mod = await need(path.join(dist, "server/app", files[page] + ".js"));
    mark("route's file loaded");
    return mod.handler(req, res, {
      waitUntil: () => {},
      requestMeta: {
        minimalMode: true,
        relativeProjectDir: ".",
        initURL: `http://${req.headers.host}${req.url}`,
      },
    });
  };
} else {
  const NextServer = need("next/dist/server/next-server").default;
  const { config } = json("required-server-files.json");
  handler = new NextServer({
    conf: config,
    dir: ".",
    minimalMode: true,
    customServer: false,
  }).getRequestHandler();
}
mark("launcher ready");
// Vercel's Runtime Cache: one folder all the instances share, `COLD_KV` ms an answer; what
// `waitUntil` holds goes on by itself, this process lives on.
const KV = process.env.COLD_KV_DIR;
const cache = {
  async get(key) {
    await wait(Number(process.env.COLD_KV ?? 0));
    const file = path.join(KV, key);
    return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
  },
  async set(key, value) {
    fs.writeFileSync(path.join(KV, key), JSON.stringify(value));
  },
};
globalThis[Symbol.for("@vercel/request-context")] = {
  get: () => ({ waitUntil: () => {}, cache }),
};

http
  .createServer((req, res) => {
    mark("request");
    const tell = () => {
      const file = process.env.COLD_TOLD + ".part";
      fs.writeFileSync(file, JSON.stringify(told));
      fs.renameSync(file, process.env.COLD_TOLD);
    };
    res.on("finish", () => (mark("answered"), tell()));
    const n = req.headers["x-cold-read"];
    if (n) {
      // a warm turn: only its own statements
      told.marks = { request: performance.now() };
      for (const k of ["connects", "statements", "outside", "modules"]) told[k] = [];
    }
    handler(req, res);
  })
  .listen(Number(process.env.COLD_PORT), "127.0.0.1", () => {
    mark("listens");
    process.send?.("up");
  });
