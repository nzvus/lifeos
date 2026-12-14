/**
 * The waits his phone timed, sent by beacon as the page hides (Q-502 (a), ADR-0067, DT-64):
 * checked and written for the session's owner only. Always a short answer: a beacon reads none,
 * and a table not there yet (the code live before «migrate v2») loses a batch, never a page.
 */
import { getSession } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { ownerFromVerifiedSession } from "@lifeos/core/identity/owner";
import { parseTimings, recordTimings } from "@lifeos/core/measures/timings";

export async function POST(request: Request): Promise<Response> {
  const session = await getSession();
  if (!session) return new Response(null, { status: 401 });
  const list = parseTimings(await request.json().catch(() => null));
  try {
    await recordTimings(await getDb(), ownerFromVerifiedSession(session.user.id), list);
  } catch (e) {
    console.error("[tempi] not written:", (e as Error).message);
  }
  return new Response(null, { status: 204 });
}
