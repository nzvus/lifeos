"use client";
/**
 * The kinds of hold no other section draws (PAT-13, W-216): a time on the rail, sideways and
 * written out; a session's name and its verbs; a set of the cube and a part of its row; a level's
 * micros; a food's limits; a step's number and its time; a pack that can only go; a night's end.
 * Every one works, for `e2e/holds.spec.ts` to press with a finger. Names and numbers made up.
 */
import { useState } from "react";
import {
  ActionRow,
  Box,
  ChartHead,
  Cube,
  LiveHead,
  LiveSteps,
  MicroSky,
  PlanBox,
  VariantRow,
  type NutrientsData,
} from "@lifeos/kit";
import { CUBE } from "./progress-sample";
import { MICROS_9NOV, RINGS_SAMPLE } from "./samples";

const none = () => {};
const save = async () => null;
const LIMITS: NutrientsData = {
  macros: RINGS_SAMPLE.macros,
  limits: [{ key: "salt", v: 1.2, t: 5 }],
};

/** The rail: held sideways it opens what its tap opens; written out, it is typed. */
function Rails() {
  const [clock, setClock] = useState(false);
  const [time, setTime] = useState("13:05");
  const entry = { fam: "food", sub: "lunch", title: "Pranzo", time } as const;
  return (
    <>
      <div data-hold="rail">
        <Box entry={entry} density="row" onTime={() => setClock((x) => !x)} />
        {clock && <p className="k-meta">Orologio aperto</p>}
      </div>
      <div data-hold="rail-times">
        <Box
          entry={entry}
          density="row"
          mode="times"
          onTime={none}
          onTimeSave={async (t) => {
            setTime(t);
            return null;
          }}
        />
      </div>
    </>
  );
}

/** A live activity's cube: a set held is the lit one, a part held shows its verbs. */
function LiveCube() {
  const part = CUBE.parts[0]!.key;
  const [set, setSet] = useState(1);
  const [held, setHeld] = useState(false);
  return (
    <div data-hold="cube" className="fam-train">
      <Cube
        d={CUBE}
        start={part}
        onSet={(_, i) => setSet(i)}
        mark={{ part, index: set }}
        live={{
          shares: { [part]: 0.5 },
          onHold: () => setHeld(true),
          ...(held
            ? {
                held: (
                  <button
                    type="button"
                    className="k-cubekey"
                    onClick={() => setHeld(false)}
                  >
                    Cambia
                  </button>
                ),
              }
            : {}),
        }}
      />
    </div>
  );
}

/** A food's own, each with the field it is saved in: without it a number is a sum. */
const OWN_MICROS = {
  ...MICROS_9NOV.micros!,
  groups: MICROS_9NOV.micros!.groups.map((g) => ({
    ...g,
    items: g.items.map((m) => ({ ...m, key: m.name })),
  })),
};

export function HoldsSample() {
  const [kg, setKg] = useState(40);
  const [ml, setMl] = useState(250);
  const [pack, setPack] = useState("a");
  return (
    <section className="k-section g2" id="tenuti" aria-label="Tenuti premuti">
      <h2>Tenuti premuti</h2>
      <Rails />
      <LiveHead
        name="Pull"
        scoreLabel="Il voto: aprilo"
        held={{
          label: "Cosa fare della sessione",
          shut: "chiudi",
          verbs: [
            {
              key: "remove",
              label: "Elimina la sessione",
              icon: "trash",
              onClick: none,
              danger: true,
            },
          ],
        }}
      >
        {null}
      </LiveHead>
      <LiveCube />
      <div data-hold="micro">
        <MicroSky micros={OWN_MICROS} reading="food" save={save} />
      </div>
      <div data-hold="micro-sum">
        <MicroSky micros={MICROS_9NOV.micros} reading="food" open />
      </div>
      <div data-hold="limits">
        <PlanBox
          density="row"
          startOpen
          entry={{ fam: "food", of: { kind: "ingredient" }, title: "Pane di segale" }}
          misure={{ nutrients: LIMITS, save }}
        />
      </div>
      <div data-hold="limits-sum">
        <PlanBox
          density="row"
          startOpen
          entry={{ fam: "food", of: { kind: "meal" }, title: "Pane e pomodoro" }}
          misure={{ nutrients: LIMITS }}
        />
      </div>
      <div data-hold="step">
        <ActionRow
          actions={[
            {
              key: "ml",
              label: "Acqua",
              step: { value: String(ml), prefix: "08:42", minus: "Meno", plus: "Più" },
              typed: { value: String(ml), unit: "ml", onSet: setMl },
              prefixSave: save,
              onMinus: () => setMl((x) => x - 50),
              onPlus: () => setMl((x) => x + 50),
            },
          ]}
        />
      </div>
      <LiveSteps
        label="serie 1 di 3"
        hue="back"
        steps={[
          {
            key: "kg",
            label: "kg",
            shown: String(kg),
            icon: "barbell",
            part: true,
            about: "serie:load",
            typed: { value: String(kg), unit: "kg", onSet: setKg },
            less: { aria: "carico: meno", onClick: () => setKg(kg - 2.5) },
            more: { aria: "carico: più", onClick: () => setKg(kg + 2.5) },
          },
        ]}
      >
        {null}
      </LiveSteps>
      <div data-hold="bin" className="k-box food bands">
        <VariantRow
          items={[
            { key: "a", label: "Vaschetta", onRemove: none },
            { key: "b", label: "Sacchetto", onRemove: none },
          ]}
          on={pack}
          onPick={setPack}
          onAdd={save}
          words={{ row: "Confezioni", add: "+ Confezione", name: "Grammi" }}
          kind="packs"
        />
      </div>
      <div data-hold="night">
        <ChartHead
          glyph={{ fam: "sleep", kind: "sleep" }}
          head={{
            value: "",
            parts: [
              { text: "00:43", label: "A letto", onTap: none, save },
              { text: "08:44", label: "Sveglia", onTap: none, save },
            ],
          }}
        />
      </div>
    </section>
  );
}
