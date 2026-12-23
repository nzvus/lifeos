"use client";
/**
 * Q-51 (a): a choice tile, shut and open (PAT-13 R5: its row turned into the choices); Q-319 (a): its
 * «cos'è» under the row (the app's words, `AboutWords` in the layout). PAT-13 R4, R6: a tile he
 * can change has the corner and changes on a tap («Gruppo», «Peso»).
 */
import { AboutTile, FactRow } from "@lifeos/kit";

const groups = [
  { value: "veg", label: "Verdura" },
  { value: "fruit", label: "Frutta" },
  { value: "nuts", label: "Frutta secca e semi" },
  // more than four, so its tap is the row of choices (W-124: four or fewer go to the next on a tap)
  { value: "grain", label: "Cereali" },
  { value: "dairy", label: "Latticini" },
];
const save = async () => null;
const yesNo = [
  { value: "true", label: "sì" },
  { value: "false", label: "no" },
];

export function ChoiceSample() {
  return (
    <div className="k-box food bands">
      <div className="k-stack g1">
        {[false, true].map((open) => (
          <FactRow
            key={open ? "open" : "shut"}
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
                  // shut, its row of choices says each one's words (Q-507 (C)): `edit.spec.ts` opens it
                  ...(open ? { open } : { of: "group" }),
                },
              },
              { key: "salt", label: "Sale", shown: "0 g" },
            ]}
          />
        ))}
        <AboutTile of="group:veg" title="Verdura" />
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
      </div>
    </div>
  );
}
