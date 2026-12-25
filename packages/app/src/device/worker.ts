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
 * A day is answered before the database is open when what it reads was kept (`answers.ts`); a
 * write, and every ask after it, waits for the database, in order.
 * Named `LEAVE` (`leave.ts`), the switch is off: it only sends what waits.
 */
import { PGlite } from "@electric-sql/pglite";
import { OpfsAhpFS } from "@electric-sql/pglite/opfs-ahp";
import { drizzle } from "drizzle-orm/pglite";
import type { Db } from "@lifeos/core/db/db";
import { keepFor } from "@lifeos/core/db/kept";
import * as schema from "@lifeos/core/db/schema";
import { ownerFromVerifiedSession } from "@lifeos/core/identity/owner";
import { DEVICE_TABLES, readHeld } from "@lifeos/core/sync/outbox";
import type { ActAsk, Acted } from "./acts";
import { AnswersFile, Keeper, LaterClient, type FileHandle } from "./answers";
import { Asks, type Answered, type Ask } from "./asks";
import { dayAsked, type DayAnswered, type DayAsk } from "./day";
import { Device, overHttp, type DeviceState } from "./device";
import { sized } from "./files";
import { holdStore, LEAVE, STORE } from "./hold";
import { Memory } from "./memory";
import { migrateDevice, migrations } from "./migrate";
import type { Looks } from "./looks";
import { PaintedFile, Painter } from "./painted";

/** The kept answers' file, beside it. */
const ANSWERS = "lifeos.answers";
/** The hours to come drawn ahead (`painted.ts`), read by the service worker (`sw.js`). */
const PAINTED = "lifeos.painted";

/** The engine's folder, set by the build (`scripts/device-worker.mjs`). */
declare const DEVICE_ENGINE: string;
const engineFile = (f: string) =>
  fetch(new URL(f, new URL(DEVICE_ENGINE, location.origin)));

/** What the worker tells the page. */
export type FromWorker =
  /** Its script runs: said first of all (`BEGUN_MS`). */
  | { begun: true }
  | { state: DeviceState }
  | {
      opened: {
        ms: number;
        engine: { file: string; wireBytes: number }[];
        kept: boolean;
      };
    }
  | { failed: string }
  /** A day answered before the database was open is another in it: to be asked again. */
  | { again: true }
  /** Asked only to send (`leave.ts`): no rows were ever loaded here, so none wait. */
  | { empty: true }
  /** A newer page's worker took the store: this one closed it, its page takes the server's way. */
  | { off: "taken" }
  /** The answer to the page's ask number `answer` (`asks.ts`, slice 8). */
  | { answer: number; value: Answered }
  /** The answer to the page's ask for a whole day (`day.ts`). */
  | { dayAnswer: number; value: DayAnswered }
  /** The answer to the page's ask for one of Oggi's writes (`acts.ts`). */
  | { actAnswer: number; value: Acted };

/** What the page tells the worker: shown again, its levels, or an ask with its number (a day's: `day.ts`). */
export type ToWorker =
  | "show"
  | { looks: Looks }
  | { ask: number; req: Ask }
  | { ask: number; day: DayAsk }
  | { ask: number; act: ActAsk };

const tell = (m: FromWorker) => postMessage(m);
tell({ begun: true });

/** Begun only to send what waits, the switch turned off. */
const leaving = (globalThis as { name?: string }).name === LEAVE;

/** The worker's global, with the hook a script reads (`lifeosHeld`, below). */
const hook = globalThis as { lifeosHeld?: () => Promise<string | null> };

// heard from the first moment: a page's word sent while the store opens waits for it, never lost
let hear: ((m: ToWorker) => void) | null = null;
const early: ToWorker[] = [];
addEventListener("message", (e: MessageEvent<ToWorker>) =>
  hear ? hear(e.data) : void early.push(e.data),
);

/** A file's handle, exclusive: a worker's own call (lib «webworker»; the app's types are the DOM's). */
const handleOf = (file: FileSystemFileHandle) =>
  (
    file as unknown as { createSyncAccessHandle(): Promise<FileHandle> }
  ).createSyncAccessHandle();

let answersFile: FileHandle | null = null;
let paintedFile: FileHandle | null = null;
/** Whether the answers' file (taken here, and held; the drawings' too) and then the store's are free. */
async function allFree(): Promise<true | string> {
  try {
    const root = await navigator.storage.getDirectory();
    answersFile ??= await handleOf(await root.getFileHandle(ANSWERS, { create: true }));
    paintedFile ??= await handleOf(await root.getFileHandle(PAINTED, { create: true }));
  } catch (e) {
    return String((e as Error)?.name ?? e);
  }
  return storeFree();
}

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
    (await handleOf(file)).close();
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

/** The engine's files, fetched and compiled apart from the worker's thread. */
const engineIn = () =>
  Promise.all([
    WebAssembly.compileStreaming(engineFile("pglite.wasm")),
    WebAssembly.compileStreaming(engineFile("initdb.wasm")),
    engineFile("pglite.data").then((r) => r.blob()),
  ]);

/** The database opened on the store's files, and what it cost said to the page. */
async function openStore(engineFiles: ReturnType<typeof engineIn>, t0: number) {
  // his database is ≈ 1.161 files: the default pool of 1.000 handles runs out (ADR-0069, 13 Dec)
  // given to PGlite from the engine's folder: its own look-up is beside its code, renamed each build
  const [pgliteWasmModule, initdbWasmModule, fsBundle] = await engineFiles;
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
  return client;
}

/** What kept answers rest on beside the rows (`answers.ts` P4); the number: the file's own form. */
const STAMP = JSON.stringify([
  1,
  DEVICE_ENGINE,
  migrations.map((m) => m.hash),
  DEVICE_TABLES,
]);

