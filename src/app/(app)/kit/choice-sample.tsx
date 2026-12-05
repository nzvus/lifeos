"use client";
/**
 * Q-51 (a): a choice tile, shut and held (the drop-down where its value was); Q-319 (a): tapped,
 * its «cos'è» under the row (the app's words, `AboutWords` in the layout).
 */
import { AboutTile, FactRow } from "@lifeos/kit";

const groups = [
  { value: "veg", label: "Verdura" },
  { value: "fruit", label: "Frutta" },
  { value: "nuts", label: "Frutta secca e semi" },
  // more than four, so its hold is the drop-down (W-124: four or fewer change on a tap)
  { value: "grain", label: "Cereali" },
  { value: "dairy", label: "Latticini" },
];
const save = async () => null;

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
                  ...(open ? { open } : {}),
                },
              },
              { key: "salt", label: "Sale", shown: "0 g" },
            ]}
          />
        ))}
        <AboutTile of="group:veg" title="Verdura" />
      </div>
    </div>
  );
}
