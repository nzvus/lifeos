/**
 * core/things/uses.ts — when he logged each thing (PAT-42 «Adesso», Q-264 (a)): one read of the
 * done voci of a window and the items of their righe, each voce given to the thing it was
 * logged from. Which thing is read from the registry, never from a type's name (MOD-02): a voce
 * of a saved item (a pasto salvato, a scheda, a percorso) is that item's; a voce made of righe
 * (a pasto, an assunzione) with no item of its own is its one riga's cibo, and a voce of several
 * righe is no single thing's; a voce of any other top kind is its kind's (acqua, peso, passi).
 * Narrow columns only (Neon bills the bytes).
 */
import { and, eq, gte, inArray, isNotNull, isNull, lte } from "drizzle-orm";
import type { Db } from "../db/db";
import { entries, entryLines } from "../db/schema";
import { clockMin } from "../engines/planning";
import type { DayClock, IsoDate } from "../engines/time";
import { ownedBy, type Owner } from "../identity/owner";
import { dayMinute } from "../day/timeline";
import { kindRegistry, type KindRegistry } from "../kinds";
import { itemKey, kindKey, type Use } from "./things";

/** A voce made of righe (a pasto, an assunzione), as the registry declares it. */
const hasLines = (k: {
  composite?: { lines: string } | { children: string } | undefined;
}) => !!k.composite && "lines" in k.composite;

export async function readUses(
  db: Db,
  owner: Owner,
  from: IsoDate,
  to: IsoDate,
  clock: DayClock,
  kinds: KindRegistry = kindRegistry(),
): Promise<Use[]> {
  const voci = await db
    .select({
      id: entries.id,
      kind: entries.kind,
      itemId: entries.itemId,
      day: entries.day,
      startAt: entries.startAt,
    })
    .from(entries)
    .where(
      and(
        ownedBy(entries, owner),
        eq(entries.status, "done"),
        isNull(entries.deletedAt),
        isNotNull(entries.startAt),
        isNull(entries.parentId),
        gte(entries.day, from),
        lte(entries.day, to),
      ),
    );
  const ofLines = voci.filter(
    (v) => !v.itemId && kinds.has(v.kind) && hasLines(kinds.get(v.kind)),
  );
  const lines =
    ofLines.length === 0
      ? []
      : await db
          .select({ entryId: entryLines.entryId, itemId: entryLines.itemId })
          .from(entryLines)
          .where(
            and(
              ownedBy(entryLines, owner),
              inArray(
                entryLines.entryId,
                ofLines.map((v) => v.id),
              ),
            ),
          );
  const righe = new Map<string, (string | null)[]>();
  for (const l of lines)
    righe.set(l.entryId, [...(righe.get(l.entryId) ?? []), l.itemId]);
  const out: Use[] = [];
  for (const v of voci) {
    const at = { day: v.day, minute: clockMin(dayMinute(v.startAt!, v.day, clock)) };
    if (v.itemId) {
      out.push({ key: itemKey(v.itemId), ...at });
      continue;
    }
    if (!kinds.has(v.kind)) continue;
    const k = kinds.get(v.kind);
    if (k.child) continue;
    if (hasLines(k)) {
      const r = righe.get(v.id) ?? [];
      if (r.length === 1 && r[0]) out.push({ key: itemKey(r[0]), ...at });
      continue;
    }
    if (k.composite) continue;
    out.push({ key: kindKey(v.kind), ...at });
  }
  return out;
}
