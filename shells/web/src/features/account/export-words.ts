/**
 * A table of `core/account/csv.ts` in the app's words (W-160): its columns, the cells the database
 * keeps as a code, a kind's name and its things. The sheet and the text say the same. Pure.
 */
import type { KindTable, KindThing } from "@lifeos/core/account/csv";
import { CHOICES, FIELDS, MEAL_ROLE_WORDS, NAMES } from "@/features/day/words";
import { exported as W } from "@/i18n/export";

/** A column in words; a field of the person's own kind keeps its key. */
const column = (key: string) => W.columns[key] ?? FIELDS[key] ?? key;

const CELLS = new Map<string, Record<string, string>>([
  ["stato", W.states],
  ["exerciseStatus", W.states],
  ["side", W.sides],
  ["loadEntry", W.loads],
  ["pasto", MEAL_ROLE_WORDS],
]);
const cellWords = (key: string) => CELLS.get(key) ?? CHOICES[key] ?? {};

export function inWords(t: Pick<KindTable, "header" | "rows">) {
  const words = t.header.map(cellWords);
  return {
    header: t.header.map(column),
    rows: t.rows.map((r) => r.map((v, i) => words[i]![v] ?? v)),
  };
}

export const kindWord = (kind: string) => NAMES[kind] ?? kind;

/** The list «Solo» offers: a scheda and a saved pasto say what they are, first and by name. */
export function thingOptions(things: readonly KindThing[]) {
  const said = things.map((t) => ({
    value: t.id,
    what: W.catalogs[t.catalog] ?? "",
    name: t.name,
  }));
  return said
    .sort(
      (a, b) =>
        Number(b.what !== "") - Number(a.what !== "") ||
        a.what.localeCompare(b.what, "it") ||
        a.name.localeCompare(b.name, "it"),
    )
    .map(({ value, what, name }) => ({
      value,
      label: what ? what + " · " + name : name,
    }));
}
