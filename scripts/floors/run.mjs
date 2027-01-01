// Measures the floor's ledger's items (floors.md 4, W-185): pages, routes and server actions of the
// built app, on a copy of a database, one script for all, so a later run measures again.
//
//   npm run build
//   node scripts/floors/run.mjs --db <pglite folder, ANALYZEd> --out <dir> [--now <iso>]
//        [--only <text,text>] [--family <name,name>] [--times 7] [--port <n>] [--first page|route]
//
// The folder is copied, never written. The copy is first opened once and closed: what the past lacks
// is filled then, as on production long ago (each day's `valueRef`, W-286), and the reads of that
// one filling, kept ten minutes and checked at each write, are in no item's time. Each item is called `--times` times after one call that is
// not counted, on the app started new. Before each call of an action every table is put back as it was, what the item needs
// is made (`setup`, not counted) and the page the person is on is loaded; after it the tables are
// compared with what they were: a write that changed nothing is «no effect», never a measure.
// An action's bytes are those of the app's own call, the lists of the page it is pressed on held
// (ADR-0066); `whole`: nothing held; `held`: a redirect's landing page held too.
// `--first route`: a route handler opens the database before any page does (serve order matters:
// the pages then lose what this server keeps, W-185's report).
// Written in --out: results.json (a line an item: statements, ms, bytes, tables written) and
// calls.json (each statement's text, no value). No outside service is asked (stand-in.mjs).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { freePort } from "../free-port.ts";
import { open } from "./app.mjs";
import { FAMILIES } from "./items.mjs";
import { median, split, streamedEnd } from "./wire.mjs";

const argv = process.argv.slice(2);
const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
const [db, out] = [opt("--db"), opt("--out")];
if (!db || !out) {
  console.error(
    "usage: run.mjs --db <pglite folder> --out <dir> [--only …] [--family …]",
  );
  process.exit(2);
}
const TIMES = Number(opt("--times", "7"));
const NOW = opt("--now", "2026-12-20T20:00:00.000Z");
// the app's, and the control's after it (app.mjs)
const PORT = Number(opt("--port") ?? (await freePort(2)));
const only = opt("--only")?.split(",");
const family = opt("--family")?.split(",");
fs.mkdirSync(out, { recursive: true });

let app;
let ctx;
// stopped by hand: `exit` runs, and with it the server's end
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => process.exit(1));
const SETTLED = path.join(out, "settled");
/** The app started new, for one item: a number never hangs on the items before it, so `--only` gives
 *  what a whole run gives. No item: on the folder given, to settle the copy the others start from. */
async function start(item) {
  app = await open({
    db: item ? SETTLED : db,
    out,
    port: PORT,
    now: NOW,
    first: opt("--first", "page"),
    bandOn: item?.bandOn,
    email: process.env.REPLAY_EMAIL ?? "agent-preview@example.invalid",
    password: process.env.REPLAY_PASSWORD ?? "preview-password-123",
  });
  const t0 = performance.now();
  // a day's first opening writes its plan: done once, so it is no item's effect
  for (const url of ["/oggi", "/cibo/elenco"]) await app.page(url);
  await app.control("keep");
  ctx = {
    q: app.q,
    json: app.json,
    send: app.send,
    app,
    today: NOW.slice(0, 10),
    /** The server's instant now (its clock runs from `--now`). */
    now: () => new Date(Date.parse(NOW) + performance.now() - t0).toISOString(),
    /** A row of a query, the same at every run (the query orders); `i` picks a different one a call. */
    one: async (text, i = 0, params = []) => {
      const rows = await app.q(text, params);
      if (!rows.length)
        throw new Error("no row: " + text.replace(/\s+/g, " ").slice(0, 160));
      return rows[i % rows.length];
    },
  };
}

const kb = (n) => Math.round(n / 102.4) / 10;
const results = [];
const calls = {};

async function measured(call) {
  await app.control("zero");
  const res = await call();
  const { sent, outside } = await app.control("sent");
  return { res, sent, outside };
}

/** A redirect's answer when the phone also holds the page it lands on (seen before): its KB. */
async function withLanding(item, landed) {
  await app.control("restore");
  const i = TIMES + 1;
  const made = item.setup ? await item.setup(ctx, i) : undefined;
  const call = await item.call(ctx, i, made);
  const there = await app.page(landed);
  // a page the call itself makes cannot have been seen
  if (there.status !== 200) return undefined;
  const here = await app.page(call.from);
  const held = app.heldOf(here.body.toString("utf8") + there.body.toString("utf8"));
  return kb((await app.act(item.id, call.from, call.args, held)).body.length);
}

