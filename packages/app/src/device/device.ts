/**
 * The device's side of the sync (DT-66, DT-60; ADR-0070 «Amended», Q-585 (a), Q-586 (a), Q-590 (a);
 * change `2026-12-18-acqua-local`, slice 7). Runs in the worker over the device's database; Node-free.
 *
 * - **Its id:** made once (a random uuid) and kept in the device's own row (`device.state`, a
 *   table of the device only, never on the server: its id, whose rows it holds, its mark); the
 *   database is named by it (`sync/list.ts` `recordAs`), so every verb the door runs here adds
 *   its rows to the outbox — the device's rows of `changes` — in its own transaction.
 * - **The first load:** with no mark, all his rows and the mark from one snapshot
 *   (`/api/sync/load`, `core/sync/load.ts`), put in place of his rows and the outbox
 *   (`replaceTables`); a `reset` (a restore on the server) does the same: what was not sent is
 *   dropped, the restore wins (Q-590 (a)).
 * - **The send loop** (`sync`): the outbox, oldest first, with the mark, to `/api/sync`; the
 *   answer taken (`takeChanges`) while the batch is still in the outbox, then the batch dropped
 *   and the mark kept (the order of `core/sync/batch.ts` `sync`, `answer.db.test.ts`). One send at
 *   a time; a write during it sends again at once. Run after a write, when the device is online
 *   again and when the page is shown (`kick`).
 * - **When it cannot:** offline or a server error (500, a body it cannot read) → again later,
 *   5 s doubling to 5 min, or at the next kick; no session (401) → waits for a kick (a sign-in);
 *   a refusal — `invalid` 400, `not_owner` 403, `conflict` 409 — stops sending until the next
 *   open, the outbox kept whole, the reason in its state (Q-594 is open: this is what its three
 *   options share). Nothing is dropped but by the server's answer or a `reset`.
 */
import { asc, count, eq, inArray, sql, and } from "drizzle-orm";
import { replaceTables } from "@lifeos/core/account/load-file";
import type { Db } from "@lifeos/core/db/db";
import { user } from "@lifeos/core/db/schema/auth";
import { changes } from "@lifeos/core/db/schema/changes";
import {
  ownedBy,
  ownerFromVerifiedSession,
  type Owner,
} from "@lifeos/core/identity/owner";
import { syncAnswer, takeChanges } from "@lifeos/core/sync/batch";
import { recordAs } from "@lifeos/core/sync/list";
import { loadAnswer } from "@lifeos/core/sync/load";

/** What the server answered: its status and its body read (null when it has none). */
export type Answer = { status: number; body: unknown };
export type SyncBody = {
  device: string;
  mark: number;
  changes: { changeId: string; rows: unknown }[];
};
/** How the device reaches the server: `overHttp` in the worker, the route's handlers in tests. */
export type Transport = {
  sync: (body: SyncBody) => Promise<Answer>;
  load: () => Promise<Answer>;
};

