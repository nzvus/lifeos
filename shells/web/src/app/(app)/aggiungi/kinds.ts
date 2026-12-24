import { ownerClock } from "@/app/_server/clock";
import type { Rack } from "@lifeos/core/engines/training";
import type { UseRule } from "@lifeos/core/catalog/disused";
import type { Timing } from "@lifeos/core/entries/timing";
/**
 * The kinds adding offers this person (V-02): the built-ins and their own kinds that are
 * `offered` (enterable and not put away, Q-85 (a)), without the archived ones; `away`, the
 * keys of the put-away kinds, for the doors written by hand; and the day the sheet is for
 * (`?giorno=`), today when missing or malformed.
 */
import "server-only";
import type { Db } from "@lifeos/core/db/db";
import { readUserKinds } from "@lifeos/core/day";
import type { UserKindRow } from "@lifeos/core/kinds";
import { offered } from "@lifeos/core/entries";
import { logicalDay, type DayClock, type IsoDate } from "@lifeos/core/engines/time";
import type { Owner } from "@lifeos/core/identity/owner";
import { kindRegistry, type Kind, type RoleBounds } from "@lifeos/core/kinds";
import { ISO_DAY } from "@lifeos/core/shapes";

export async function addContext(
  db: Db,
  owner: Owner,
  dayParam: string | string[] | undefined,
  /** His kinds as the page already read them (Oggi's week): not read again (read-door 5e). */
  userKinds?: readonly UserKindRow[],
): Promise<{
  kinds: Kind[];
  away: ReadonlySet<string>;
  clock: DayClock;
  roleBounds: RoleBounds;
  timing: Timing;
  use: UseRule;
  /** His gym's dumbbells (Q-361 (a)). */
  rack: Rack | null;
  today: IsoDate;
  day: IsoDate;
}> {
  const [{ clock, roleBounds, timing, use, rack }, rows] = await Promise.all([
    ownerClock(),
    userKinds ?? readUserKinds(db, owner),
  ]);
  const archived = new Set(rows.filter((r) => r.archivedAt).map((r) => r.key));
  const all = kindRegistry(rows).all;
  const kinds = all.filter((k) => offered(k) && !archived.has(k.key));
  const away = new Set(all.filter((k) => k.away).map((k) => k.key));
  const today = logicalDay(new Date(), clock);
  const day = typeof dayParam === "string" && ISO_DAY.test(dayParam) ? dayParam : today;
  return { kinds, away, clock, roleBounds, timing, use, rack, today, day };
}
