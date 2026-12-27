"use client";
/**
 * A food's brands and, one level down, the packs of the brand picked (PAT-103, W-40): each
 * confezione its size's tile, which picks, and its price a tile of its own beside it — the
 * corner of a fact he can change, a tap opens its field (Q-437 (a), PAT-13 R4); one with no
 * price yet says so. Under them the same two rows with one tile held: its field and its bin in
 * one frame (Q-463 (M1), Q-461 (A)). Last, a meal's € tile on: each ingredient's cost right under
 * it as fact tiles, the dearest first, one frame (PAT-13 «an open piece», Q-469 (S)).
 */
import { useState } from "react";
import { SmallFacts, VariantRow } from "@lifeos/kit";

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
    none: "— €",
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
            {
              key: "coop",
              label: "Coop Vivi Verde",
              tint: "oklch(0.8 0.1 30)",
              onRename: save,
            },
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
      {/* held (Q-463 (M1)): a brand's name and its bin, a confezione's grams, price and bin */}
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
              open: true,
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
              open: true,
            },
          ]}
          on="800"
          onPick={() => {}}
          words={{ row: "Confezioni, una tenuta", add: "+ Confezione", name: "Grammi" }}
          kind="packs"
        />
        <SmallFacts
          facts={[
            {
              key: "price",
              draw: { kind: "none" },
              glyph: { fam: "money" },
              v: "≈ 1,70 €",
              w: "",
              parts: [127, 8, 5, 8, 11, 15],
              own: [
                { label: "Macinato misto di suino e bovino", shown: "1,27 €" },
                { label: "Salsa di pomodoro", shown: "0,08 €" },
                { label: "Teriyaki", shown: "0,05 €" },
                { label: "Cipolla", shown: "0,08 €" },
                { label: "Brodo", shown: "0,11 €" },
                { label: "Carote", shown: "0,15 €" },
              ],
              press: { on: true, set: () => {} },
            },
          ]}
        />
      </div>
    </div>
  );
}