/** The loop's state, for a screen to read later (slice 8); `outbox`: changes not yet stored. */
export type DeviceState =
  | { at: "closed" }
  | { at: "loading" }
  | { at: "syncing"; outbox: number }
  | { at: "synced"; mark: number; outbox: number }
  | { at: "waiting"; why: "offline" | "server"; retryMs: number; outbox: number }
  | {
      at: "stopped";
      why: "signed_out" | "invalid" | "not_owner" | "conflict";
      detail: string;
      changeId?: string;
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

type Kept = { device: string; owner: string | null; mark: number | null };
type Options = {
  /** A call later (the retry): `setTimeout` unless a test drives the clock. */
  later?: (run: () => void, ms: number) => () => void;
  /** Told each new state. */
  tell?: (s: DeviceState) => void;
};

const rowsOf = (res: unknown): Record<string, unknown>[] =>
  Array.isArray(res) ? res : ((res as { rows?: Record<string, unknown>[] }).rows ?? []);

export class Device {
  state: DeviceState = { at: "closed" };
  id = "";
  private kept: Kept | null = null;
  private running: Promise<void> | null = null;
  private again = false;
  private tries = 0;
  private cancel: (() => void) | null = null;

  constructor(
    readonly db: Db,
    private readonly net: Transport,
    private readonly opts: Options = {},
  ) {}

  /** The device's row read or made (its id at the first open), its database named by it. */
  async open(): Promise<void> {
    await this.db.execute(sql`create schema if not exists device`);
    await this.db.execute(
      sql`create table if not exists device.state (
        one boolean primary key default true check (one),
        device text not null, owner uuid, mark bigint)`,
    );
    await this.db.execute(
      sql`insert into device.state (device) values (${crypto.randomUUID()})
        on conflict (one) do nothing`,
    );
    const [row] = rowsOf(
      await this.db.execute(sql`select device, owner, mark from device.state`),
    );
    this.kept = {
      device: String(row!["device"]),
      owner: (row!["owner"] as string | null) ?? null,
      mark: row!["mark"] == null ? null : Number(row!["mark"]),
    };
    this.id = this.kept.device;
    recordAs(this.db, this.id);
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

  /** One sync at a time; called during one, it runs once more after it. */
  sync(): Promise<void> {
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
          await this.step();
          // a stop or a wait ends it: a refusal is never sent again at once, a wait has its timer
        } while (
          this.again &&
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
    const sent = (await this.db
      .select({ changeId: changes.changeId, rows: changes.rows })
      .from(changes)
      .where(this.mine(owner))
      .orderBy(asc(changes.seq))
      .limit(BATCH)) as { changeId: string; rows: unknown }[];
    this.set({ at: "syncing", outbox: await this.pending() });
    let got: Answer;
    try {
      got = await this.net.sync({
        device: this.id,
        mark: this.kept.mark!,
        changes: sent,
      });
    } catch {
      return this.wait("offline");
    }
    if (got.status === 401) return this.stop("signed_out", "no session");
    const refused = REFUSED[got.status];
    if (refused) {
      const b = (got.body ?? {}) as { detail?: unknown; changeId?: unknown };
      return this.stop(
        refused,
        String(b.detail ?? ""),
        typeof b.changeId === "string" ? b.changeId : undefined,
      );
    }
    const answer = got.status === 200 ? syncAnswer.safeParse(got.body) : null;
    if (!answer?.success) return this.wait("server");
    if (answer.data.reset) {
      // the server's list was emptied by a restore: load everything again (Q-590 (a))
      await this.keep({ mark: null });
      this.again = true;
      return;
    }
    // taken while the batch is still in the outbox: its rows, later than the others', win here
    await takeChanges(this.db, owner, answer.data);
    if (sent.length)
      await this.db.delete(changes).where(
        and(
          this.mine(owner),
          inArray(
            changes.changeId,
            sent.map((c) => c.changeId),
          ),
        ),
      );
    await this.keep({ mark: answer.data.mark });
    this.tries = 0;
    const left = await this.pending();
    this.set({ at: "synced", mark: answer.data.mark, outbox: left });
    if (left) this.again = true;
  }

  /** The first load (or after a `reset`): his rows and the mark, in place of what is here. */
  private async load(): Promise<boolean> {
    this.set({ at: "loading" });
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
    await this.db
      .insert(user)
      .values({ id: owner.id, name: owner.name, email: owner.email })
      .onConflictDoNothing();
    await replaceTables(this.db as never, tables as never, owner.id);
    await this.keep({ owner: owner.id, mark });
    return true;
  }

  private mine(owner: Owner) {
    return and(ownedBy(changes, owner), eq(changes.device, this.id));
  }

  private async pending(): Promise<number> {
    const owner = this.owner();
    if (!owner) return 0;
    const [n] = await this.db
      .select({ n: count() })
      .from(changes)
      .where(this.mine(owner));
    return n?.n ?? 0;
  }

  private async keep(next: Partial<Omit<Kept, "device">>): Promise<void> {
    this.kept = { ...this.kept!, ...next };
    await this.db.execute(
      sql`update device.state set owner = ${this.kept.owner}, mark = ${this.kept.mark}`,
    );
  }

  private set(s: DeviceState) {
    this.state = s;
    this.opts.tell?.(s);
  }

  private async stop(
    why: Extract<DeviceState, { at: "stopped" }>["why"],
    detail: string,
    changeId?: string,
  ) {
    this.set({
      at: "stopped",
      why,
      detail,
      ...(changeId && { changeId }),
      outbox: await this.pending(),
    });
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
