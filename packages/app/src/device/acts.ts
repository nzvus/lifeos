/**
 * Oggi's writes run by the device's worker (ADR-0070, W-237 A3): the page asks an act by its name,
 * with its arguments and the page's clock, and the worker runs the same function as the server's
 * action (`oggi/day-acts.ts`, which checks the arguments), handed over once by the worker's entry
 * as `setDayReader` hands the loader: `packages/app` imports no shell. A name not handed over, or a
 * device not loaded yet, answers `off`: the page keeps the server's way.
 *
 * «Annulla»: the rows a write made are held here, in memory, under a token of the device's own
 * (`Undos`); a server's token, or one of a worker since closed, answers false.
 * Node-free: the worker runs it.
 */
import type { Db } from "@lifeos/core/db/db";
import { readClock } from "@lifeos/core/day/read";
import type { DayClock } from "@lifeos/core/engines/time";
import type { Owner } from "@lifeos/core/identity/owner";
import { onRun } from "@lifeos/core/verbs/door";
import { revert, revive, type Change } from "@lifeos/core/verbs/writer";
import { DEVICE_TOKEN } from "./token";

/** An act by its name, its arguments, the page's clock (an ISO instant). */
export type ActAsk = { name: string; args: unknown[]; now: string };
/** `value`: what the server's action would answer; `wrote`: the device's rows changed. */
export type Acted =
  { off: true } | { failed: true } | { value: unknown; wrote: boolean; ms: number };

/** Where an act runs: `oggi/day-acts.ts` `Place`, here the device's. */
type Place = {
  db: Db;
  owner: Owner;
  now: Date;
  clock: () => Promise<DayClock>;
  keep: <T>(
    write: () => Promise<T>,
    before?: (value: T) => Change[],
  ) => Promise<{ value: T; undo: string | null }>;
  landed: () => void;
};
type Act = (at: Place, ...args: never[]) => Promise<unknown>;

/** The runs of the write under way: a device has one at a time (`asks.ts`'s queue). */
let runs: Change[] | null = null;
let hears = false;

let acts: Readonly<Record<string, Act>> = {};
/** The shell's acts, from its worker; the writer's runs are heard from here on, once. */
export function setActs(all: Readonly<Record<string, Act>>): void {
  acts = all;
  if (hears) return;
  hears = true;
  onRun((changes) => void runs?.push(...changes));
}

/** What «Annulla» puts back, by its token; the water box's writes and the acts' share it. */
export class Undos {
  private held = new Map<string, Change[]>();

  /** A token for the rows a write made; null when it wrote none. */
  keep(changes: Change[]): string | null {
    if (!changes.length) return null;
    const token = DEVICE_TOKEN + crypto.randomUUID();
    // those of a command asked again come from the list, as JSON (`wroteBy`)
    this.held.set(token, changes.map(revive));
    return token;
  }

  /** Those rows as they were; false when the token is not this worker's, or they changed since. */
  async back(db: Db, owner: Owner, token: unknown): Promise<boolean> {
    const changes = this.held.get(token as string);
    if (!changes) return false;
    const { ok } = await revert(db, owner, changes);
    if (ok) this.held.delete(token as string);
    return ok;
  }
}

/** `revert` is the device's own; every other name, the shell's. */
export async function acted(
  db: Db,
  owner: Owner | null,
  undos: Undos,
  ask: ActAsk,
): Promise<Acted> {
  const now = new Date(ask.now);
  const act = Object.hasOwn(acts, ask.name) ? acts[ask.name] : undefined;
  const known = act || ask.name === "revert";
  if (!owner || !known || !Array.isArray(ask.args) || Number.isNaN(now.getTime()))
    return { off: true };
  const t0 = performance.now();
  let wrote = false;
  const place: Place = {
    db,
    owner,
    now,
    clock: async () => (await readClock(db, owner)).clock,
    keep: async (write, before) => {
      const made: Change[] = (runs = []);
      try {
        const value = await write();
        return { value, undo: undos.keep([...(before?.(value) ?? []), ...made]) };
      } finally {
        runs = null;
      }
    },
    landed: () => void (wrote = true),
  };
  const value = act
    ? await act(place, ...(ask.args as never[]))
    : (wrote = await undos.back(db, owner, ask.args[0]));
  return { value, wrote, ms: Math.round((performance.now() - t0) * 10) / 10 };
}
