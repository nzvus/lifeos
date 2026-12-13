"use client";
/**
 * The stati tiles in the gallery (stato §26–§30; his 4 Dec «uniformali»): a riga's row as on
 * Patate — Sbucciato and Lessato on, the cotture off, In frigo filled in the fibre's colour,
 * Scaldato after it — and the cibo's own box (a lens, in a box's rows). A pasto has no row of its
 * own (W-102, 6 Dec); then a cibo bought frozen — its start locked, a keeping with «nessun dato»
 * (Q-452 (a)). Every tile its fill, its voto's border and its
 * voto: the look a round compares each stato tile with (`round-lib` `piecesInPage`).
 */
import { useState } from "react";
import {
  PlanBox,
  StatoTiles as PrepTiles,
  type StatoOption as PrepOption,
} from "@lifeos/kit";

const tile = (
  key: string,
  label: string,
  group: string,
  family: PrepOption["touches"][number]["family"],
  kept: number,
  score: number,
): PrepOption => ({
  key,
  label,
  group,
  drawing: key,
  touches: [{ key: family, family, kept }],
  voto: score,
  about: { what: label + ": cosa fa.", touches: "" },
});
const LINE = [
  tile("sbucciato", "Sbucciato", "prima", "all", 83, 66),
  tile("lessato", "Lessato", "cottura", "vit", 75, 66),
  tile("alForno", "Al forno", "cottura", "vit", 80, 67),
  tile("inFrigo", "In frigo", "conservazione", "fibre", 96, 66),
  tile("scaldato", "Scaldato", "riscaldamento", "fibre", 35, 64),
];
/** Bought frozen, cooked in its liquid, kept: the start locked, a keeping no study has a number for. */
const FROZEN: PrepOption[] = [
  {
    ...tile("surgelato", "Surgelato", "start", "all", 100, 81),
    key: "start",
    locked: true,
  },
  tile("inUmido", "In umido", "cottura", "vit", 80, 80),
  {
    ...tile("inFrigo", "In frigo", "conservazione", "all", 100, 80),
    touches: [],
    nodata: true,
  },
  {
    ...tile("inFreezer", "In freezer", "conservazione", "all", 100, 80),
    touches: [],
    nodata: true,
  },
];
/**
 * A cibo's own box, what he sets on its row (Q-456 (a)): its lock held opens what it is when
 * bought as chips in the row, a stato held off for this cibo (dimmed), a cibo bought raw — only
 * its lock; bought cooked and frozen — two locks.
 */
const CHIPS = (on: readonly string[]) => ({
  title: "Come lo compri",
  what: "Tocca quello che è già quando lo compri: possono essere due.",
  options: [
    ["secco", "Secco"],
    ["surgelato", "Surgelato"],
    ["giàCotto", "Già cotto"],
  ].map(([key, label]) => ({
    key: key!,
    label: label!,
    drawing: key!,
    on: on.includes(key!),
  })),
  toggle: () => {},
});
const held = (o: PrepOption): PrepOption => ({ ...o, onHold: () => {} });
const SET: PrepOption[] = [
  {
    ...FROZEN[0]!,
    chips: CHIPS(["surgelato"]),
  },
  held(tile("lessato", "Lessato", "cottura", "vit", 75, 80)),
  { ...held(tile("fritto", "Fritto", "cottura", "vit", 70, 79)), off: true },
  held(tile("inUmido", "In umido", "cottura", "vit", 80, 80)),
];
const RAW: PrepOption[] = [
  {
    key: "start",
    label: "Crudo",
    group: "start",
    drawing: "",
    touches: [],
    locked: true,
    nodata: true,
    bare: true,
    about: { what: "Tieni premuto per cambiarlo.", touches: "" },
    chips: CHIPS([]),
  },
  ...LINE.slice(1, 5).map(held),
];
/** No gruppo (a barcode's cibo): its start, and what is missing. */
const NO_GROUP: PrepOption[] = [
  SET[0]!,
  {
    key: "noGroup",
    label: "Senza gruppo",
    group: "start",
    drawing: "",
    touches: [],
    off: true,
    nodata: true,
    bare: true,
    about: { what: "Manca il gruppo.", touches: "" },
  },
];
function Row({
  name,
  options,
  on,
}: {
  name: string;
  options: PrepOption[];
  on: string[];
}) {
  const [value, set] = useState<readonly string[]>(on);
  return (
    <PrepTiles
      label={"Stato di " + name}
      options={options}
      value={value}
      onToggle={(k) => set((v) => (v.includes(k) ? v.filter((x) => x !== k) : [...v, k]))}
    />
  );
}

/** The stati row in a box: the cibo's own (Q-336 (a)), one at a time — a round's tiles are inside boxes. */
function InBox({
  title,
  value: v100,
  options,
  columns,
}: {
  title: string;
  value: string;
  options: PrepOption[];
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

export function PrepsSection() {
  return (
    <section className="k-section g2" id="stato" aria-label="Gli stati di un cibo">
      <h2>Gli stati: una riga, un cibo</h2>
      <Row name="Patate" options={LINE} on={["sbucciato", "lessato"]} />
      <InBox title="Patate" value="77 kcal/100" options={LINE.slice(1)} columns />
      <Row name="Lamponi surgelati" options={FROZEN} on={["inUmido", "inFrigo"]} />
      <InBox title="Lamponi surgelati" value="43 kcal/100" options={SET} columns />
      <InBox title="Carote" value="35 kcal/100" options={RAW} columns />
      <InBox title="Pizza surgelata" value="— kcal/100" options={NO_GROUP} columns />
    </section>
  );
}
