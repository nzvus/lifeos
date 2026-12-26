/**
 * A routine or an exercise started from the add of the device's day, with the network up (W-237):
 * its session is trained on the gym's page, which is the server's, so the server makes it
 * (`/api/palestra`) and that page opens; the device takes it when the day is drawn here again.
 * As the add's `start`: null when it goes, else why not.
 */
import { add } from "@/i18n/add";
import { common } from "@/i18n/common";

export async function startHere(
  key: string,
  go: (to: string) => void,
  made?: string,
): Promise<string | null> {
  try {
    const r = await fetch("/api/palestra", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key, made }),
    });
    if (!r.ok) return common.net.none;
    const { session } = (await r.json()) as { session: string | null };
    if (!session) return add.inPlace.startGone;
    go("/corpo/sessione/" + session);
    return null;
  } catch {
    return common.net.none;
  }
}
