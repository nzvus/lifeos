/**
 * core/verbs/past-of.ts — what the lines eaten before some changes said, to be said still once the
 * changes are undone (`keepUndone`; ADR-0068, W-286). Loaded when it is asked: what reads a food is
 * made of verbs, and those by the door over `writer.ts`.
 */
import type { Change, Writer } from "./writer";

export const pastOf = async (w: Writer, changes: Change[]) =>
  changes.some((c) => c.table === "entry_line_values")
    ? (await import("../catalog/keep-past")).keepUndone(w, changes)
    : async () => {};
