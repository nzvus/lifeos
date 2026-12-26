/**
 * A session started from the add of the Oggi a device draws (W-237, ADR-0070): what the action
 * `startThing` does, for the session's owner, by the same function. A route and not the action,
 * because the kept page may be of an older build than the server, and an action's name changes with
 * each build. The answer names the session, or null: that routine or exercise is gone.
 */
import { revalidatePath } from "next/cache";
import { startByKey } from "@/app/(app)/palestra/start-thing";
import { getSession } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { readClock } from "@lifeos/core/day";
import { logicalDay } from "@lifeos/core/engines/time";
import { ownerFromVerifiedSession } from "@lifeos/core/identity/owner";

export async function POST(request: Request): Promise<Response> {
  const signedIn = await getSession();
  if (!signedIn) return new Response(null, { status: 401 });
  const input = (await request.json().catch(() => null)) as {
    key?: unknown;
    made?: unknown;
  } | null;
  if (typeof input?.key !== "string") return new Response(null, { status: 400 });
  const owner = ownerFromVerifiedSession(signedIn.user.id);
  const db = await getDb();
  const { clock } = await readClock(db, owner);
  const now = new Date();
  const today = logicalDay(now, clock);
  const session = await startByKey(db, owner, today, now, input.key, input.made);
  if (session) revalidatePath("/", "layout");
  return Response.json({ session });
}
