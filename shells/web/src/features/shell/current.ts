/**
 * Which addresses a link opens by the app's move and not by a page load (DT-62, change
 * 2026-12-13-send-changed task 6d): the current pages (PRD-55) — a day, an area's Library, «Come
 * valutiamo», the gym and its start. Each was tried moved to, its text equal to a fresh load. An
 * old page's link stays a page load until that page is redone: its forms take their first values
 * once, and nobody tried them moved to. A page redone adds its line here. Pure.
 *
 * `SAVES_TO_CURRENT` (W-250): the old forms whose save lands on a current page. A page load
 * empties the phone's memory of lists (ADR-0066), so a form opened by one made its save bring
 * Oggi whole, 701–774 KB; moved to, the memory stays and the save brings what changed. Each was
 * tried moved to, its text and its fields equal to a fresh load. Not from the form itself (the
 * same address with another day): React would keep its fields, so that one stays a page load.
 */
import { isHere } from "@lifeos/kit";

const CURRENT: readonly RegExp[] = [
  /^\/oggi(\/\d{4}-\d{2}-\d{2})?$/,
  /^\/(oggi|cibo|corpo)\/elenco$/, // the areas with shelves (`hasShelves`), and the bar's door
  /^\/oggi\/andamento\/come-valutiamo$/,
  /^\/corpo\/sessione\/[^/]+$/,
  /^\/palestra$/,
];
const SAVES_TO_CURRENT: readonly RegExp[] = [
  /^\/aggiungi\/(spesa|pasto|assunzione)$/,
  /^\/voce\/[^/]+$/,
  /^\/cibo\/pasto\/(?!nuovo$)[^/]+$/,
];

/**
 * A link to `to` on the page `here` is the app's move. Not to the page on screen itself: that
 * link starts it over (a search typed goes), or only scrolls to a `#`, both the browser's.
 */
export function linkMoves(to: string, here: string): boolean {
  if (isHere(to, here)) return false;
  const { pathname } = new URL(to, here);
  if (CURRENT.some((r) => r.test(pathname))) return true;
  if (pathname === new URL(here).pathname) return false;
  return SAVES_TO_CURRENT.some((r) => r.test(pathname));
}
