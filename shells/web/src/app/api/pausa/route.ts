/**
 * The pausa's end as a push (W-132, Q-555 (a); gym proposal «Round 21»): the phone sends its
 * subscription and the wait; the answer is at once, and after it the function waits and sends one
 * push. Nothing is stored. Without `VAPID_PRIVATE_KEY` it does nothing (the end is told on return).
 */
import { after } from "next/server";
import webpush from "web-push";
import { getSession } from "@/app/_server/owner";
import { parsePausa, PUSH_PUBLIC_KEY } from "@/features/training/push-key";

export const maxDuration = 300;

/** Who sends (VAPID's contact): the app's own address. */
const SUBJECT = "https://lifeos-8ezd.vercel.app";

export async function POST(request: Request): Promise<Response> {
  const session = await getSession();
  if (!session) return new Response(null, { status: 401 });
  const p = parsePausa(await request.json().catch(() => null));
  if (!p) return new Response(null, { status: 400 });
  const key = process.env["VAPID_PRIVATE_KEY"];
  if (!key) return new Response(null, { status: 204 });
  after(async () => {
    await new Promise((r) => setTimeout(r, p.inMs));
    try {
      await webpush.sendNotification(p.sub, JSON.stringify({ endAt: p.endAt }), {
        TTL: 60,
        urgency: "high",
        vapidDetails: { subject: SUBJECT, publicKey: PUSH_PUBLIC_KEY, privateKey: key },
      });
    } catch (e) {
      console.error("[pausa] push not sent:", (e as Error).message);
    }
  });
  return new Response(null, { status: 204 });
}
