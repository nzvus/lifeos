/**
 * The pausa's push (W-132, Q-555 (a); gym proposal «Round 21»): what the phone and the server share.
 * The VAPID public key is public by design (the phone subscribes with it); its private half is the
 * Vercel variable `VAPID_PRIVATE_KEY`. Pure: no browser, no server.
 */
export const PUSH_PUBLIC_KEY =
  "BDLKKTSc28CO1RRBh_oyBWrpdlHuzPQeJpzRf37P90zm_nqVWjA3ZAHugPTJesl7RAObzMG2j4EGa_imN2ICvjA";

/** The longest wait the route sleeps (its function runs 300 s at most). */
export const MAX_WAIT_MS = 290_000;

/** The push services a phone's subscription may point at: the route posts to no other host. */
const HOSTS = [
  /^fcm\.googleapis\.com$/,
  /\.push\.services\.mozilla\.com$/,
  /^web\.push\.apple\.com$/,
  /\.notify\.windows\.com$/,
];

export type PausaPush = {
  sub: { endpoint: string; keys: { p256dh: string; auth: string } };
  /** How long until the pausa ends, counted by the phone. */
  inMs: number;
  /** The pausa's end on the phone's clock: its name, matched by the service worker. */
  endAt: number;
};

const str = (x: unknown): x is string =>
  typeof x === "string" && x.length > 0 && x.length < 600;

/** The request checked; null when anything is off (a wrong host, a wait out of range). */
export function parsePausa(body: unknown): PausaPush | null {
  const b = body as Partial<PausaPush> | null;
  const s = b?.sub;
  if (!s || !str(s.endpoint) || !str(s.keys?.p256dh) || !str(s.keys?.auth)) return null;
  let host: string;
  try {
    const u = new URL(s.endpoint);
    if (u.protocol !== "https:") return null;
    host = u.hostname;
  } catch {
    return null;
  }
  if (!HOSTS.some((h) => h.test(host))) return null;
  const { inMs, endAt } = b as PausaPush;
  if (!Number.isFinite(inMs) || inMs < 0 || inMs > MAX_WAIT_MS) return null;
  if (!Number.isFinite(endAt)) return null;
  return {
    sub: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } },
    inMs: Math.round(inMs),
    endAt,
  };
}
