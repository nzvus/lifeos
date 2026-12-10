"use server";
/**
 * A scheda's box, read when it opens (W-129 (24); his 7 Dec: «Uniformare le visualizzazioni delle
 * voci delle sessioni e esercizi nell elenco»): its finished sessioni, and the picked one — its
 * last at first — as the gym draws it (`readSessionViews`: one truth with the day's box). Read on
 * open, never for the whole Elenco (W-10).
 */
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { readEntryWithDays } from "@/core/entries";
import { readRoutineSessions } from "@/core/training";
import { readSessionViews } from "@/features/training/session-score";
import type { RoutineView } from "@/features/objects/use-object-verbs";

export async function routineView(
  routineId: string,
  /** The sessione picked in its row; none: its last one. */
  sessionId?: string,
): Promise<RoutineView | null> {
  const owner = await requireOwner();
  const db = await getDb();
  const known = await ownerClock();
  const sessions = await readRoutineSessions(db, owner, routineId);
  // only one of its own sessioni is ever read
  const on = sessions.find((s) => s.id === sessionId)?.id ?? sessions[0]?.id;
  if (!on) return null;
  const read = await readEntryWithDays(db, owner, on, { known });
  if (!read) return null;
  const v = (await readSessionViews(db, owner, [read.item], known)).get(read.item.id);
  return {
    sessions,
    on,
    ground: v ? { cube: v.cube, serie: v.serie, pauses: v.pauses } : null,
    voto: v?.score ?? null,
  };
}
