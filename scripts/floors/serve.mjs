// The measured server's preload (floors.md 4; W-185): `node --import serve.mjs next start`.
//   FLOORS_NOW   the instant the server starts at; the clock then runs (Next, core and PGlite read it)
//   FLOORS_BAND  «on»: the band's switch (`features/band/writes.ts`) read as on, in this server
//                alone; the build and the code stay off
//   FLOORS_PORT  a control port on 127.0.0.1, opened with the database: what run.mjs asks
// It counts every statement that reaches PGlite (a transaction's BEGIN and COMMIT too), keeps a
// copy of every table (`floors_kept`) so a write can be seen and undone, and answers the outside
// services (Open Food Facts, Open-Meteo) itself: no request leaves this computer.
import http from "node:http";
import Module, { createRequire } from "node:module";
import * as esm from "@electric-sql/pglite";
import { standIn } from "./stand-in.mjs";

const start = Date.parse(process.env.FLOORS_NOW ?? "");
if (Number.isFinite(start)) {
  const Real = Date;
  const late = start - Real.now();
  const now = () => Real.now() + late;
  const props = Object.getOwnPropertyDescriptors(Real);
  props.now = { ...props.now, value: now };
  // a plain function owning every static of Date, as scripts/replay/clock.mjs (Next wraps Date)
  const Moved = Object.defineProperties(function Date(...a) {
    if (new.target === undefined) return new Real(now()).toString();
    return Reflect.construct(Real, a.length ? a : [now()], new.target);
  }, props);
  Object.defineProperty(Real.prototype, "constructor", { value: Moved });
  globalThis.Date = Moved;
}

if (process.env.FLOORS_BAND === "on") {
  // the constant as the build writes it; were it written otherwise, `putBand` answers «off» and
  // the item is not measured
  const compile = Module.prototype._compile;
  Module.prototype._compile = function (code, ...rest) {
    return compile.call(
      this,
      code.replace('"BAND_WRITES",0,!1', '"BAND_WRITES",0,!0'),
      ...rest,
    );
  };
}

const outside = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : (input?.url ?? String(input));
  const host = new URL(url, "http://localhost").hostname;
  if (host === "localhost" || host === "127.0.0.1") return realFetch(input, init);
  outside.push(host);
  const answer = standIn(url);
  return new Response(JSON.stringify(answer.body), {
    status: answer.status,
    headers: { "content-type": "application/json" },
  });
};

let sent = [];
let client = null;
let raw = null;
const note = (text) => sent.push(String(text).replace(/\s+/g, " ").trim().slice(0, 400));

function count(PGlite) {
  let proto = PGlite.prototype;
  while (proto && !Object.hasOwn(proto, "query")) proto = Object.getPrototypeOf(proto);
  const { query, exec, transaction } = proto;
  const seen = (it) => {
    if (client) return;
    client = it;
    raw = { query: query.bind(it), exec: exec.bind(it) };
    control();
  };
  proto.query = function (text, ...rest) {
    seen(this);
    note(text);
    return query.call(this, text, ...rest);
  };
  proto.exec = function (text, ...rest) {
    seen(this);
    note(text);
    return exec.call(this, text, ...rest);
  };
  proto.transaction = function (fn) {
    seen(this);
    note("BEGIN");
    return transaction
      .call(this, (tx) =>
        fn(
          new Proxy(tx, {
            get(t, prop) {
              const v = Reflect.get(t, prop, t);
              if (typeof v !== "function") return v;
              return (...a) => {
                if (prop === "query" || prop === "exec") note(a[0]);
                return v.apply(t, a);
              };
            },
          }),
        ),
      )
      .then(
        (r) => (note("COMMIT"), r),
        (e) => {
          note("ROLLBACK");
          throw e;
        },
      );
  };
}
count(esm.PGlite);
const cjs = createRequire(import.meta.url)("@electric-sql/pglite");
if (cjs.PGlite !== esm.PGlite) count(cjs.PGlite);

