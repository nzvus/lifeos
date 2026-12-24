/**
 * features/day/entry-acts.ts — an entry's own actions by its state. A planned's one key is on its
 * rail (`railKey`; PAT-15, his 5 Dec W-137, W-138: no «Fatto · Salta» row, no «tile fantasma»): a
 * tick marks it done, a session's play starts or resumes it; not doing it is deleting it. No
 * «Ripristina» (a planned never turns skipped by itself, Q-406 (a)); where a planned comes from
 * waits for the first ritmo that writes an entry (Q-402 (a); `from-tag.ts` kept). No row of keys
 * of its own in any state: «Ripeti nel Piano» is gone (his W-164, 11 Dec, over Q-401's park).
 */
import type { PlanAction, RailKey } from "@lifeos/kit";
import { actionsOf } from "@lifeos/core/verbs/table";
import { common } from "@/i18n/common";
import { food } from "@/i18n/food";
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

/**
 * A planned's key on its rail, and what a slide to the right does (PAT-15): null when not planned.
 * `go`: the app's move (`useGo`, DT-62), given by the row: the gym opens with no page load.
 */
export function railKey(
  entry: Acting,
  status: Status,
  onIntent: (s: Status) => void,
  go: (to: string) => void,
): (RailKey & { word: string }) | null {
  if (status !== "planned") return null;
  const { href } = entry;
  if ((entry.running || entry.session) && href) {
    const word = entry.running ? "Riprendi" : "Inizia";
    return {
      mark: "play",
      word,
      label: entry.running ? "riprendi in palestra" : "inizia in palestra",
      onClick: () => go(href),
    };
  }
  return {
    mark: "tick",
    word: "Fatto",
    label: "segna fatto",
    onClick: () => onIntent("done"),
  };
}

/** Its note as a key of the actions row, typed there (PAT-13 R9, Q-392 (a)); no save: no key. */
export function noteAct(
  text: string,
  save: ((note: string) => Promise<string | null>) | undefined,
): PlanAction[] {
  return save
    ? [{ key: "note", label: common.slots["note"]!, note: { text, save } }]
    : [];
}

/**
 * «Nell'Elenco» (W-56, Q-263 (a)): the Elenco's own icon in the actions row (PAT-101: «salva come
 * pasto»; W-207: never a word key),
 * on a type the verbs' table gives the action, never a type named here (MOD-02).
 */
export function libraryAct(
  type: string | undefined,
  onClick: (() => void) | undefined,
): PlanAction[] {
  return onClick && type && actionsOf(type).some((r) => r.action === "toLibrary")
    ? [{ key: "toLibrary", label: food.library.key, icon: "library", onClick }]
    : [];
}