async function measure(item) {
  const got = [];
  let whole = null;
  let first = null;
  for (let i = 0; i <= TIMES; i++) {
    await app.control("restore");
    const made = item.setup ? await item.setup(ctx, i) : undefined;
    const call = await item.call(ctx, i, made);
    let run;
    if (item.kind === "action") {
      const page = await app.page(call.from);
      if (page.status !== 200) throw new Error(`${call.from} answered ${page.status}`);
      const held = app.heldOf(page.body.toString("utf8"));
      await app.control("mark");
      run = await measured(() =>
        app.act(item.id, call.from, call.args, i === 0 ? null : held),
      );
      if (i === 0) whole = run.res.body.length;
      run.changed = await app.control("changed");
    } else run = await measured(() => call.get());
    const { res, sent, outside } = run;
    first ??= { ms: Math.round(res.ms), statements: sent.length };
    if (i === 0) {
      if (item.ok && !item.ok({ value: res.value }))
        throw new Error("the first call: not the answer meant");
      continue;
    }
    got.push({
      ms: res.ms,
      bytes: res.body.length,
      gzip: res.body.length ? gzipSync(res.body).length : 0,
      status: res.status,
      sent: res.sent ?? 0,
      statements: split(sent),
      outside: outside.length,
      changed: run.changed ?? {},
      ...(item.kind === "action" ? { to: res.to } : streamedEnd(res)),
      value: res.value,
      failed:
        /^E\{/.test(String(res.value)) ||
        (item.check && !(await item.check(ctx, made))) ||
        (item.kind === "page" && /^404/.test(streamedEnd(res).said) !== !!item.gone),
    });
    calls[item.id + (item.case ? " " + item.case : "")] = sent;
  }
  const landed = got
    .at(-1)
    ?.to.replace(/^https?:\/\/[^/]+/, "")
    .split(/[?#]/)[0];
  const heldKb =
    item.kind === "action" && landed ? await withLanding(item, landed) : undefined;
  const sum = (o) => Object.values(o).reduce((a, r) => a + r.new + r.gone, 0);
  const wrong = got.find((g) => g.failed || !(item.ok ?? (() => true))(g));
  const effect =
    item.kind !== "action" || item.reads || got.every((g) => sum(g.changed) > 0);
  const stray = item.reads && got.some((g) => sum(g.changed) > 0);
  const counts = got.map((g) => g.statements.all);
  const of = (f) => median(got.map(f));
  return {
    id: item.id,
    case: item.case,
    asked: item.asked,
    status: got[0].status,
    ok:
      effect &&
      !stray &&
      !wrong &&
      got.every((g) => (item.status ? g.status === item.status : g.status < 400)),
    why: !effect
      ? "no effect"
      : stray
        ? "a read that wrote"
        : wrong
          ? "not the answer meant"
          : "",
    said:
      effect && !wrong
        ? undefined
        : JSON.stringify((wrong ?? got[0]).value ?? null).slice(0, 200),
    statements: of((g) => g.statements.all),
    range: [Math.min(...counts), Math.max(...counts)],
    write: of((g) => g.statements.write),
    frame: of((g) => g.statements.frame),
    ms: Math.round(of((g) => g.ms) * 10) / 10,
    msRange: [Math.min(...got.map((g) => g.ms)), Math.max(...got.map((g) => g.ms))].map(
      Math.round,
    ),
    bytes: of((g) => g.bytes),
    kb: kb(of((g) => g.bytes)),
    gzipKb: kb(of((g) => g.gzip)),
    heldKb,
    wholeKb: whole === null ? undefined : kb(whole),
    sent: of((g) => g.sent),
    outside: of((g) => g.outside),
    tables: [...new Set(got.flatMap((g) => Object.keys(g.changed)))].sort(),
    rows: of((g) => sum(g.changed)),
    redirect: got[0].to
      ? got[0].to
          .replace(/^https?:\/\/[^/]+/, "")
          .replace(/[0-9a-f-]{36}/g, "[id]")
          .split("?")[0]
      : undefined,
    first,
  };
}

await start();
await app.stop();
fs.rmSync(SETTLED, { recursive: true, force: true });
fs.renameSync(path.join(out, "pglite"), SETTLED);

let bad = 0;
for (const [name, items] of Object.entries(FAMILIES)) {
  const mine = items.filter((x) => !only || only.some((t) => x.id.includes(t)));
  if (family && !family.includes(name)) continue;
  for (const item of mine) {
    let r;
    try {
      await start(item);
      r = { family: name, ...(await measure(item)) };
    } catch (e) {
      r = {
        family: name,
        id: item.id,
        case: item.case,
        ok: false,
        why: String(e?.message ?? e).slice(0, 300),
      };
    }
    results.push(r);
    if (!r.ok) bad++;
    const short = r.id.split("#")[1] ?? r.case ?? r.id;
    console.log(
      r.ok
        ? `${short}: ${r.statements} statements (${r.range.join("–")}; ${r.write} write) · ${r.ms} ms · ${r.kb} KB${r.wholeKb === undefined ? "" : ` (whole ${r.wholeKb}${r.heldKb === undefined ? "" : `, landing held ${r.heldKb}`})`} · ${r.tables.join(" ")} ${r.redirect ?? ""}`
        : `NOT MEASURED ${short}: ${r.why} ${r.said ?? ""}`,
    );
    await app?.stop();
  }
}
fs.rmSync(SETTLED, { recursive: true, force: true });
fs.writeFileSync(
  path.join(out, "results.json"),
  JSON.stringify(
    {
      now: NOW,
      times: TIMES,
      machine: `${os.cpus()[0].model}, node ${process.version}`,
      results,
    },
    null,
    1,
  ) + "\n",
);
fs.writeFileSync(path.join(out, "calls.json"), JSON.stringify(calls, null, 1) + "\n");
console.log(`${results.length - bad} of ${results.length} measured; ${out}/results.json`);
process.exit(bad ? 1 : 0);
