/**
 * The device's side of the sync (DT-66, DT-60; ADR-0070 «Amended», Q-585 (a), Q-586 (a), Q-590 (a);
 * change `2026-12-18-acqua-local`, slice 7). Runs in the worker over the device's database; Node-free.
 *
 * - **Its id:** made once (a random uuid) and kept in the device's own row (`device.state`, a
 *   table of the device only, never on the server: its id, whose rows it holds, its mark; read
 *   and written by `core/sync/outbox.ts`, as is the outbox: ADR-0057); the
 *   database is named by it (`sync/list.ts` `recordAs`), so every verb the door runs here adds
 *   its rows to the outbox — the device's rows of `changes` — in its own transaction.
 * - **The first load:** with no mark, all his rows and the mark from one snapshot
 *   (`/api/sync/load`, `core/sync/load.ts`), put in place of his rows and the outbox
 *   (`replaceTables`); a `reset` (a restore on the server) does the same: the restore wins,
 *   what was not sent is set aside (Q-590 (a); `takeLoad`).
 * - **The send loop** (`sync`): the outbox, oldest first, with the mark, to `/api/sync`; the
 *   answer taken, the batch out of the outbox and the mark kept in one transaction. The server
 *   stores a batch only when nothing else changed since the mark; else it answers `behind`: the
 *   others' rows are taken, this device's writes joined to them (`core/sync/rebase.ts`, Q-647
 *   (a)) and sent again at once. One send at a time; a write during it sends again at once. Run after a write, when the device is online
 *   again and when the page is shown (`kick`).
 * - **Another person signed in on it:** each send says whose rows the device holds, and the server
 *   refuses it (`not_owner`); a load that brings another's rows is not taken. The first one's
 *   rows and outbox stay for him, the other has the server's pages.
 * - **When it cannot:** offline or a server error (500, a body it cannot read) → again later,
 *   5 s doubling to 5 min, or at the next kick; no session (401) → waits for a kick (a sign-in);
 *   a refusal that names no change — `invalid` 400, `not_owner` 403 (another signed in), or an
 *   answer the device cannot take (`Clash`, a table its build does not know) — stops sending until
 *   the next open, the outbox kept whole, the reason in its state (Q-594 (a)). Nothing leaves the
 *   outbox but by the server's answer, a `reset` or the next line.
 * - **A change refused by its id** (`conflict` 409, or by the join: a drink undone elsewhere): it
 *   is set aside alone, with the later ones that stand on it, kept in `device.aside`, and all the
 *   others are sent in the same sync (Q-683 (a), over Q-594 (a) on this point; `core/sync/rebase.ts`
 *   `takeUnder`). The state says how many are aside; the page says it once (`unsent.ts` `asideToSay`).
 */
import type { Db } from "@lifeos/core/db/db";
import { ownerFromVerifiedSession, type Owner } from "@lifeos/core/identity/owner";
import { syncAnswer, takeChanges } from "@lifeos/core/sync/batch";
import { Clash, takeUnder } from "@lifeos/core/sync/rebase";
import { recordAs } from "@lifeos/core/sync/list";
import { loadAnswer } from "@lifeos/core/sync/load";
import {
  asideCount,
  dropSent,
  keepDeviceRow,
  openDeviceRow,
  outboxBatch,
  outboxCount,
  readDeviceRow,
  takeLoad,
  type DeviceRow,
} from "@lifeos/core/sync/outbox";

/** What the server answered: its status and its body read (null when it has none). */
export type Answer = { status: number; body: unknown };
export type SyncBody = {
  device: string;
  mark: number;
  changes: { changeId: string; rows: unknown }[];
  /** This device joins its writes to the others' itself (`core/sync/rebase.ts`). */
  joins: true;
  /** Whose rows these are. */
  owner: string;
};
/** How the device reaches the server: `overHttp` in the worker, the route's handlers in tests. */
export type Transport = {
  sync: (body: SyncBody) => Promise<Answer>;
  load: () => Promise<Answer>;
};

/**
 * The loop's state, for a screen to read later (slice 8); `outbox`: changes not yet stored;
 * `aside`: how many were refused and set aside (Q-683 (a)), left out when none.
 */
export type DeviceState = At & { aside?: number };
type At =
  | { at: "closed" }
  /** `outbox`: some to send as the server was restored; they are set aside with the load. */
  | { at: "loading"; outbox?: number }
  | { at: "syncing"; outbox: number }
  | { at: "synced"; mark: number; outbox: number }
  | { at: "waiting"; why: "offline" | "server"; retryMs: number; outbox: number }
  | {
      at: "stopped";
      why: "signed_out" | "invalid" | "not_owner" | "conflict";
      detail: string;
      outbox: number;
    };

