/**
 * core/account/dock.ts — the dock he edits (PAT-99, his O5 «dovrei essere in grado di
 * personalizzarla»; rethought on his 29 Nov: «il dock va completamente ripensato e deve essere
 * modificabile e personalizzabile»). The dock is what is still worth a tap today: the day's
 * steps, the water, the «assunzioni» — each a thing with no fixed place. What he put in it, in
 * his order (`dock`), what he took out (`dockOff`: never guessed back) and each thing's step
 * (`dockStep`) are kept in the settings' prefs. The rules are pure, in `dock-row.ts`.
 */
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../db/db";
import { settings } from "../db/schema";
import type { Owner } from "../identity/owner";

import { cleanPins, cleanStep, type Dock } from "./dock-row";
import { call, defineVerb } from "../verbs/door";

export * from "./dock-row";

const prefsOf = (row: { prefs: unknown } | undefined) =>
  (row?.prefs ?? {}) as Record<string, unknown>;

export async function readDock(db: Db, owner: Owner): Promise<Dock> {
  const [row] = await db
    .select({ prefs: settings.prefs })
    .from(settings)
    .where(eq(settings.userId, owner.id));
  const p = prefsOf(row);
  return {
    pins: cleanPins(p["dock"]),
    off: cleanPins(p["dockOff"]),
    step: cleanStep(p["dockStep"]),
  };
}

/** Saves the whole dock next to what the prefs hold; answers it as kept. */
export const saveDockVerb = defineVerb({
  name: "saveDock",
  input: z.unknown(),
  write: async (w, dock): Promise<Dock> => {
    const d = (typeof dock === "object" && dock !== null ? dock : {}) as Record<
      string,
      unknown
    >;
    const pins = cleanPins(d["pins"]);
    const clean: Dock = {
      pins,
      // what he put back is no longer out
      off: cleanPins(d["off"]).filter((id) => !pins.includes(id)),
      step: cleanStep(d["step"]),
    };
    const stored = { dock: clean.pins, dockOff: clean.off, dockStep: clean.step };
    const json = JSON.stringify(stored);
    await w.put(
      settings,
      { prefs: stored },
      {
        prefs: sql`coalesce(${settings.prefs}, '{}'::jsonb) || ${json}::jsonb`,
      },
    );
    return clean;
  },
});

export function saveDock(db: Db, owner: Owner, dock: unknown): Promise<Dock> {
  return call(db, owner, saveDockVerb, dock);
}
