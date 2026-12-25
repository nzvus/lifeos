"use client";
/**
 * One state, one drawing (PAT-103, W-56), the pieces two by two: not known beside known, waiting
 * beside landed, a row with nothing beside a full one. `e2e/kit.spec.ts` compares each pair's
 * boxes, part by part. Names and numbers are made up.
 */
import {
  Judge,
  MealBox,
  MeasureView,
  MicroSky,
  Unknown,
  VariantRow,
  type NutrientsData,
  type PlanAction,
} from "@lifeos/kit";
import { FULL_MICROS, KNOWN, NONE, SALT } from "./state-data";

const box = (data: NutrientsData, actions: PlanAction[] = []) => (
  <MealBox
    density="row"
    startOpen
    entry={{ fam: "food", of: { kind: "meal" }, title: "Panino al bar" }}
    data={data}
    slots={[]}
    actions={actions}
  />
);
const none = () => {};
/** One key more than a day's meal has at rest: its row is narrower than this one. */
const KEYS: PlanAction[] = [
  {
    key: "count",
    label: "Porzioni",
    step: { value: "1", prefix: "×", minus: "Meno", plus: "Più" },
    onMinus: none,
    onPlus: none,
  },
  { key: "library", label: "Nell’Elenco", icon: "library", onClick: none },
  { key: "again", label: "Ripeti", icon: "refresh", onClick: none },
  { key: "join", label: "Unisci", icon: "merge", onClick: none },
  { key: "why", label: "Come valutiamo", icon: "why", href: "#un-disegno" },
  { key: "bin", label: "Elimina", danger: "delete", onClick: none },
];
const row = (labels: string[]) => (
  <VariantRow
    items={labels.map((label) => ({ key: label, label, values: ["320 kcal"] }))}
    on={labels[0]}
    onPick={none}
    onAdd={async () => null}
    words={{ row: "Marche", add: "Nuova marca", name: "Nome" }}
  />
);

export function StateSample() {
  return (
    <section className="k-section g2" id="un-disegno" aria-label="Uno stato, un disegno">
      <h2>Uno stato, un disegno</h2>
      <div data-state="read-none">{box(NONE)}</div>
      <div data-state="read-known">{box(KNOWN)}</div>
      <div data-state="keys">{box(KNOWN, KEYS)}</div>
      <div data-state="sky-waiting">
        <MicroSky micros={undefined} reading="food" waiting />
      </div>
      <div data-state="sky-landed">
        <MicroSky micros={FULL_MICROS} limits={[SALT]} reading="food" />
      </div>
      <div data-state="judge-none">
        <Unknown missing={["la cena"]} />
      </div>
      <div data-state="judge-known">
        <Judge score={71} />
      </div>
      <div data-state="view-none">
        <MeasureView
          view={{ piece: "unknown", level: 0, name: "Sonno", missing: ["la notte"] }}
        />
      </div>
      <div data-state="view-known">
        <MeasureView
          view={{
            piece: "tree",
            level: 0,
            depth: 0,
            node: { name: "Sonno", v: 6.5, t: 8, unit: "h", color: "var(--ink)" },
          }}
        />
      </div>
      {[[], ["Prima"], ["Prima", "Seconda", "Terza"]].map((l) => (
        <div key={l.length} data-state={"row-" + l.length}>
          {row(l)}
        </div>
      ))}
    </section>
  );
}
