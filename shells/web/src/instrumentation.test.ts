import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Worker } from "node:worker_threads";
import { sql } from "drizzle-orm";
import { afterEach, expect, test, vi } from "vitest";
import { createDb } from "@lifeos/core/db/client";
import { register } from "./instrumentation";

/** A database that only counts: who connects, and on which connection each statement comes. */
function counting() {
  const statements: number[] = [];
  const sockets: net.Socket[] = [];
  const message = (type: string, body: Buffer) => {
    const head = Buffer.alloc(5);
    head.write(type);
    head.writeInt32BE(body.length + 4, 1);
    return Buffer.concat([head, body]);
  };
  const ready = message("Z", Buffer.from("I"));
  const server = net.createServer((socket) => {
    const mine = sockets.push(socket);
    socket.on("error", () => {});
    socket.once("data", () => {
      socket.write(Buffer.concat([message("R", Buffer.alloc(4)), ready]));
      socket.on("data", (d) => {
        if (d.toString("latin1", 0, 1) === "X") return;
        statements.push(mine);
        socket.write(Buffer.concat([message("C", Buffer.from("SELECT 0\0")), ready]));
      });
    });
  });
  return new Promise<{
    url: string;
    statements: number[];
    sockets: net.Socket[];
    close: () => void;
  }>((ok) =>
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as net.AddressInfo;
      ok({
        url: `postgres://u:p@127.0.0.1:${port}/d`,
        statements,
        sockets,
        close: () => {
          for (const s of sockets) s.destroy();
          server.close();
        },
      });
    }),
  );
}

afterEach(() => vi.unstubAllEnvs());

const start = async (url: string) => {
  vi.stubEnv("NEXT_RUNTIME", "nodejs");
  vi.stubEnv("DATABASE_URL", url);
  await register();
};

test("the database is asked as the server starts, before any request; the first read finds that connection", async () => {
  const base = await counting();
  await start(base.url);
  await vi.waitFor(() => expect(base.sockets).toHaveLength(1));
  await new Promise((r) => setTimeout(r, 100));
  expect(base.statements).toEqual([]);
  await createDb(base.url).execute(sql`select 1`);
  expect(base.statements).toEqual([1]);
  expect(base.sockets).toHaveLength(1);
  base.close();
});

test("a first read that comes while it still wakes waits for the same connection or its own, and is answered", async () => {
  const base = await counting();
  await start(base.url);
  await createDb(base.url).execute(sql`select 1`);
  expect(base.statements).toHaveLength(1);
  base.close();
});

/** A database on another thread: it hears while this one is busy. `heard`: the first word came. */
const ELSEWHERE = `
const { workerData: w, parentPort } = require("node:worker_threads");
const net = require("node:net"), tls = require("node:tls");
const heard = () => { Atomics.store(w.heard, 0, 1); Atomics.notify(w.heard, 0); };
net.createServer((s) => {
  s.on("error", () => {});
  s.once("data", () => {
    if (!w.key) return heard();
    s.write("S");
    const safe = new tls.TLSSocket(s, { isServer: true, key: w.key, cert: w.cert });
    safe.on("error", () => {});
    safe.once("data", heard);
  });
}).listen(0, "127.0.0.1", function () { parentPort.postMessage(this.address().port); });`;

test.each(["disable", "no-verify"])(
  "the asking has left before the modules load, however busy they keep the process (sslmode=%s)",
  async (sslmode) => {
    const heard = new Int32Array(new SharedArrayBuffer(4));
    const pair: { key?: string; cert?: string } = {};
    if (sslmode !== "disable") {
      const dir = mkdtempSync(join(tmpdir(), "wake-"));
      const [key, cert] = [join(dir, "key"), join(dir, "cert")];
      const ec = ["-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes"];
      execFileSync(
        "openssl",
        ["req", "-x509", ...ec, "-subj", "/CN=d", "-keyout", key, "-out", cert],
        { stdio: "ignore" },
      );
      pair.key = readFileSync(key, "utf8");
      pair.cert = readFileSync(cert, "utf8");
      rmSync(dir, { recursive: true });
    }
    const base = new Worker(ELSEWHERE, { eval: true, workerData: { heard, ...pair } });
    const port = await new Promise<number>((ok) => base.once("message", ok));
    await start(`postgres://u:p@127.0.0.1:${port}/d?sslmode=${sslmode}`);
    // this thread does nothing else from here, as while it loads modules
    Atomics.wait(heard, 0, 0, 1000);
    expect(heard[0]).toBe(1);
    await base.terminate();
  },
);

test("a database that is silent holds the start 200 ms at most", async () => {
  const mute = net.createServer(() => {});
  await new Promise<void>((ok) => mute.listen(0, "127.0.0.1", ok));
  const { port } = mute.address() as net.AddressInfo;
  const from = performance.now();
  await start(`postgres://u:p@127.0.0.1:${port}/d?sslmode=no-verify`);
  const held = performance.now() - from;
  expect(held).toBeGreaterThan(150);
  expect(held).toBeLessThan(1000);
  mute.close();
});

test("a database that does not answer never stops the start: the read says it", async () => {
  const base = await counting();
  base.close();
  await start(base.url);
  await new Promise((r) => setTimeout(r, 100));
  await expect(createDb(base.url).execute(sql`select 1`)).rejects.toThrow();
  await start("not an address");
});

test("a woken connection the database closes before the first read is only opened again", async () => {
  const base = await counting();
  await start(base.url);
  await vi.waitFor(() => expect(base.sockets).toHaveLength(1));
  await new Promise((r) => setTimeout(r, 100));
  base.sockets[0]!.destroy();
  await new Promise((r) => setTimeout(r, 100));
  await createDb(base.url).execute(sql`select 1`);
  expect(base.statements).toEqual([2]);
  base.close();
});

test("a local folder and another runtime have nothing to wake", async () => {
  const base = await counting();
  vi.stubEnv("NEXT_RUNTIME", "edge");
  vi.stubEnv("DATABASE_URL", base.url);
  await register();
  vi.stubEnv("NEXT_RUNTIME", "nodejs");
  vi.stubEnv("DATABASE_URL", "");
  await register();
  await new Promise((r) => setTimeout(r, 100));
  expect(base.sockets).toHaveLength(0);
  base.close();
});
