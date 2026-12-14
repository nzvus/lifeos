"use client";
/**
 * The add tile in the gallery (PAT-109): shut, a «+»; open, the head, the type chips and the
 * results, each its own closed box, in «Adesso» order; a long name at 320.
 */
import { AddTile, ShutBox, type AddResult, type BoxEntry } from "@lifeos/kit";

const WORDS = {
  add: "Aggiungi",
  search: "Cerca tra 5 cose",
  name: "Nome del nuovo",
  close: "Chiudi",
  none: "Nessun risultato con queste parole.",
};
const TYPES = [
  { key: "intake", label: "Assunzioni" },
  { key: "recipe", label: "Pasti salvati" },
  { key: "food", label: "Cibi" },
  { key: "kind", label: "Misure" },
];
const ENTRIES: [string, string, BoxEntry][] = [
  [
    "1",
    "intake",
    { fam: "food", of: { kind: "intake" }, title: "Creatina", value: "3,4 g" },
  ],
  [
    "2",
    "recipe",
    { fam: "food", of: { kind: "meal" }, title: "Porridge proteico", value: "533 kcal" },
  ],
  ["3", "kind", { fam: "drink", of: { kind: "water" }, title: "Acqua", value: "250 ml" }],
  [
    "4",
    "food",
    {
      fam: "food",
      of: { kind: "meal" },
      title: "Pane di segale integrale a lievitazione naturale",
      value: "60 g",
    },
  ],
  [
    "5",
    "kind",
    { fam: "body", of: { kind: "weigh_in" }, title: "Peso", value: "74,6 kg" },
  ],
];
const RESULTS: AddResult[] = ENTRIES.map(([id, type, entry]) => ({
  id,
  type,
  name: entry.title,
  // the add's row is the Library's shut row (PAT-110 the rows): the kit's one `ShutBox`
  node: <ShutBox entry={entry} />,
}));
const noop = () => {};

export function AddTileSection() {
  return (
    <section className="k-section g2" id="aggiungi-tile" aria-label="La tile di aggiunta">
      <h2>La tile di aggiunta (PAT-109)</h2>
      <AddTile results={RESULTS} types={TYPES} onPick={noop} words={WORDS} />
      <AddTile
        results={RESULTS}
        types={TYPES}
        onPick={noop}
        onMake={async () => null}
        words={WORDS}
        defaultOpen
      />
    </section>
  );
}
