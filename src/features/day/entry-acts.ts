/**
 * features/day/entry-acts.ts — a voce's own actions by its state. A previsto's one key is on its
 * rail (`railKey`; PAT-15, his 5 Dec W-137, W-138: no «Fatto · Salta» row, no «tile fantasma»): a
 * tick marks it fatto, a sessione's play starts or resumes it; not doing it is deleting it. No
 * «Ripristina» (a previsto never turns saltato by itself, Q-406 (a)); where a previsto comes from
 * waits for the first ritmo that writes a voce (Q-402 (a); `from-tag.ts` kept). Left in a row of
 * its own (`entryActs`), parked (Q-401): a logged voce whose box does all its old page did, the
 * page's «Ripeti nel Piano» (PL-44; Q-387 (a)).
 */
import type { BoxAct, PlanAction, RailKey } from "@lifeos/kit";
import { common } from "@/i18n/common";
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
  _onIntent: (s: Status) => void,
): BoxAct[] {
  const act = (label: string, aria: string, onClick: () => void): BoxAct => ({
    label,
    aria: entry.title + ": " + aria,
    onClick,
  });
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

/** Its nota as a key of the actions row, typed there (PAT-13 R9, Q-392 (a)); no save: no key. */
export function noteAct(
  text: string,
  save: ((note: string) => Promise<string | null>) | undefined,
): PlanAction[] {
  return save
    ? [{ key: "note", label: common.slots["note"]!, note: { text, save } }]
    : [];
}
