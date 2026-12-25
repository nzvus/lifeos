/**
 * A day's weather for the Oggi a device draws (`?giorno=2026-12-16`; W-237, ADR-0070): what the
 * server's own page draws, by the same function (`_server/weather.ts` `weatherOf`), for the
 * session's owner and the city of his settings. `null` when he set none, or none came. The device
 * keeps it by its day (`features/day/weather-kept.ts`): nothing is kept on the way.
 */
import { getSession } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { weatherOf } from "@/app/_server/weather";
import { readClock } from "@lifeos/core/day";
import { ownerFromVerifiedSession } from "@lifeos/core/identity/owner";
import { ISO_DAY } from "@lifeos/core/shapes";

export async function GET(request: Request): Promise<Response> {
  const session = await getSession();
  if (!session) return new Response(null, { status: 401 });
  const day = new URL(request.url).searchParams.get("giorno") ?? "";
  if (!ISO_DAY.test(day)) return new Response(null, { status: 400 });
  const known = await readClock(await getDb(), ownerFromVerifiedSession(session.user.id));
  return Response.json(await weatherOf(known, day, new Date()), {
    headers: { "cache-control": "no-store" },
  });
}
