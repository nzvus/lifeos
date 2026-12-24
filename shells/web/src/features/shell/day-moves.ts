/**
 * A move to a day where the device draws it (W-237 A2, the switch's level «oggi»): on Oggi's own
 * page the day is asked of the device and drawn in place, no page asked of the server; from any
 * other page the router opens the page kept on the device (`/locale`), the day after its `#`, and
 * that page puts the day's own address back. Never a page load (DT-62), so the worker stays open.
 * At the other levels nothing here acts: the app's move is the router's.
 */
import { dayReady, localLevel } from "@lifeos/app/device/start";
import { shellHere } from "@lifeos/app/device/shell";
import { isHere } from "@lifeos/kit";

/** The page the device keeps (`(device)/locale`). */
export const KEPT_PAGE = "/locale";
const DAY = /^\/oggi(?:\/(\d{4}-\d{2}-\d{2}))?$/;

export type DayAddress = { day: string | null; openType: string | undefined };

/** The day an address names, when the device may draw it; null: another page, or the server's. */
export function dayAt(to: string, here: string): DayAddress | null {
  const url = new URL(to, here);
  const m = url.origin === new URL(here).origin ? DAY.exec(url.pathname) : null;
  // `fatto`, `previsto`: just written on the server, which has it first
  const others = [...url.searchParams.keys()].some((k) => k !== "apri" && k !== "via");
  if (!m || others) return null;
  return { day: m[1] ?? null, openType: url.searchParams.get("apri") ?? undefined };
}

/** The same day by the server: the service worker lets it through (`via`). */
export function serverWay(to: string, here: string): string {
  const url = new URL(to, here);
  url.searchParams.set("via", "server");
  return url.pathname + url.search;
}

let taker: ((to: string) => boolean) | null = null;
/** Oggi's page on the device takes every move while it is on screen; answers its end. */
export function takeMoves(take: (to: string) => boolean): () => void {
  taker = take;
  return () => {
    if (taker === take) taker = null;
  };
}

/** Whether a link not of the app's own moves is taken too: Oggi on the device, no network. */
export const takesAll = (to: string) =>
  taker !== null && !navigator.onLine && !isHere(to, window.location.href);

/** When a move to the kept page began, by `performance.now()`; null: the page was loaded. */
let began: number | null = null;
export function arrival(): number | null {
  const from = began;
  began = null;
  return from;
}

/** Where the router goes for `to`: `to` itself, the page kept on the device, or nowhere (taken). */
export function routeFor(to: string): string | null {
  if (taker?.(to)) return null;
  if (taker || localLevel() !== "oggi" || !shellHere() || !dayReady()) return to;
  if (!dayAt(to, window.location.href)) return to;
  began = performance.now();
  return KEPT_PAGE + "#" + to;
}
