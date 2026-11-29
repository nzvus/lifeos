"use client";
/**
 * The dock in the gallery (PAT-99): a day with everything still to do, the passi's count held
 * (a field where it was), and a day with only the passi left.
 */
import { useState } from "react";
import { Dock, F, type DockChip } from "@lifeos/kit";

const none = () => {};
const INTAKES: DockChip[] = [
  {
    key: "c",
    of: { fam: "drink", kind: "coffee" },
    name: "Caffè Decaffeinato Soave Lungo",
    step: "1 capsula",
    aria: "Segna Caffè, 1 capsula",
    onTap: none,
  },
  {
    key: "k",
    of: { fam: "drink", kind: "supplement" },
    name: "Creatina",
    step: "3 g",
    aria: "Segna Creatina, 3 g",
    onTap: none,
  },
];
const WATER: DockChip = {
  key: "w",
  of: { fam: "drink", kind: "water" },
  name: "Acqua",
  step: "+250 ml",
  aria: "Aggiungi 250 ml di acqua",
  onTap: none,
};

export function DockSample() {
  const [count, setCount] = useState(4200);
  const passi = (open = false): DockChip => ({
    key: "p",
    of: { fam: "train", kind: "steps" },
    name: "Passi",
    value: F.num(count, ""),
    step: "+500",
    aria: "Passi " + count + ": aggiungi 500",
    onTap: () => setCount((n) => n + 500),
    whole: {
      value: count,
      save: async (n) => {
        setCount(Math.round(n));
        return null;
      },
    },
    open,
  });
  const edit = { label: "Modifica", onClick: none };
  return (
    // the gallery's last section, so no photo above it moves
    <section className="k-section g2" id="dock" aria-label="Il dock">
      <h2>Il dock</h2>
      <Dock label="Tutto da fare" chips={[...INTAKES, passi(), WATER]} edit={edit} />
      <Dock label="Il numero intero" chips={[passi(true), WATER]} edit={edit} />
      <Dock label="Resta solo il conto" chips={[passi()]} edit={edit} />
    </section>
  );
}
