/**
 * core/verbs/door.ts — the one write door (PAT-24, ADR-0070; the path's step 4).
 *
 * A verb is a name, a schema for its input and a body that writes through the `Writer` it is
 * handed (`writer.ts`), never through the database itself. `run` parses the input (refused
 * `invalid`), runs the body in one transaction, and answers its value, its **command** — the
 * verb's name, its input and the id it was given, as JSON: the row the outbox keeps from step 6,
 * which the server replays through this same door — and the **changes** it made, the rows before
 * and after, from which «Annulla» puts them back (`revert`, Q-544 (a); sealed for the screen in `undo.ts`).
 * Those rows go to the list of changes in the verb's own transaction (DT-66, `sync/list.ts`) — a
 * verb that writes `once`, in its write's own statement (Q-591 (a)): on the server what a device
 * reads, on a device its outbox.
 */
import type { z } from "zod";
import type { Db } from "../db/db";
import { pgError } from "../db/pg-error";
import { again, Stale, whole } from "../db/whole";
import type { Owner } from "../identity/owner";
import { sideOf } from "../sync/list";
import { Writer, type Change } from "./writer";

export type Verb<I, R> = {
  /** The verb's name in its command: unique (`verbs/door.test.ts` holds it). */
  name: string;
  input: z.ZodType<I>;
  /** `id`: the id it may be given (a device makes its rows' ids; ADR-0070). */
  write: (w: Writer, input: I, id: string | null) => Promise<R>;
  /**
   * It writes one statement: the door runs it with no transaction — one statement is atomic
   * alone — and its Writer refuses a second write (Q-577 (a); `floors.json` beacon-write P3).
   */
  once?: true;
  /**
   * Its rows stay off the list of changes: no device reads them (Q-592 (a): the timings, one
   * write a page he opens, drawn on no screen of the phone).
   */
  unlisted?: true;
};

/** What a phone sends and the outbox keeps (ADR-0070): enough to run the verb again. */
type Command = { verb: string; input: unknown; id: string | null };

type Ran<R> =
  | { ok: true; value: R; command: Command; changes: Change[] }
  | { ok: false; refused: "invalid"; detail: string };

export const defineVerb = <I, R>(v: Verb<I, R>): Verb<I, R> => v;

/**
 * Told each committed run's changes: `undo.ts`'s `recorded` on the server (Node's async storage),
 * the worker's `kept` on a device (`app/device/acts.ts`). Hooks, not imports, so a screen that
 * reads a schema here pulls no Node module into the browser's bundle.
 */
const afterRun: ((changes: Change[]) => void)[] = [];
export function onRun(hook: (changes: Change[]) => void) {
  afterRun.push(hook);
}

/** One verb, one transaction (none for a verb that writes `once`), every row through the Writer. */
export async function run<I, R>(
  db: Db,
  owner: Owner,
  verb: Verb<I, R>,
  input: unknown,
  /** `changeId`: the screen's own id for this command, so one asked again is known (ADR-0070). */
  opts: { id?: string | undefined; changeId?: string | undefined } = {},
): Promise<Ran<R>> {
  const parsed = verb.input.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      refused: "invalid",
      detail: parsed.error.issues[0]?.message ?? "",
    };
  const id = opts.id ?? null;
  const device = sideOf(db);
  const body = async (on: Db, first = false) => {
    // a `once` verb has no transaction (Q-577 (a)): its Writer writes its line in the list in
    // its write's own statement (Q-591 (a)), so no failure leaves one without the other
    const listAs = verb.once && !verb.unlisted ? device : undefined;
    const w = new Writer(on, owner, {
      once: verb.once === true,
      listAs,
      // without its line in the list nothing says another command came between
      guess: first && !verb.unlisted,
    });
    const write = async () => {
      const value = await verb.write(w, parsed.data, id);
      // the writes that wait go now, then the verb's line, or with them (`Writer.send`)
      if (!verb.once)
        await w.send(
          verb.unlisted
            ? undefined
            : { device, ...(opts.changeId ? { changeId: opts.changeId } : {}) },
        );
      return value;
    };
    const value = await write().catch((e: unknown) => {
      // a name taken, a row gone while it waited for the lock: read again, it is refused in words
      if (w.guessed && pgError(e)?.code.startsWith("23")) throw new Stale(verb.name);
      throw e;
    });
    return {
      ok: true as const,
      value,
      command: { verb: verb.name, input: parsed.data, id },
      changes: w.changes,
    };
  };
  const ran = verb.once ? await again(db, () => body(db)) : await whole(db, body);
  for (const told of afterRun) told(ran.changes);
  return ran;
}

/**
 * A verb run inside another verb's transaction, through its Writer (`act`'s sub-verbs); `id`:
 * the id the outer command was given, for the row this one makes. All it wrote is sent once it
 * answers, so the outer one reads it.
 */
export async function within<I, R>(
  w: Writer,
  verb: Verb<I, R>,
  input: unknown,
  id: string | null = null,
): Promise<R> {
  const value = await verb.write(w, verb.input.parse(input), id);
  await w.send();
  return value;
}

/**
 * For the old functions while their callers move (the path: «they call the door, then go»).
 * `into`: the run's changes are added to it — how a caller of several verbs (`things/log.ts`)
 * collects the rows they wrote without Node's async storage, so it runs in a browser too
 * (PAT-24; change `2026-12-18-acqua-local`, premise 4).
 */
export async function call<I, R>(
  db: Db,
  owner: Owner,
  verb: Verb<I, R>,
  input: unknown,
  into?: Change[],
  /** The id of the row it makes, when the caller has one (ADR-0070). */
  id?: string,
  /** Its own in the list of changes (`run`'s `changeId`). */
  changeId?: string,
) {
  const r = await run(db, owner, verb, input, { id, changeId });
  if (!r.ok) throw new Error(`${verb.name}: ${r.refused} ${r.detail}`);
  into?.push(...r.changes);
  return r.value;
}