type Refusal = "invalid" | "not_owner" | "conflict";
const REFUSED: Record<number, Refusal> = {
  400: "invalid",
  403: "not_owner",
  409: "conflict",
};
const FIRST_WAIT = 5_000;
const LONGEST_WAIT = 300_000;
/** Changes a send carries at most: far under Vercel's 4,5 MB a body (a water tap is ≈ 0,7 KB). */
export const BATCH = 200;

type Kept = DeviceRow;
type Options = {
  /** A call later (the retry): `setTimeout` unless a test drives the clock. */
  later?: (run: () => void, ms: number) => () => void;
  /** Told each new state. */
  tell?: (s: DeviceState) => void;
  /** Told when rows written elsewhere were taken here (a load, or a sync that brought some). */
  took?: () => void;
};

export class Device {
  state: DeviceState = { at: "closed" };
  id = "";
  private kept: Kept | null = null;
  private running: Promise<void> | null = null;
  private again = false;
  private tries = 0;
  private aside = 0;
  private cancel: (() => void) | null = null;
  private closed = false;

  constructor(
    readonly db: Db,
    private readonly net: Transport,
    private readonly opts: Options = {},
  ) {}

  /**
   * The device's row read or made (its id at the first open), its database named by it. `made`:
   * its tables are known to be there, as they are (`answers.ts`).
   */
  async open(made = false): Promise<void> {
    this.kept = await (made ? readDeviceRow : openDeviceRow)(this.db);
    this.id = this.kept.device;
    recordAs(this.db, this.id);
    await this.countAside();
    // not loaded yet: «closed» until the first load (a screen draws nothing from it before)
    if (this.kept.mark !== null)
      this.set({ at: "synced", mark: this.kept.mark, outbox: await this.pending() });
  }

  /** Whose rows the device holds, once loaded (the verbs here write as him). */
  owner(): Owner | null {
    return this.kept?.owner ? ownerFromVerifiedSession(this.kept.owner) : null;
  }

  /**
   * After a write, online again, the page shown: a sync now. A refusal waits for the next open;
   * no session and a wait are tried again (a kick is one send, never a loop).
   */
  kick(): Promise<void> {
    if (this.state.at === "stopped" && this.state.why !== "signed_out")
      return Promise.resolve();
    return this.sync();
  }

  /**
   * The store is closing (a newer worker took it, `worker.ts`): no send from now on, the wait's
   * timer dropped, the send under way waited for `limitMs` at most. What it had not sent stays in
   * the outbox for the next worker (the server stores a repeat once).
   */
  async close(limitMs = 3_000): Promise<void> {
    this.closed = true;
    this.cancel?.();
    this.cancel = null;
    const run = this.running?.catch(() => {});
    if (run) await Promise.race([run, new Promise((r) => setTimeout(r, limitMs))]);
  }

  /** One sync at a time; called during one, it runs once more after it. */
  sync(): Promise<void> {
    if (this.closed) return Promise.resolve();
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.cancel?.();
    this.cancel = null;
    this.running = (async () => {
      try {
        do {
          this.again = false;
          await this.step().catch((e: unknown) =>
            // nothing of it was written: never «syncing» for ever over an old day; the store
            // closing under it is no refusal
            this.closed
              ? undefined
              : this.stop("conflict", String((e as Error)?.message ?? e)),
          );
          // a stop or a wait ends it: a refusal is never sent again at once, a wait has its timer
        } while (
          this.again &&
          !this.closed &&
          this.state.at !== "stopped" &&
          this.state.at !== "waiting"
        );
      } finally {
        this.running = null;
      }
    })();
    return this.running;
  }

