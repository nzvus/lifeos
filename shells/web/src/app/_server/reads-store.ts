/**
 * app/_server/reads-store.ts — where the database's kept answers wait while no server runs:
 * Vercel's Runtime Cache (Q-496 (a); core/db/store.ts packs them, conditional.ts step 5 asks
 * the database each one's md5 before use). One namespace per database, so a preview never
 * takes production's answers. `DB_STORE=none` turns it off.
 */
import "server-only";
import { createHash } from "node:crypto";
import { getCache, waitUntil } from "@vercel/functions";
import type { Store } from "@lifeos/core/db/conditional";
import { packedStore } from "@lifeos/core/db/store";

export function readsStore(databaseUrl: string): Store {
  const id = createHash("md5").update(databaseUrl, "utf8").digest("hex").slice(0, 12);
  const cache = getCache({ namespace: `reads-v1-${id}` });
  const seen = { hit: 0, miss: 0, put: 0, chars: 0 };
  let said = false;
  return packedStore(cache, {
    later: waitUntil,
    note(what, chars) {
      seen[what] += 1;
      if (what === "hit") seen.chars += chars;
      if (what === "put" || said) return;
      said = true;
      // One line per server start: how often it wakes, and what the store spared (Vercel's logs).
      waitUntil(
        new Promise<void>((done) => setTimeout(done, 5000)).then(() =>
          console.info(
            `[reads] a server started: ${seen.hit} answers from the store (${seen.chars} chars), ${seen.miss} not there`,
          ),
        ),
      );
    },
  });
}
