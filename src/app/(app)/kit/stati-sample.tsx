"use client";
/**
 * The stati tiles in the gallery (stato §26–§30; his 4 Dec «uniformali»): a riga's row as on
 * Patate — Sbucciato and Lessato on, the cotture off, In frigo filled in the fibre's colour,
 * Scaldato after it — a pasto's keeping row, the same with nothing cooked (dimmed, Q-343 (a)),
 * and the cibo's own box (a lens, in a box's rows). Every tile its fill, its voto's border and its
 * voto: the look a round compares each stato tile with (`round-lib` `piecesInPage`).
 */
import { useState } from "react";
import { PlanBox, StatoTiles, type StatoOption } from "@lifeos/kit";

const tile = (
  key: string,
  label: string,
  group: string,
  family: StatoOption["touches"][number]["family"],
  kept: number,
  voto: number,
): StatoOption => ({
  key,
  label,
  group,
  drawing: key,
  touches: [{ key: family, family, kept }],
  voto,
  about: { what: label + ": cosa fa.", touches: "" },
});
const RIGA = [
  tile("sbucciato", "Sbucciato", "prima", "all", 83, 66),
  tile("lessato", "Lessato", "cottura", "vit", 75, 66),
  tile("alForno", "Al forno", "cottura", "vit", 80, 67),
  tile("inFrigo", "In frigo", "conservazione", "fibre", 96, 66),
  tile("scaldato", "Scaldato", "riscaldamento", "fibre", 35, 64),
];
const PASTO = [
  tile("inFrigo", "In frigo", "conservazione", "fibre", 90, 61),
  tile("scaldato", "Scaldato", "riscaldamento", "vit", 95, 59),
];
/** A pasto with nothing cooked (Q-343 (a)): its keeping tile dimmed, no voto, its «cos'è» says why. */
const { voto: _v, ...cold } = tile("scaldato", "Scaldato", "riscaldamento", "vit", 95, 0);
const FRESH: StatoOption[] = [
  {
    ...cold,
    off: true,
    about: { what: "Prima scegli una cottura su una riga.", touches: "" },
  },
];

function Row({
  name,
  options,
  on,
}: {
  name: string;
  options: StatoOption[];
  on: string[];
}) {
  const [value, set] = useState<readonly string[]>(on);
  return (
    <StatoTiles
      label={"Stato di " + name}
      options={options}
      value={value}
      onToggle={(k) => set((v) => (v.includes(k) ? v.filter((x) => x !== k) : [...v, k]))}
    />
  );
}

/**
 * The stati row in a box: the cibo's own (Q-336 (a)), one at a time; and a pasto's with nothing
 * cooked (Q-343 (a)), its tile dimmed — a round's tiles are inside boxes, so both looks are here.
 */
function InBox({
  title,
  value: v100,
  options,
  columns,
}: {
  title: string;
  value: string;
  options: StatoOption[];
  columns: boolean;
}) {
  const [value, set] = useState<readonly string[]>([]);
  return (
    <PlanBox
      density="row"
      startOpen
      entry={{
        fam: "food",
        of: { kind: "ingredient", group: "tubers" },
        title,
        value: v100,
        href: "#stato",
      }}
      stati={{
        label: "Stato di " + title,
        options,
        value,
        onToggle: (k) => set((v) => (v.includes(k) ? [] : [k])),
        columns,
        lit: null,
      }}
    />
  );
}

export function StatiSection() {
  return (
    <section className="k-section g2" id="stato" aria-label="Gli stati di un cibo">
      <h2>Gli stati: una riga, un pasto</h2>
      <Row name="Patate" options={RIGA} on={["sbucciato", "lessato"]} />
      <Row name="Purè e Ragù" options={PASTO} on={[]} />
      <InBox title="Patate" value="77 kcal/100" options={RIGA.slice(1)} columns />
      <InBox title="Porridge" value="389 kcal/100" options={FRESH} columns={false} />
    </section>
  );
}
