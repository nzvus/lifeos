/**
 * The device's worker (DT-60, ADR-0069: OPFS needs a worker; change `2026-12-18-acqua-local`,
 * slice 7, Q-585 (a)): his database in PGlite on the origin's private files, the repo's
 * migrations, the device opened (its id, its outbox: `device.ts`), then the sync — at once, on
 * each «show» from the page and when the browser is online again.
 * Built apart from the pages by esbuild (`scripts/device-worker.mjs`, Q-595 (a)). The engine's
 * files (`pglite.wasm`, `pglite.data`, `initdb.wasm`) sit in a folder named by their bytes
 * (`DEVICE_ENGINE`), kept by the browser (`immutable`), so a deploy of our code alone leaves them
 * on the phone: an open says what each cost over the wire, 0 when the phone kept it
 * (`proposal.md` «Decided by Claude» 6: slice 1's start is met only so).
 */
import { PGlite } from "@electric-sql/pglite";
import { OpfsAhpFS } from "@electric-sql/pglite/opfs-ahp";
import { drizzle } from "drizzle-orm/pglite";
import type { Db } from "@lifeos/core/db/db";
import * as schema from "@lifeos/core/db/schema";
import { Device, overHttp, type DeviceState } from "./device";
import { migrateDevice } from "./migrate";

/** The store's folder on the origin's private files. */
const STORE = "lifeos";

/** The engine's folder, set by the build (`scripts/device-worker.mjs`). */
declare const DEVICE_ENGINE: string;
const engineFile = (f: string) =>
  fetch(new URL(f, new URL(DEVICE_ENGINE, location.origin)));

/** What the worker tells the page. */
export type FromWorker =
  | { state: DeviceState }
  | {
      opened: {
        ms: number;
        engine: { file: string; wireBytes: number }[];
        kept: boolean;
      };
    }
  | { failed: string };

const tell = (m: FromWorker) => postMessage(m);

async function start() {
  const t0 = performance.now();
  // his database is ≈ 1.161 files: the default pool of 1.000 handles runs out (ADR-0069, 13 Dec)
  // given to PGlite from the engine's folder: its own look-up is beside its code, renamed each build
  const [pgliteWasmModule, initdbWasmModule, fsBundle] = await Promise.all([
    WebAssembly.compileStreaming(engineFile("pglite.wasm")),
    WebAssembly.compileStreaming(engineFile("initdb.wasm")),
    engineFile("pglite.data").then((r) => r.blob()),
  ]);
  const client = new PGlite({
    fs: new OpfsAhpFS(STORE, { initialPoolSize: 2500, maintainedPoolSize: 200 }),
    pgliteWasmModule,
    initdbWasmModule,
    fsBundle,
  });
  await client.waitReady;
  const engine = (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
    .filter((r) => /(pglite|initdb)[^/]*\.(wasm|data)/.test(r.name))
    .map((r) => ({ file: r.name.split("/").pop()!, wireBytes: r.transferSize }));
  tell({
    opened: {
      ms: Math.round(performance.now() - t0),
      engine,
      kept: engine.every((f) => f.wireBytes === 0),
    },
  });
  const db = drizzle(client, { schema }) as unknown as Db;
  await migrateDevice(db);
  const device = new Device(db, overHttp(), { tell: (state) => tell({ state }) });
  await device.open();
  addEventListener("online", () => void device.kick());
  addEventListener("message", (e: MessageEvent) => {
    if (e.data === "show") void device.kick();
  });
  await device.kick();
}

start().catch((e: unknown) =>
  tell({ failed: String((e as Error)?.stack ?? e).slice(0, 600) }),
);
