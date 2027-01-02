/**
 * A list a page hands to the phone, less what the phone holds (ADR-0066, DT-62; `core/held.ts`).
 * Only a request of the app's own script (a tap's answer, a move between pages) may get less
 * than the whole: a page load has no memory yet, whatever its cookie says. The browser itself
 * says which it is (`Sec-Fetch-Dest`: «document» for a page load, «empty» for a script's
 * request; Next hides its own headers from a page). A page load that the service worker lets
 * through (`sw.js`) says «empty» too, and only `Sec-Fetch-Mode` still says «navigate»: taken for a
 * script's, it brought less than the whole and the page loaded twice (W-237 (8)). No such header — an old browser, a tool —
 * and the answer is whole: slower, never wrong.
 */
import { cookies, headers } from "next/headers";
import { HELD_COOKIE } from "@lifeos/kit";
import { onePerProcess } from "@lifeos/core/db/one";
import { heldMarks, heldMemory, holdList, type Held } from "@lifeos/core/held";

/** One a process: a list sent by one bundle's page is known to the other's (core/db/one.ts). */
const memory = onePerProcess("held", heldMemory);

export async function held<T>(list: readonly T[]): Promise<Held<T>> {
  const from = await headers();
  const flight =
    from.get("sec-fetch-dest") === "empty" && from.get("sec-fetch-mode") !== "navigate";
  const has = flight
    ? heldMarks((await cookies()).get(HELD_COOKIE)?.value)
    : new Set<string>();
  return holdList(list, { flight, has }, memory);
}
