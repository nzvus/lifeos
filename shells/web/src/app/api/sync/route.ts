/**
 * The sync route (DT-66, DT-30; ADR-0070 «Amended», Q-586 (a), Q-590 (a)): a device sends its
 * id, its mark and its outbox; the session's owner only (as `/api/tempi`), one call into
 * `core/sync`. The answer: what changed since the mark and what the batch stored, or `reset`
 * (load everything again, nothing stored). A refusal says why, by its code: `invalid` 400,
 * `not_owner` 403, `conflict` 409 (a change the database will not take, named by its id: sent
 * again it fails again, so the device must not resend it as it is). Each refusal is logged.
 * Any other failure throws (500): the database did not answer, so the device sends again later.
 */
import { getSession } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { ownerFromVerifiedSession } from "@lifeos/core/identity/owner";
import { sync } from "@lifeos/core/sync/batch";

const STATUS = { invalid: 400, not_owner: 403, conflict: 409 } as const;

export async function POST(request: Request): Promise<Response> {
  const session = await getSession();
  if (!session) return new Response(null, { status: 401 });
  const input: unknown = await request.json().catch(() => null);
  const got = await sync(await getDb(), ownerFromVerifiedSession(session.user.id), input);
  if (got.ok) return Response.json(got);
  console.error("[sync] refused:", got.refused, got.changeId ?? "", got.detail);
  return Response.json(got, { status: STATUS[got.refused] });
}
