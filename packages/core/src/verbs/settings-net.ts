/**
 * core/verbs/settings-net.ts — the settings in an «Annulla» (W-286). They are one row a person, and many
 * verbs write a part of it each (a pin, a city, a weight): a join that moved a pin is not refused since
 * another part was saved after it. Its change is told again on the row as it is now: what it moved goes
 * back, the rest stays. A part written since is not told again: `revert` refuses it, as any row.
 */
import type { Db } from "../db/db";
import { settings } from "../db/schema";
import { ownedBy, type Owner } from "../identity/owner";
import type { Change } from "./tables";

type Row = Record<string, unknown>;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * `live` with what moved from `before` to `after` put back; null: one of those is not as left.
 * Pure. A key that is not there is not one that is null.
 */
export function putBackIn(before: Row, after: Row, live: Row): Row | null {
  const was = { ...live };
  for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
    // when the row was written says nothing the user chose
    if (k === "updatedAt" || same(before[k], after[k])) continue;
    if (k === "prefs") {
      const prefs = putBackIn(before[k] as Row, after[k] as Row, live[k] as Row);
      if (!prefs) return null;
      was[k] = prefs;
      continue;
    }
    if (!same(live[k], after[k])) return null;
    if (k in before) was[k] = before[k];
    else delete was[k];
  }
  return was;
}

/** The changes, those of the settings as one on the row as it is now (`live`); the same where nothing else moved. Pure. */
export function settingsNow(
  owner: Owner,
  changes: Change[],
  live: Row | undefined,
): Change[] {
  const its = changes.filter((c) => c.table === "settings");
  const [before, after] = [its[0]?.before[0], its.at(-1)?.after[0]];
  if (!before || !after || before["userId"] !== owner.id) return changes;
  // each from where the one before it left the row, or the list is not one story
  if (its.some((c, i) => i > 0 && !same(c.before, its[i - 1]!.after))) return changes;
  if (!live || same(live, after)) return changes;
  const was = putBackIn(before, after, live);
  if (!was) return changes;
  return changes.flatMap((c) =>
    c === its[0] ? [{ ...c, before: [was], after: [live] }] : its.includes(c) ? [] : [c],
  );
}

/** `settingsNow`, the row read here. */
export async function onSettingsNow(
  db: Db,
  owner: Owner,
  changes: Change[],
): Promise<Change[]> {
  if (!changes.some((c) => c.table === "settings")) return changes;
  const [live] = await db.select().from(settings).where(ownedBy(settings, owner));
  return settingsNow(owner, changes, live);
}
