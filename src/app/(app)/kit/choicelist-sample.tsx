"use client";
/**
 * The kit's own drop-down in the gallery (PAT-111): a riga's marca held, its 12 marche open under
 * it — the search at the head, the current one marked, ten then «+3» («Nessuna marca» first); a
 * short choice (3) with no search. A long name at 320.
 */
import { ChoiceList } from "@lifeos/kit";

const MARCHE = [
  ["esselunga", "Esselunga", "1,29 €"],
  ["barilla", "Barilla", "1,49 €"],
  ["dececco", "De Cecco", "1,89 €"],
  ["rummo", "Rummo lenta lavorazione", "1,99 €"],
  ["garofalo", "Garofalo", "1,79 €"],
  ["voiello", "Voiello", "2,10 €"],
  ["divella", "Divella", "0,99 €"],
  ["lamolisana", "La Molisana", "1,39 €"],
  ["felicetti", "Felicetti monograno Matt", "2,90 €"],
  ["coop", "Coop", "0,89 €"],
  ["conad", "Conad", "0,85 €"],
  ["granoro", "Granoro", "1,19 €"],
].map(([value, label, sub]) => ({ value: value!, label: label!, sub: sub! }));
const GROUPS = [
  { value: "a", label: "Verdure" },
  { value: "b", label: "Cereali e derivati" },
  { value: "c", label: "Frutta" },
];
const noop = () => {};
const saved = async () => null;

export function ChoiceListSection() {
  return (
    <section className="k-section g2" id="tendina" aria-label="La tendina dell'app">
      <h2>La tendina dell&apos;app (PAT-111)</h2>
      <ChoiceList
        label="Marca"
        value="rummo"
        options={MARCHE}
        none="Nessuna marca"
        save={saved}
        onShut={noop}
      />
      <ChoiceList label="Gruppo" value="b" options={GROUPS} save={saved} onShut={noop} />
    </section>
  );
}
