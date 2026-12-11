"use client";
/**
 * A cibo's marche and, one level down, the confezioni of the marca picked (PAT-103, W-40): each
 * confezione its size's tile, which picks, and its price a tile of its own beside it — the
 * corner of a fact he can change, a tap opens its field (Q-437 (a), PAT-13 R4); one with no
 * price yet says so. Under them the same two rows with one tile held: its field and its bin in
 * one frame (Q-463 (M1), Q-461 (A)).
 */
import { useState } from "react";
import { VariantRow } from "@lifeos/kit";

const save = async () => null;
const pack = (key: string, label: string, eur: number | null) => ({
  key,
  label,
  tint: "oklch(0.88 0.06 200)",
  ...(eur !== null ? { meta: eur.toFixed(2).replace(".", ",") + " €" } : {}),
  edit: {
    value: eur ?? 0,
    digits: 2,
    label: "Prezzo " + label,
    save,
    own: { none: "— €" },
  },
});

export function PacksSample() {
  const [brand, setBrand] = useState("lidl");
  const [on, setOn] = useState<string | undefined>("800");
  return (
    <div className="k-box food bands">
      <div className="k-stack g1">
        <VariantRow
          items={[
            { key: "lidl", label: "Lidl", tint: "oklch(0.8 0.1 200)", onRename: save },
            { key: "coop", label: "Coop", tint: "oklch(0.8 0.1 30)", onRename: save },
          ]}
          on={brand}
          onPick={setBrand}
          onAdd={save}
          words={{ row: "Marche", add: "+ Marca", name: "Nome della marca" }}
        />
        <VariantRow
          items={[pack("800", "800 g", 1.36), pack("1250", "1.250 g", null)]}
          on={on}
          onPick={(k) => setOn(k === on ? undefined : k)}
          onAdd={save}
          words={{ row: "Confezioni", add: "+ Confezione", name: "Grammi" }}
          kind="packs"
        />
      </div>
      {/* held (Q-463 (M1)): a marca's name and its bin, a confezione's grams, price and bin */}
      <div className="k-stack g1">
        <VariantRow
          items={[
            { key: "lidl", label: "Lidl", tint: "oklch(0.8 0.1 200)", onRename: save },
            {
              key: "coop",
              label: "Coop",
              tint: "oklch(0.8 0.1 30)",
              onRename: save,
              onRemove: () => {},
              held: true,
            },
          ]}
          on="lidl"
          onPick={() => {}}
          words={{ row: "Marche, una tenuta", add: "+ Marca", name: "Nome della marca" }}
        />
        <VariantRow
          items={[
            pack("800", "800 g", 1.36),
            {
              ...pack("1250", "1.250 g", 1.19),
              size: { value: 1250, label: "Grammi", save },
              onRemove: () => {},
              held: true,
            },
          ]}
          on="800"
          onPick={() => {}}
          words={{ row: "Confezioni, una tenuta", add: "+ Confezione", name: "Grammi" }}
          kind="packs"
        />
      </div>
    </div>
  );
}
