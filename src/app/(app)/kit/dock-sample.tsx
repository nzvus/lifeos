"use client";
/**
 * The dock in the gallery (PAT-99): a day with everything still to do, the passi's count held
 * (a field where it was), a day with only the passi left, and the edit in place (Q-98 (a)):
 * the strip as its own edit, what is outside and the two steps above it.
 */
import { useState } from "react";
import { Dock, F, type DockChip, type DockEdit, type DockThing } from "@lifeos/kit";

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

const THINGS: DockThing[] = [
  {
    key: "c",
    of: { fam: "drink", kind: "coffee" },
    name: "Caffè Decaffeinato Soave Lungo",
  },
  { key: "k", of: { fam: "drink", kind: "supplement" }, name: "Creatina" },
  { key: "p", of: { fam: "train", kind: "steps" }, name: "Passi" },
  { key: "w", of: { fam: "drink", kind: "water" }, name: "Acqua" },
  {
    key: "m",
    of: { fam: "drink", kind: "supplement" },
    name: "Magnesio",
    step: "1 bustina",
  },
  {
    key: "d",
    of: { fam: "drink", kind: "supplement" },
    name: "Vitamina D",
    step: "1 goccia",
  },
];
const WORDS: DockEdit["words"] = {
  inside: "Nel dock",
  outside: "Fuori dal dock",
  steps: "A ogni tocco",
  back: (name) => "Sposta " + name + " un posto prima",
  out: (name) => "Togli " + name,
  put: (name) => "Metti " + name,
};

/** The edit as the gallery holds it: a row, two steps, every tap working. */
function useEdit(open: boolean): DockEdit {
  const [on, setOn] = useState(open);
  const [row, setRow] = useState(["c", "k", "p", "w"]);
  const [steps, setSteps] = useState(500);
  const [ml, setMl] = useState(250);
  const by = (key: string) => THINGS.find((t) => t.key === key)!;
  return {
    label: "Modifica",
    done: "Fatto",
    on,
    onToggle: () => setOn(!on),
    inside: row.map(by),
    outside: THINGS.filter((t) => !row.includes(t.key)),
    steps: [
      ...(row.includes("p")
        ? [
            {
              key: "p",
              label: "Passi a tocco",
              shown: "+" + F.num(steps, ""),
              ...(steps > 100
                ? { less: { aria: "Meno 100", onClick: () => setSteps(steps - 100) } }
                : {}),
              ...(steps < 5000
                ? { more: { aria: "Più 100", onClick: () => setSteps(steps + 100) } }
                : {}),
            },
          ]
        : []),
      ...(row.includes("w")
        ? [
            {
              key: "w",
              label: "Acqua a tocco",
              shown: "+" + F.num(ml, "ml"),
              ...(ml > 250
                ? { less: { aria: "Meno 250", onClick: () => setMl(250) } }
                : {}),
              ...(ml < 500
                ? { more: { aria: "Più 250", onClick: () => setMl(500) } }
                : {}),
            },
          ]
        : []),
    ],
    onBack: (key) => {
      const i = row.indexOf(key);
      if (i > 0)
        setRow([...row.slice(0, i - 1), row[i]!, row[i - 1]!, ...row.slice(i + 1)]);
    },
    onOut: (key) => setRow(row.filter((k) => k !== key)),
    onPut: (key) => setRow([...row, key]),
    words: WORDS,
  };
}

export function DockSample() {
  const [count, setCount] = useState(4200);
  const edit = useEdit(false);
  const open = useEdit(true);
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
  return (
    // the gallery's last section, so no photo above it moves
    <section className="k-section g2" id="dock" aria-label="Il dock">
      <h2>Il dock</h2>
      <Dock label="Tutto da fare" chips={[...INTAKES, passi(), WATER]} edit={edit} />
      <Dock label="Il numero intero" chips={[passi(true), WATER]} edit={edit} />
      <Dock label="Resta solo il conto" chips={[passi()]} edit={edit} />
      <Dock
        label="La modifica, sul posto"
        chips={[...INTAKES, passi(), WATER]}
        edit={open}
      />
    </section>
  );
}
