/**
 * features/day/entry-acts.ts — a voce's own actions, first in its box's action row, by its state:
 * where a previsto comes from (PAT-97, Q-180 (a)); a sessione «Riprendi» or «Inizia»; a previsto
 * «Fatto» and «Salta»; a saltato «Ripristina»; a logged voce whose box does all its old page did,
 * the page's «Ripeti nel Piano» (PL-44; Q-387 (a): its doors move into the box).
 */
import type { BoxAct } from "@lifeos/kit";
import { plan } from "@/i18n/plan";
import type { Details } from "./details";
import type { Status } from "./filter";

type Acting = {
  id?: string;
  title: string;
  href?: string;
  running?: boolean;
  session?: boolean;
  origin?: { t: string; href: string } | null;
  details?: Details | null;
};

const go = (href: string) => () => window.location.assign(href);

export function entryActs(
  entry: Acting,
  status: Status,
  onIntent: (s: Status) => void,
): BoxAct[] {
  const act = (label: string, aria: string, onClick: () => void): BoxAct => ({
    label,
    aria: entry.title + ": " + aria,
    onClick,
  });
  const skip = act("Salta", "salta", () => onIntent("skipped"));
  const origin =
    status === "planned" && entry.origin
      ? [act(entry.origin.t, entry.origin.t, go(entry.origin.href))]
      : [];
  if (status === "planned" && entry.running && entry.href)
    return [...origin, act("Riprendi", "riprendi in palestra", go(entry.href))];
  if (status === "planned" && entry.session && entry.href)
    return [...origin, act("Inizia", "inizia in palestra", go(entry.href)), skip];
  if (status === "planned")
    return [...origin, act("Fatto", "segna fatto", () => onIntent("done")), skip];
  if (status === "skipped")
    return [act("Ripristina", "rimetti tra i previsti", () => onIntent("planned"))];
  if (status === "done" && !entry.href && entry.details?.inPlace && entry.id)
    return [
      act(
        plan.block.repeat,
        plan.block.repeat,
        go("/oggi/blocco/nuovo?voce=" + entry.id),
      ),
    ];
  return [];
}