  private async step(): Promise<void> {
    if (!this.kept) throw new Error("Device: open() first");
    if (this.kept.mark === null && !(await this.load())) return;
    const owner = this.owner()!;
    const sent = await outboxBatch(this.db, owner, this.id, BATCH);
    this.set({ at: "syncing", outbox: await this.pending() });
    let got: Answer;
    try {
      got = await this.net.sync({
        device: this.id,
        mark: this.kept.mark!,
        changes: sent,
        joins: true,
        owner: owner.id,
      });
    } catch {
      return this.wait("offline");
    }
    if (got.status === 401) return this.stop("signed_out", "no session");
    const refused = REFUSED[got.status];
    if (refused) {
      const b = (got.body ?? {}) as { detail?: unknown; changeId?: unknown };
      const it = sent.find((c) => c.changeId === b.changeId);
      if (!it) return this.stop(refused, String(b.detail ?? ""));
      // nothing of the batch was stored: that one aside, the others at once
      const { changeId } = it;
      const why = `${refused}: ${String(b.detail ?? "")}`;
      const none = { changes: [], stored: [] };
      await takeUnder(this.db, owner, none, undefined, { changeId, why });
      await this.countAside();
      this.opts.took?.();
      this.again = true;
      return;
    }
    const answer = got.status === 200 ? syncAnswer.safeParse(got.body) : null;
    if (!answer?.success) return this.wait("server");
    if (answer.data.reset) {
      // the server's list was emptied by a restore: load everything again (Q-590 (a))
      await this.keep({ mark: null });
      this.again = true;
      return;
    }
    const { changes, stored, mark, behind } = answer.data;
    const keep = { ...this.kept, mark };
    const ids = behind ? [] : sent.map((c) => c.changeId);
    let aside = 0;
    if (sent.length && !behind && changes.length) {
      // a server from before `joins`: the batch is stored over the others' changes already
      await takeChanges(this.db, owner, answer.data);
      await dropSent(this.db, owner, this.id, ids);
      await keepDeviceRow(this.db, keep);
    } else
      try {
        // the rows, what is still to send and the mark, all or nothing
        const took = { changes, stored: [...stored, ...ids] };
        aside = await takeUnder(this.db, owner, took, (t) => keepDeviceRow(t, keep));
      } catch (e) {
        if (!(e instanceof Clash)) throw e; // `sync` stops it
        return this.stop("conflict", e.message);
      }
    this.kept = keep;
    if (aside) await this.countAside();
    if (changes.length) this.opts.took?.();
    if (behind) {
      // nothing of it was stored: joined to the others' now, it goes at once
      this.again = true;
      return;
    }
    this.tries = 0;
    const left = await this.pending();
    this.set({ at: "synced", mark, outbox: left });
    if (left) this.again = true;
  }

  /** The first load (or after a `reset`): his rows and the mark, in place of what is here. */
  private async load(): Promise<boolean> {
    const waits = await this.pending();
    this.set(waits ? { at: "loading", outbox: waits } : { at: "loading" });
    let got: Answer;
    try {
      got = await this.net.load();
    } catch {
      await this.wait("offline");
      return false;
    }
    if (got.status === 401) {
      await this.stop("signed_out", "no session");
      return false;
    }
    const load = got.status === 200 ? loadAnswer.safeParse(got.body) : null;
    if (!load?.success) {
      await this.wait("server");
      return false;
    }
    const { owner, mark, tables } = load.data;
    if (this.kept!.owner && this.kept!.owner !== owner.id) {
      await this.stop("not_owner", "another's rows");
      return false;
    }
    await takeLoad(this.db, { owner, tables: tables as never }, this.id);
    await this.countAside();
    this.opts.took?.();
    await this.keep({ owner: owner.id, mark });
    // a good answer: the next wait starts again from the first
    this.tries = 0;
    return true;
  }

  private async pending(): Promise<number> {
    const owner = this.owner();
    return owner ? outboxCount(this.db, owner, this.id) : 0;
  }

  private async keep(next: Partial<Omit<Kept, "device">>): Promise<void> {
    this.kept = { ...this.kept!, ...next };
    await keepDeviceRow(this.db, this.kept);
  }

  private async countAside(): Promise<void> {
    const owner = this.owner();
    this.aside = owner ? await asideCount(this.db, owner) : 0;
  }

  private set(s: At) {
    this.state = this.aside ? { ...s, aside: this.aside } : s;
    this.opts.tell?.(this.state);
  }

  private async stop(why: Extract<At, { at: "stopped" }>["why"], detail: string) {
    this.set({ at: "stopped", why, detail, outbox: await this.pending() });
  }

  private async wait(why: "offline" | "server") {
    const retryMs = Math.min(FIRST_WAIT * 2 ** this.tries++, LONGEST_WAIT);
    this.set({ at: "waiting", why, retryMs, outbox: await this.pending() });
    const later =
      this.opts.later ??
      ((run, ms) => {
        const t = setTimeout(run, ms);
        return () => clearTimeout(t);
      });
    this.cancel?.();
    this.cancel = later(() => void this.sync(), retryMs);
  }
}

/** The transport over the network, in the worker: same-origin, so the session's cookie goes. */
export function overHttp(get: typeof fetch = fetch): Transport {
  return {
    async sync(body) {
      const res = await get("/api/sync", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      return { status: res.status, body: await res.json().catch(() => null) };
    },
    async load() {
      const res = await get("/api/sync/load");
      if (!res.ok || !res.body) return { status: res.status, body: null };
      // gzip, as the route sends it: his rows are ≈ ten times smaller so (the floor's P1)
      const text = await new Response(
        res.body.pipeThrough(new DecompressionStream("gzip")),
      ).text();
      return { status: res.status, body: JSON.parse(text) as unknown };
    },
  };
}
