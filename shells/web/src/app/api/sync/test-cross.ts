/**
 * What two sides do to one thing on purpose in the sync's random runs (`day.db.test.ts`; DT-66),
 * since by chance they seldom meet. Only tests import it.
 */
import { and, isNull } from "drizzle-orm";
import type { Db } from "@lifeos/core/db/db";
import * as s from "@lifeos/core/db/schema";
import { setEntryNote, setEntryNum } from "@lifeos/core/entries";
import { ownedBy, type Owner } from "@lifeos/core/identity/owner";
import type { Seeded } from "@lifeos/core/verbs/property";
import { revert, revive, type Change } from "@lifeos/core/verbs/writer";
import type { Phone } from "./test-phone";

/** A side's entries out of the bin (null) and its lines (their entry), by id: what a write may take away. */
export async function there(db: Db, o: Owner): Promise<Map<string, string | null>> {
  const live = and(ownedBy(s.entries, o), isNull(s.entries.deletedAt));
  const entries = await db.select({ id: s.entries.id }).from(s.entries).where(live);
  const lines = await db
    .select({ id: s.entryLines.id, of: s.entryLines.entryId })
    .from(s.entryLines)
    .where(ownedBy(s.entryLines, o));
  return new Map([
    ...entries.map((x) => [x.id, null] as const),
    ...lines.map((x) => [x.id, x.of] as const),
  ]);
}

/**
 * A drink both hold, undone on the server by the «Annulla» of its add and its ml changed on a
 * phone that has not heard (devices-8): its id; null: none could be undone.
 */
export async function crossDrink(
  server: Db,
  o: Owner,
  p: Phone,
  r: Seeded,
): Promise<string | null> {
  const list = await server.select().from(s.changes).where(ownedBy(s.changes, o));
  const here = await there(p.db, o);
  const adds = list
    .sort((a, b) => a.seq - b.seq)
    .flatMap((c) => {
      const rows = (c.rows as Change[]).map(revive);
      const made = rows.find((x) => x.table === "entries" && !x.before.length)?.after[0];
      const id = String(made?.["id"]);
      return ["water"].includes(String(made?.["kind"])) && here.has(id)
        ? [{ id, rows }]
        : [];
    });
  while (adds.length) {
    const [{ id, rows }] = adds.splice(r.int(0, adds.length - 1), 1) as [
      (typeof adds)[number],
    ];
    if (!(await revert(server, o, rows)).ok) continue;
    await setEntryNum(p.db, o, id, "ml", r.int(100, 900));
    return id;
  }
  return null;
}

/**
 * A thing both hold, changed on a phone whose send is held, then there again and on the server,
 * and joined: the held send, still to land, carries the older value under an id since given up.
 */
export async function heldThenJoined(
  server: Db,
  o: Owner,
  p: Phone,
  r: Seeded,
): Promise<boolean> {
  const here = await there(p.db, o);
  const both = [...(await there(server, o))].flatMap(([id, of]) =>
    of === null && here.get(id) === null ? [id] : [],
  );
  if (!both.length) return false;
  const id = r.pick(both.sort());
  const fault = p.net.fault;
  // in step first: then the one change after the held send's mark is the server's, on this row
  p.net.fault = () => null;
  for (let k = 0; k < 2; k++) await p.device.kick();
  const held = p.net.late.length;
  await setEntryNote(p.db, o, id, "held" + r.int(0, 99));
  p.net.fault = () => "late";
  await p.device.kick();
  p.net.fault = () => null;
  await setEntryNote(p.db, o, id, "after" + r.int(0, 99));
  await setEntryNote(server, o, id, "S" + r.int(0, 99));
  await p.device.kick();
  const late = p.net.late.length > held;
  // it lands now, twice, or only later
  if (late && r.next() < 0.5) {
    p.net.late.push(p.net.late.at(-1)!.clone());
    await p.net.land((n) => n - 1);
  }
  p.net.fault = fault;
  return late;
}