async function start() {
  const t0 = performance.now();
  const held = await holdStore({ locks: navigator.locks, free: allFree, lost });
  if (!held.ok) return tell({ failed: held.why });
  const engineFiles = engineIn();
  // waited for by `openStore`, maybe later than it fails
  engineFiles.catch(() => {});
  let opening: ReturnType<typeof openStore> | null = null;
  const opened = () => (opening ??= openStore(engineFiles, t0));
  const client = new LaterClient(opened);
  const memory = new Memory(client);
  const db = drizzle(client as never, { schema }) as unknown as Db;
  keepFor(db, memory.tools());
  const file = new AnswersFile(answersFile!, STAMP);
  const kept = file.read();
  const painted = new PaintedFile(paintedFile!, location.pathname);
  painted.read();
  // no rows to start from: what was drawn from them goes too
  if (!kept) painted.drop();
  // `asks` is made just below; a load or a sync that brings rows drops the week it keeps
  let forget = () => {};
  const device = new Device(db, overHttp(), {
    tell: (state) => tell({ state }),
    took: () => forget(),
  });
  let owner = kept ? ownerFromVerifiedSession(kept.owner) : null;
  const asks = new Asks(
    db,
    () => device.owner() ?? owner,
    () => void device.kick(),
  );
  forget = () => asks.forget();
  /** The page's clock less this worker's, from its last ask for a day; null: none asked. */
  let ahead: number | null = kept ? 0 : null;
  const answerDay = (m: { ask: number; day: DayAsk }) => {
    ahead = Date.parse(m.day.now) - Date.now();
    void asks.answerDay(m.day).then(
      (value) => tell({ dayAnswer: m.ask, value }),
      () => tell({ dayAnswer: m.ask, value: { failed: true } }),
    );
  };
  const keeper = new Keeper({
    file,
    memory,
    // no day was ever asked of this worker: the page is not Oggi drawn here, nothing to keep
    owner: () => (ahead === null ? null : (device.owner()?.id ?? null)),
    read: (at) =>
      dayAsked(db, device.owner(), { day: null, now: at.toISOString(), area: "oggi" }),
    alone: (run) => asks.alone(run),
    now: () => Date.now() + (ahead ?? 0),
    kept: () => void painter.paint(),
  });
  const painter = new Painter({
    file: painted,
    ahead: () => (device.owner() ? ahead : null),
    read: async (now) => {
      let day: unknown = null;
      await asks.alone(async () => {
        const got = await dayAsked(db, device.owner(), {
          day: null,
          now: now.toISOString(),
          area: "oggi",
        });
        if ("day" in got) day = got.day;
      });
      return day;
    },
  });
  memory.before = () => {
    file.drop();
    painter.drop();
    keeper.soon();
  };
  if (kept) {
    memory.unpack(kept.answers);
    // a day is read from what was kept; a write waits for the device's row (its outbox has the
    // device's name), and what is asked after it waits behind it
    hear = (m) => {
      if (m === "show") return; // it sends once open
      if ("looks" in m) return painter.look(m.looks);
      if (early.length || !("day" in m)) early.push(m);
      else answerDay(m);
    };
    early.splice(0).forEach(hear);
    await asks.settled();
  }
  await opened();
  if (!kept) await migrateDevice(db);
  await device.open(!!kept);
  const others = !!kept && device.owner()?.id !== kept.owner;
  owner = null;
  // every table is there now (the migrations', the device's own): from here on asks are remembered
  if (others) {
    file.drop();
    painter.drop();
  }
  if (!kept || others) await memory.look();
  // the phone's tables for `scripts/phone-tables.ts` (change `2026-12-19-read-door` slice 0,
  // Q-600 (a)), reached over CDP: two sends first (a sent batch's answer has the mark from before
  // it, `core/sync/batch.ts` `sync`), then what it holds as JSON; null before the first load
  hook.lifeosHeld = async () => {
    await device.kick();
    await device.kick();
    const owner = device.owner();
    return owner ? JSON.stringify(await readHeld(db, owner, device.id)) : null;
  };
  addEventListener("online", () => void device.kick());
  hear = (m) => {
    if (m === "show") void device.kick();
    else if ("looks" in m) {
      painter.look(m.looks);
      keeper.soon();
    } else if ("day" in m) answerDay(m);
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
    keeper.end();
    painter.end();
    delete hook.lifeosHeld;
    // from now every ask is `off` (the page then takes the server's way); those taken run to the end
    hear = (m) => {
      if (m === "show" || "looks" in m) return;
      const value = { off: true } as const;
      if ("act" in m) tell({ actAnswer: m.ask, value });
      else tell("day" in m ? { dayAnswer: m.ask, value } : { answer: m.ask, value });
    };
    await asks.settled();
    await device.close();
    await (await opened()).close();
    // after the store: a write as it closes still empties it
    file.close();
    painted.close();
    tell({ off: "taken" });
    close();
  };
  // taken while it opened: let go now
  if (taken) return letGo();
  if (leaving) return device.owner() ? device.kick() : tell({ empty: true });
  if (others) tell({ again: true });
  if (kept && !others) {
    // a build older than `answers.ts` may have written since: each answer asked again, once
    memory.doubt();
    void keeper
      .keep()
      .catch(() => {})
      .then(() => {
        if (!memory.wasWrong()) return;
        painter.drop();
        keeper.soon();
        tell({ again: true });
      });
  } else keeper.soon();
  await device.kick();
}

start().catch((e: unknown) =>
  tell({ failed: String((e as Error)?.stack ?? e).slice(0, 600) }),
);
