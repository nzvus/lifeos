/**
 * A device's first load (DT-66, DT-60; ADR-0070, Q-586 (a); change `2026-12-18-acqua-local`,
 * slice 7): the session's owner only (as `/api/sync`), every row of his in the export's tables and
 * the mark, read in one snapshot (`core/sync/load.ts`), sent as gzip JSON — his rows are about ten
 * times smaller so (the floor's P1), and Vercel's 4,5 MB a body holds (`floors.json`
 * `route:/api/sync/load`). Read once per device, and again after a restore (`reset`, Q-590 (a)):
 * the one big read of Neon (W-182).
 */
import { getSession } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { ownerFromVerifiedSession } from "@lifeos/core/identity/owner";
import { readLoad } from "@lifeos/core/sync/load";

export async function GET(): Promise<Response> {
  const session = await getSession();
  if (!session) return new Response(null, { status: 401 });
  const load = await readLoad(await getDb(), ownerFromVerifiedSession(session.user.id));
  const gz = new Blob([JSON.stringify(load)])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  return new Response(await new Response(gz).arrayBuffer(), {
    headers: { "content-type": "application/gzip", "cache-control": "no-store" },
  });
}
