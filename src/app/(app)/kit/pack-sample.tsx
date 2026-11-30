"use client";
/** A marca's confezioni in the gallery (FD-01, OBJ-24): sized and priced, no price, no size, held. */
import { F, PackRow } from "@lifeos/kit";
import { food as foodWords } from "@/i18n/food";
import { common } from "@/i18n/common";

const save = () => Promise.resolve(null);
const acts = [
  { key: "archive", label: common.verbs.archive, run: () => {} },
  { key: "delete", label: common.verbs.delete, run: () => {}, danger: true },
];

export function PackSample() {
  return (
    <section
      className="k-section g2"
      id="confezioni"
      aria-label="Le confezioni di una marca"
    >
      <h2>Le confezioni di una marca</h2>
      <div className="k-box bands k-stack g2">
        <PackRow
          unit="g"
          words={foodWords.brands.facts.packRow}
          onAdd={save}
          items={[
            {
              key: "a",
              code: "20849054",
              size: 750,
              unit: "g",
              sizeShown: F.num(750, "g"),
              price: { value: 5, shown: F.num(5, "€") },
              perKg: F.num(6.67, "€") + "/kg",
              saveSize: save,
              savePrice: save,
              actions: acts,
            },
            {
              key: "b",
              size: 500,
              unit: "g",
              sizeShown: F.num(500, "g"),
              saveSize: save,
              savePrice: save,
              actions: acts,
            },
          ]}
        />
        <PackRow
          unit="g"
          words={foodWords.brands.facts.packRow}
          items={[
            {
              key: "c",
              code: "8001234567890",
              size: null,
              unit: "g",
              sizeShown: foodWords.brands.facts.pack,
              saveSize: save,
              savePrice: save,
              actions: acts,
            },
          ]}
        />
        <PackRow
          unit="g"
          words={foodWords.brands.facts.packRow}
          items={[
            {
              key: "d",
              code: "4056489123456",
              size: 200,
              unit: "g",
              sizeShown: F.num(200, "g"),
              price: { value: 1.29, shown: F.num(1.29, "€") },
              perKg: F.num(6.45, "€") + "/kg",
              saveSize: save,
              savePrice: save,
              actions: acts,
              acting: true,
            },
          ]}
        />
      </div>
    </section>
  );
}
