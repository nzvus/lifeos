/**
 * features/day/entry-acts.ts — a voce's own actions by its state. A previsto's one key is on its
 * rail (`railKey`; PAT-15, his 5 Dec W-137, W-138: no «Fatto · Salta» row, no «tile fantasma»): a
 * tick marks it fatto, a sessione's play starts or resumes it; not doing it is deleting it. In
 * its box's action row (`entryActs`), until their own round (Q-399 (a)): where a previsto comes
 * from (PAT-97, Q-180 (a)); a saltato «Ripristina»; a logged voce whose box does all its old page
 * did, the page's «Ripeti nel Piano» (PL-44; Q-387 (a): its doors move into the box).
 */
import type { BoxAct, RailKey } from "@lifeos/kit";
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
  const origin =
    status === "planned" && entry.origin
      ? [act(entry.origin.t, entry.origin.t, go(entry.origin.href))]
      : [];
  if (status === "planned") return origin;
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

/** A previsto's key on its rail, and what a slide to the right does (PAT-15): null when not previsto. */
export function railKey(
  entry: Acting,
  status: Status,
  onIntent: (s: Status) => void,
): (RailKey & { word: string }) | null {
  if (status !== "planned") return null;
  if ((entry.running || entry.session) && entry.href) {
    const word = entry.running ? "Riprendi" : "Inizia";
    return {
      mark: "play",
      word,
      label: entry.running ? "riprendi in palestra" : "inizia in palestra",
      onClick: go(entry.href),
    };
  }
  return {
    mark: "tick",
    word: "Fatto",
    label: "segna fatto",
    onClick: () => onIntent("done"),
  };
}
