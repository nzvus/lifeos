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
 * One worker holds the store, the newest page's (`hold.ts`): a newer one takes the lock, this one
 * then answers every ask `off`, lets its asks and its send end, closes the store and says `off`.
 */
import { PGlite } from "@electric-sql/pglite";
import { OpfsAhpFS } from "@electric-sql/pglite/opfs-ahp";
import { drizzle } from "drizzle-orm/pglite";
import type { Db } from "@lifeos/core/db/db";
import { keepFor } from "@lifeos/core/db/kept";
import * as schema from "@lifeos/core/db/schema";
import { readHeld } from "@lifeos/core/sync/outbox";
import type { ActAsk, Acted } from "./acts";
import { Asks, type Answered, type Ask } from "./asks";
import type { DayAnswered, DayAsk } from "./day";
import { Device, overHttp, type DeviceState } from "./device";
import { sized } from "./files";
import { holdStore } from "./hold";
import { Memory } from "./memory";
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
  | { failed: string }
  /** A newer page's worker took the store: this one closed it, its page takes the server's way. */
  | { off: "taken" }
  /** The answer to the page's ask number `answer` (`asks.ts`, slice 8). */
  | { answer: number; value: Answered }
  /** The answer to the page's ask for a whole day (`day.ts`). */
  | { dayAnswer: number; value: DayAnswered }
  /** The answer to the page's ask for one of Oggi's writes (`acts.ts`). */
  | { actAnswer: number; value: Acted };

/** What the page tells the worker: shown again, or an ask with its number (a day's: `day.ts`). */
export type ToWorker =
  | "show"
  | { ask: number; req: Ask }
  | { ask: number; day: DayAsk }
  | { ask: number; act: ActAsk };

const tell = (m: FromWorker) => postMessage(m);

/** The worker's global, with the hook a script reads (`lifeosHeld`, below). */
const hook = globalThis as { lifeosHeld?: () => Promise<string | null> };

// heard from the first moment: a page's word sent while the store opens waits for it, never lost
let hear: ((m: ToWorker) => void) | null = null;
const early: ToWorker[] = [];
addEventListener("message", (e: MessageEvent<ToWorker>) =>
  hear ? hear(e.data) : void early.push(e.data),
);

/**
 * Whether the store's files are free: its state file's handle taken and given back (PGlite opens
 * it first and closes it last). No store yet: free.
 */
async function storeFree(): Promise<true | string> {
  const root = await navigator.storage.getDirectory();
  const file = await root
    .getDirectoryHandle(STORE)
    .then((d) => d.getFileHandle("state.txt"))
    .catch(() => null);
  if (!file) return true;
  try {
    // a worker's own call (lib «webworker»; the app's types are the DOM's)
    const sync = file as unknown as {
      createSyncAccessHandle(): Promise<{ close(): void }>;
    };
    (await sync.createSyncAccessHandle()).close();
    return true;
  } catch (e) {
    return String((e as Error)?.name ?? e);
  }
}

/** Set once the store is open: closes it when a newer worker takes the lock. */
let letGo: (() => Promise<void>) | null = null;
let taken = false;
const lost = () => {
  taken = true;
  void letGo?.();
};

async function start() {
  const t0 = performance.now();
  const held = await holdStore({ locks: navigator.locks, free: storeFree, lost });
  if (!held.ok) return tell({ failed: held.why });
  // his database is ≈ 1.161 files: the default pool of 1.000 handles runs out (ADR-0069, 13 Dec)
  // given to PGlite from the engine's folder: its own look-up is beside its code, renamed each build
  const [pgliteWasmModule, initdbWasmModule, fsBundle] = await Promise.all([
    WebAssembly.compileStreaming(engineFile("pglite.wasm")),
    WebAssembly.compileStreaming(engineFile("initdb.wasm")),
    engineFile("pglite.data").then((r) => r.blob()),
  ]);
  const client = new PGlite({
    fs: new (sized(OpfsAhpFS))(STORE, { initialPoolSize: 2500, maintainedPoolSize: 200 }),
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
  const memory = new Memory(client);
  const db = drizzle(client, { schema }) as unknown as Db;
  keepFor(db, memory.tools());
  await migrateDevice(db);
  // `asks` is made just below; a load or a sync that brings rows drops the week it keeps
  let forget = () => {};
  const device = new Device(db, overHttp(), {
    tell: (state) => tell({ state }),
    took: () => forget(),
  });
  await device.open();
  // every table is there now (the migrations', the device's own): from here on asks are remembered
  await memory.look();
  // the phone's tables for `scripts/phone-tables.ts` (change `2026-12-19-read-door` slice 0,
  // Q-600 (a)), reached over CDP: two sends first (a sent batch's answer has the mark from before
  // it, `core/sync/batch.ts` `sync`), then what it holds as JSON; null before the first load
  hook.lifeosHeld = async () => {
    await device.kick();
    await device.kick();
    const owner = device.owner();
    return owner ? JSON.stringify(await readHeld(db, owner, device.id)) : null;
  };
  const asks = new Asks(
    db,
    () => device.owner(),
    () => void device.kick(),
  );
  forget = () => asks.forget();
  addEventListener("online", () => void device.kick());
  hear = (m) => {
    if (m === "show") void device.kick();
    else if ("day" in m)
      void asks.answerDay(m.day).then(
        (value) => tell({ dayAnswer: m.ask, value }),
        () => tell({ dayAnswer: m.ask, value: { failed: true } }),
      );
    else if ("act" in m)
      void asks.answerAct(m.act).then(
        (value) => tell({ actAnswer: m.ask, value }),
        // thrown: nothing was written
        () => tell({ actAnswer: m.ask, value: { failed: true } }),
      );
    else
      void asks.answer(m.req).then(
        (value) => tell({ answer: m.ask, value }),
        // a write that threw: the page says «not saved», the server's path is not tried
        () => tell({ answer: m.ask, value: { failed: true } }),
      );
  };
  early.splice(0).forEach(hear);
  letGo = async () => {
    letGo = null;
    delete hook.lifeosHeld;
    // from now every ask is `off` (the page then takes the server's way); those taken run to the end
    hear = (m) => {
      if (m === "show") return;
      const value = { off: true } as const;
      if ("act" in m) tell({ actAnswer: m.ask, value });
      else tell("day" in m ? { dayAnswer: m.ask, value } : { answer: m.ask, value });
    };
    await asks.settled();
    await device.close();
    await client.close();
    tell({ off: "taken" });
    close();
  };
  // taken while it opened: let go now
  if (taken) return letGo();
  await device.kick();
}

start().catch((e: unknown) =>
  tell({ failed: String((e as Error)?.stack ?? e).slice(0, 600) }),
);
