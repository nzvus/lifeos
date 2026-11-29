"use server";
/**
 * Saving an entry from its sheet (V-03): the session's owner, the kind
 * among those ⊕ offers, the form read and checked by core, then written.
 * On an error the sheet gets the words and what was typed; on success the
 * day it was for.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { dayMinute } from "@/core/day";
import {
  checkEntry,
  createEntry,
  readingOf,
  statusAt,
  updateEntry,
} from "@/core/entries";
import type { SaveState } from "@/features/day/EntrySheet";
import { errorWords, managedFields, readEntryForm } from "@/features/day/entry-form";
import { addContext } from "../kinds";
import { asNap } from "./nap";

export async function saveEntry(prev: SaveState, data: FormData): Promise<SaveState> {
  const owner = await requireOwner();
  const db = await getDb();
  const form: Record<string, string> = {};
  for (const [k, v] of data.entries()) if (typeof v === "string") form[k] = v;
  const ctx = await addContext(db, owner, form["day"]);
  const kind = ctx.kinds.find((k) => k.key === form["kind"]);
  const again = (errors: Record<string, string>) => ({
    errors,
    values: form,
    n: prev.n + 1,
  });
  if (!kind) return again({ form: "Questo tipo non si può aggiungere da qui." });
  const asked = readEntryForm(
    kind,
    ctx.day,
    form,
    ctx.clock.boundaryMin,
    ctx.day === ctx.today ? dayMinute(new Date(), ctx.day, ctx.clock) : null,
  );
  const checked = checkEntry(kind, asked, ctx.clock);
  if (!checked.ok) return again(errorWords(checked.errors));
  // Passi are readings of the phone's count (BD-40, ACT-19): a count replaces the reading of
  // its own minute (with no hour: the day's closing one); at another minute it is its own row.
  const total =
    kind.key === "steps" && checked.entry.status === "done"
      ? await readingOf(db, owner, "steps", checked.entry.day, checked.entry.startAt)
      : null;
  if (total) await updateEntry(db, owner, total, checked.entry, managedFields(kind));
  else await createEntry(db, owner, asNap(checked.entry, ctx.clock.timeZone));
  revalidatePath("/", "layout");
  // MOD-15: he said «fatto», it is after now → stored previsto, and the day says so on arrival.
  const turned =
    asked.status === "done" &&
    statusAt(checked.entry.status, checked.entry.startAt) === "planned";
  redirect(
    (ctx.day === ctx.today ? "/oggi" : "/oggi/" + ctx.day) +
      (turned ? "?previsto=1" : ""),
  );
}
