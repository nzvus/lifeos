"use client";
/**
 * Q-51 (a): a choice tile, shut and grown (PAT-13: the same tile, its choices inside it); a tile
 * only shown, grown with its «cos'è» (the app's words, `AboutWords` in the layout). PAT-13 R4, R6:
 * a tile he can change has the corner and changes on a tap («Gruppo», «Peso»).
 */
import { AboutTile, FactRow } from "@lifeos/kit";

const groups = [
  { value: "veg", label: "Verdura" },
  { value: "fruit", label: "Frutta" },
  { value: "nuts", label: "Frutta secca e semi" },
  // more than four, so its tap grows it (W-124: four or fewer go to the next on a tap)
  { value: "grain", label: "Cereali" },
  { value: "dairy", label: "Latticini" },
];
const save = async () => null;
/** A choice whose tile says a number: its name beside it (W-273 (5)). */
const novas = ["Non trasformato", "Da cucina", "Trasformato", "Ultra-trasformato"].map(
  (sub, i) => ({ value: String(i + 1), label: String(i + 1), sub }),
);
const yesNo = [
  { value: "true", label: "sì" },
  { value: "false", label: "no" },
];

/** «Gruppo», shut or drawn grown. */
const groupRow = (open: boolean) => (
  <FactRow
    label="Valori"
    facts={[
      { key: "nova", label: "NOVA", shown: "1" },
      {
        key: "group",
        label: "Gruppo",
        shown: "Verdura",
        choose: {
          value: "veg",
          options: groups,
          save,
          // shut, its choices say each one's words (Q-507 (C)): `edit.spec.ts` grows it
          ...(open ? { open } : { of: "group" }),
        },
      },
      { key: "salt", label: "Sale", shown: "0 g" },
    ]}
  />
);

export function ChoiceSample() {
  return (
    <div className="k-stack">
      {/* a box of its own: a tap here shuts a grown tile elsewhere, and its box with it */}
      <div className="k-box food bands">
        <div className="k-stack g1">{groupRow(false)}</div>
      </div>
      <div className="k-box food bands">
        <div className="k-stack g1">
          {groupRow(true)}
          <AboutTile of="group:veg" title="Verdura" />
          <FactRow
            label="Muscoli"
            facts={[
              { key: "a", label: "Muscolo", shown: "petto" },
              {
                key: "b",
                label: "Anche",
                shown: "tricipiti",
                about: { of: "muscle:triceps", title: "Tricipiti", open: true },
              },
            ]}
          />
          {/* W-125 A: a field's drawing behind its tile, its family's colour; «—» and «no» fainter;
            a yes/no changes on its tap (W-124) */}
          <FactRow
            label="Pesata"
            facts={[
              {
                key: "weightKg",
                label: "Peso",
                shown: "76,3 kg",
                edit: { value: 76.3, save },
                drawn: { glyph: { field: "weightKg" }, fam: "body" },
              },
              {
                key: "waistCm",
                label: "Vita",
                shown: "—",
                drawn: { glyph: { field: "waistCm" }, fam: "body", quiet: true },
              },
              {
                key: "fasted",
                label: "A digiuno",
                shown: "sì",
                choose: { value: "true", options: yesNo, save },
                drawn: { glyph: { field: "fasted" }, fam: "food" },
              },
              {
                key: "afterToilet",
                label: "Dopo il bagno",
                shown: "no",
                choose: { value: "false", options: yesNo, save },
                drawn: { glyph: { field: "afterToilet" }, fam: "water", quiet: true },
              },
            ]}
          />
          <FactRow
            label="Trasformazione"
            facts={[
              {
                key: "nova",
                label: "NOVA",
                shown: "3",
                choose: { value: "3", options: novas, of: "nova", save, open: true },
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