/** The session's own tables stay: putting them back would sign the caller out. */
const AUTH = ["user", "session", "account", "verification", "rate_limit"];
const q = (s) => `"${s}"`;
const rows = async (text, params) => (await raw.query(text, params)).rows;
const tables = async () =>
  (
    await rows(
      "select tablename as t from pg_tables where schemaname = 'public' order by 1",
    )
  )
    .map((r) => r.t)
    .filter((t) => !AUTH.includes(t));

async function keep() {
  marked = [];
  await raw.exec(
    "drop schema if exists floors_kept cascade; create schema floors_kept; create schema if not exists floors_mark",
  );
  for (const t of await tables())
    await raw.exec(`create table floors_kept.${q(t)} as table public.${q(t)}`);
}

/** Each table as a number: how many rows, and the sum of their hashes. */
async function prints(schema, list) {
  const one = (t) =>
    `select '${t}' as t, count(*) || ':' || coalesce(sum(hashtextextended(x::text, 0)), 0) as p from ${schema}.${q(t)} x`;
  const got = list.length ? await rows(list.map(one).join(" union all ")) : [];
  return new Map(got.map((r) => [r.t, r.p]));
}

/** The tables marked last (`mark`), copied where they were not as kept. */
let marked = [];
const FROM = (t) => (marked.includes(t) ? "floors_mark" : "floors_kept");

/** What differs from the marked state, by table: rows new (or changed), rows gone (or changed). */
async function changed() {
  const all = await tables();
  const [now, kept, mark] = [
    await prints("public", all),
    await prints("floors_kept", all),
    await prints("floors_mark", marked),
  ];
  const out = {};
  for (const t of all) {
    if (now.get(t) === (mark.get(t) ?? kept.get(t))) continue;
    const minus = (x, y) =>
      `(select count(*)::int from (select z::text from ${x}.${q(t)} z except all select z::text from ${y}.${q(t)} z) d)`;
    [out[t]] = await rows(
      `select ${minus("public", FROM(t))} as new, ${minus(FROM(t), "public")} as gone`,
    );
  }
  return out;
}

/** From here on `changed` compares with the tables as they are now (what a setup made stays out). */
async function mark() {
  marked = [];
  await raw.exec("drop schema if exists floors_mark cascade; create schema floors_mark");
  const differ = Object.keys(await changed());
  for (const t of differ)
    await raw.exec(`create table floors_mark.${q(t)} as table public.${q(t)}`);
  marked = differ;
}

/** The tables as they were kept, only the rows that differ written. */
async function restore() {
  marked = [];
  const diff = Object.keys(await changed());
  if (!diff.length) return diff;
  const sql = diff.flatMap((t) => [
    `delete from public.${q(t)} x where x::text not in (select k::text from floors_kept.${q(t)} k)`,
    `insert into public.${q(t)} overriding system value select k.* from floors_kept.${q(t)} k where k::text not in (select x::text from public.${q(t)} x)`,
  ]);
  await raw.exec(
    `begin; set local session_replication_role = replica; ${sql.join("; ")}; commit`,
  );
  // the rows just put back leave dead ones behind: unswept, each call is slower than the last
  for (const t of diff) await raw.exec(`vacuum analyze public.${q(t)}`);
  return diff;
}

const ASKS = {
  "/keep": keep,
  "/mark": mark,
  "/changed": changed,
  "/restore": restore,
  "/sql": ({ text, params }) => rows(text, params),
  "/zero": () => {
    sent = [];
    outside.length = 0;
    return true;
  },
  "/sent": () => ({ sent, outside }),
};

function control() {
  const port = Number(process.env.FLOORS_PORT);
  if (!port) return;
  http
    .createServer(async (req, res) => {
      let body = "";
      for await (const c of req) body += c;
      try {
        const answer = await ASKS[req.url](body ? JSON.parse(body) : {});
        res.end(JSON.stringify(answer ?? null));
      } catch (e) {
        res.statusCode = 500;
        res.end(JSON.stringify(String(e?.message ?? e)));
      }
    })
    .listen(port, "127.0.0.1")
    .unref();
}
