// The app under measure: `next start` on a copy of a database, a signed-in caller, the control
// port (serve.mjs). Nothing here knows an item; the items are in items-*.mjs.
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { actionBody, actionResult, heldOf, routeFor } from "./wire.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");
const WEB = path.join(ROOT, "shells/web");

function request(port, method, url, headers, body) {
  return new Promise((ok, no) => {
    const t0 = performance.now();
    const req = http.request(
      {
        host: "127.0.0.1",
        port,
        method,
        path: url,
        headers: { host: `localhost:${port}`, ...headers },
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("error", no);
        res.on("end", () =>
          ok({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks),
            ms: performance.now() - t0,
          }),
        );
      },
    );
    req.on("error", no);
    req.end(body);
  });
}

/** Starts the built app on a copy of `db` in `out`; `now`: the instant its clock starts at;
 *  `bandOn`: the band's switch on, in this server alone (serve.mjs). */
export async function open({
  db,
  out,
  port,
  now,
  email,
  password,
  first = "page",
  bandOn = false,
}) {
  // a server left on the port would answer in this one's place, and nothing would say so
  for (const p of [port, port + 1])
    if (
      await request(p, "GET", "/", {}).then(
        () => true,
        (e) => e.code !== "ECONNREFUSED",
      )
    )
      throw new Error(`port ${p} is taken: stop what listens there, or give --port`);
  const dir = path.resolve(out, "pglite");
  fs.rmSync(dir, { recursive: true, force: true });
  execFileSync("cp", ["-a", path.resolve(db), dir]);
  const env = {
    ...process.env,
    PGLITE_DIR: dir,
    BETTER_AUTH_URL: `http://localhost:${port}`,
    BETTER_AUTH_SECRET:
      process.env.BETTER_AUTH_SECRET ?? "floors-measure-only-0123456789abcdef",
    FLOORS_NOW: now,
    FLOORS_PORT: String(port + 1),
    FLOORS_BAND: bandOn ? "on" : "",
    NODE_ENV: "production",
    ALLOW_SIGNUP: "true",
    VAPID_PRIVATE_KEY: "", // no push leaves this computer (`/api/pausa`)
  };
  delete env.DATABASE_URL;
  // Next keeps an outside answer for an hour on disk: the first run would differ from the next
  fs.rmSync(path.join(WEB, ".next/cache/fetch-cache"), { recursive: true, force: true });
  const log = fs.openSync(path.join(out, "server.log"), "w");
  const server = spawn(
    process.execPath,
    [
      "--import",
      path.join(import.meta.dirname, "serve.mjs"),
      path.join(ROOT, "node_modules/next/dist/bin/next"),
      "start",
      WEB,
      "-p",
      String(port),
    ],
    { cwd: ROOT, env, stdio: ["ignore", log, log], detached: true },
  );
  const kill = () => {
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {}
  };
  const gone = new Promise((r) => server.once("exit", r));
  const stop = () => (kill(), gone);
  process.once("exit", kill);
  gone.then(() => process.off("exit", kill));

  const jar = new Map();
  const cookies = (more = "") =>
    [...[...jar].map(([k, v]) => `${k}=${v}`), ...(more ? [more] : [])].join("; ");
  const keepCookies = (res) => {
    for (const c of res.headers["set-cookie"] ?? []) {
      const [pair, ...attrs] = c.split(";");
      const [k, v] = [
        pair.slice(0, pair.indexOf("=")),
        pair.slice(pair.indexOf("=") + 1),
      ];
      if (!v || attrs.some((a) => /max-age=0$/i.test(a.trim()))) jar.delete(k);
      else jar.set(k, v);
    }
    return res;
  };
  const send = async (method, url, headers = {}, body, held) =>
    request(
      port,
      method,
      url,
      { cookie: cookies(held && `held=${held}`), ...headers },
      body,
    );

  for (let i = 0; ; i++) {
    // the first to open the database: a page (signed out: a redirect) or, `first: "route"`, a route
    const up = await request(
      port,
      "GET",
      first === "route" ? "/api/health" : "/oggi",
      {},
    ).catch(() => null);
    if (up && up.status < 400) break;
    if (i > 240)
      throw new Error("the server did not start: see " + path.join(out, "server.log"));
    await new Promise((r) => setTimeout(r, 250));
  }
  const control = async (ask, body) => {
    const r = await request(port + 1, "POST", "/" + ask, {}, JSON.stringify(body ?? {}));
    const answer = JSON.parse(r.body.toString("utf8"));
    if (r.status !== 200) throw new Error(`${ask}: ${answer}`);
    return answer;
  };
  const json = { "content-type": "application/json", origin: `http://localhost:${port}` };
  const signIn = async () => {
    // Better Auth allows 3 sign-ins in 10 s and keeps the count in the database
    await control("sql", { text: "delete from rate_limit returning 1 as gone" });
    const r = keepCookies(
      await send(
        "POST",
        "/api/auth/sign-in/email",
        json,
        JSON.stringify({ email, password }),
      ),
    );
    if (r.status !== 200) throw new Error("sign-in answered " + r.status);
  };
  await signIn();

  const manifest = JSON.parse(
    fs.readFileSync(
      path.join(WEB, ".next/server/server-reference-manifest.json"),
      "utf8",
    ),
  ).node;
  const routeOf = (w) =>
    "/" +
    w
      .split("/")
      .slice(1, -1)
      .filter((p) => !/^\(.*\)$/.test(p))
      .join("/");
  const actions = new Map(
    Object.entries(manifest).map(([id, a]) => [
      `action:${a.filename.startsWith("shells/") ? "" : "shells/web/"}${a.filename}#${a.exportedName}`,
      { id, routes: Object.keys(a.workers).map(routeOf) },
    ]),
  );
  const all = [
    ...new Set(
      Object.keys(
        JSON.parse(
          fs.readFileSync(path.join(WEB, ".next/server/app-paths-manifest.json"), "utf8"),
        ),
      )
        .filter((k) => k.endsWith("/page"))
        .map((k) => routeOf("app" + k)),
    ),
  ];

  return {
    stop,
    control,
    json,
    send,
    signIn,
    who: { email, password },
    /** A request of nobody: no cookie. */
    anon: (method, url, headers = {}, body) => request(port, method, url, headers, body),
    q: (text, params = []) => control("sql", { text, params }),
    has: (item) => actions.has(item),
    /** The session cookie's 5-minute copy made new: no measured call falls on its end. */
    fresh: async () =>
      keepCookies(await send("GET", "/api/auth/get-session?disableCookieCache=true")),
    /** A page as the browser loads it: whole, not compressed. */
    page: (url) =>
      send("GET", url, { "sec-fetch-dest": "document", accept: "text/html" }),
    /** An action as the app's script calls it from `from`, saying what the phone `held`. */
    act: async (item, from, args, held) => {
      const a = actions.get(item);
      if (!a) throw new Error(item + " is not in the build");
      const route = routeFor(from, all);
      if (!a.routes.includes(route))
        throw new Error(`${from} (${route}) does not carry it: ${a.routes.join(" ")}`);
      const { type, body } = actionBody(args);
      const res = await send(
        "POST",
        from,
        {
          "next-action": a.id,
          "content-type": type,
          accept: "text/x-component",
          origin: `http://localhost:${port}`,
          ...(held === null ? {} : { "sec-fetch-dest": "empty" }),
        },
        body,
        held || undefined,
      );
      const to = String(res.headers["x-action-redirect"] ?? "").split(";")[0];
      return { ...res, to, sent: Buffer.byteLength(body), value: actionResult(res.body) };
    },
    heldOf,
  };
}
