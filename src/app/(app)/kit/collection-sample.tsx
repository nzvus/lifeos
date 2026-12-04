"use client";
/**
 * The collection in the gallery (PAT-110): the head, one band (the types, a thin line, the sort
 * keys, «Uso ↓» on), then 12 rows — ten, then «+2»; a long name at 320; the first row a
 * preferito (its star), the tenth a disusato (dimmed): a row's two marks (Q-314 (a)). Another shows the
 * preset «Adesso» with a tap per row (the add), two chips on (one type, «In casa»).
 */
import { Box, Collection, type BoxEntry, type CollectionItem } from "@lifeos/kit";

const WORDS = {
  search: "Cerca tra 12 cose",
  add: "Nuovo cibo",
  name: "Nome del nuovo",
  rows: "Cibi",
  none: "Nessun risultato con queste parole.",
};
const CHIPS = [
  { key: "food", label: "Cibi", group: "type" },
  { key: "recipe", label: "Pasti salvati", group: "type" },
  { key: "home", label: "In casa" },
];
const SORTS = [
  { key: "use", label: "Uso" },
  { key: "voto", label: "Voto" },
  { key: "kcal", label: "Kcal" },
  { key: "name", label: "Nome" },
];
const THINGS: [string, string, number, number, string[]][] = [
  ["Porridge proteico", "recipe", 41, 533, ["home"]],
  ["Pane di segale integrale a lievitazione naturale", "food", 30, 259, ["home"]],
  ["Yogurt greco 0 %", "food", 28, 57, ["home"]],
  ["Petto di pollo", "food", 22, 110, []],
  ["Riso basmati", "food", 19, 350, ["home"]],
  ["Banana", "food", 17, 89, []],
  ["Pasta al pomodoro", "recipe", 14, 480, []],
  ["Uova", "food", 12, 143, ["home"]],
  ["Olio extravergine", "food", 11, 884, ["home"]],
  ["Broccoli", "food", 9, 34, []],
  ["Salmone", "food", 6, 208, []],
  ["Insalata di farro", "recipe", 3, 410, []],
];
const ROWS: CollectionItem[] = THINGS.map(([name, type, uses, kcal, chips], i) => {
  const entry: BoxEntry = {
    fam: "food",
    of: { kind: "meal" },
    title: name,
    value: kcal + " kcal",
    ...(i === 0
      ? { mark: "fav" as const, markLabel: "preferito" }
      : i === 9
        ? { mark: "away" as const, markLabel: "disusato" }
        : {}),
  };
  return {
    id: String(i),
    name,
    type,
    chips,
    uses,
    near: (i * 7) % 5,
    days: uses,
    values: { kcal },
    node: <Box entry={entry} density="row" rail={false} />,
  };
});
const noop = () => {};

export function CollectionSection() {
  return (
    <section className="k-section g2" id="collezione" aria-label="Un elenco di cose">
      <h2>Un elenco di cose (PAT-110)</h2>
      <Collection
        rows={ROWS}
        chips={CHIPS}
        sorts={SORTS}
        preset={{ sort: "use" }}
        onMake={async () => null}
        words={WORDS}
      />
      <Collection
        rows={ROWS}
        chips={CHIPS}
        sorts={[{ key: "adesso", label: "Adesso" }, ...SORTS]}
        preset={{ sort: "adesso", chips: ["recipe", "home"] }}
        onPick={noop}
        words={WORDS}
      />
    </section>
  );
}
