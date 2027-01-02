/**
 * The writes asked of the device's worker and not answered yet (W-279, ADR-0070), noted in this
 * browser's storage: one asked before the database is open lived in the worker's memory alone, and
 * the page closed then lost it with no word. The next start asks each again, with the clock it was
 * made by (`start.ts`). One that had landed, its answer unheard, is asked twice: an add has its id
 * and is stored once, any other says the value it leaves. What is not so is not kept: a read,
 * «Annulla» (its token dies with the worker), the time swapped back and forth; the last two are
 * offered only by an answer, the database open. On the disk at once: `notes.ts`.
 */
import type { ActAsk } from "./acts";
import type { Ask } from "./asks";
import { listOf, mark, setList } from "./notes";
import { notDone } from "./undone";

export type Write = { req: Ask } | { act: ActAsk };
export const KEPT_WRITES = "lifeos.writes";
const NOT = new Set(["readEntryRepeat", "entryBand", "revert", "swapTime", "wristDay"]);

type Kept = { id: string; what: Write };
const read = () => listOf<Kept>(KEPT_WRITES);
/** Those this page asked itself: not asked again by it. */
export const ownWrites = new Set<string>();

/** Notes a write before it is asked; answers what takes the note away, once it has its answer. */
export function keepWrite(what: Write): () => void {
  const reads =
    "act" in what
      ? NOT.has(what.act.name)
      : what.req.do === "read" || what.req.do === "revert";
  if (reads) return () => {};
  const id = crypto.randomUUID();
  ownWrites.add(id);
  mark(KEPT_WRITES, { id, what });
  try {
    setList(KEPT_WRITES, [...read(), { id, what }]);
  } catch {
    // the browser's storage full: asked all the same, as before this file
  }
  return () => dropWrite(id);
}
export function dropWrite(id: string): void {
  mark(KEPT_WRITES, { id }, true);
  setList(
    KEPT_WRITES,
    read().filter((w) => w.id !== id),
  );
}
/** Those a page closed before their answer, oldest first. */
export const keptWrites = read;

/** The diary shut or turned off: what comes next may be another's, so they are said, not asked. */
export function giveUpWrites(): void {
  const all = read();
  if (!all.length) return;
  all.forEach((w) => dropWrite(w.id));
  notDone();
}
