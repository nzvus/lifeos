"use client";
/**
 * A live activity's control in the gallery (PAT-63; his §16, Q-119 (a)): the strip that goes
 * over the type's Box — mid-way, and over — and the foot that goes under it, in each state:
 * before the first set, a set running, a rest, a past set lit. The − / + work; the clocks
 * stand still, so the photos do.
 */
import { useState } from "react";
import {
  ActionRow,
  ClockKey,
  F,
  FactRow,
  LiveFoot,
  LiveStrip,
  type LivePart,
} from "@lifeos/kit";

const none = () => {};
const PARTS: LivePart[] = [
  { key: "a", hue: "chest", size: 3, done: 1 },
  { key: "b", hue: "chest", size: 3, done: 1 },
  { key: "c", hue: "chest", size: 3, done: 1 },
  { key: "d", hue: "shoulders", size: 3, done: 1 / 3, now: true },
  { key: "e", hue: "shoulders", size: 3, done: 0 },
  { key: "f", hue: "arms", size: 3, done: 0 },
  { key: "g", hue: "arms", size: 3, done: 0, off: true },
  { key: "h", hue: "back", size: 3, done: 0 },
  { key: "i", hue: "back", size: 3, done: 0 },
];

/** The lit set's two numbers, each − n +. */
function useSteps() {
  const [reps, setReps] = useState(12);
  const [kg, setKg] = useState(30);
  return [
    {
      key: "reps",
      label: "ripetizioni",
      shown: String(reps),
      ...(reps > 1
        ? { less: { aria: "ripetizioni: una meno", onClick: () => setReps(reps - 1) } }
        : {}),
      more: { aria: "ripetizioni: una più", onClick: () => setReps(reps + 1) },
    },
    {
      key: "kg",
      label: "carico",
      shown: F.num(kg, "kg"),
      ...(kg > 0
        ? { less: { aria: "carico: 2,5 kg meno", onClick: () => setKg(kg - 2.5) } }
        : {}),
      more: { aria: "carico: 2,5 kg più", onClick: () => setKg(kg + 2.5) },
    },
  ];
}

export function LiveSample() {
  const steps = useSteps();
  return (
    // after the dock: the gallery's last section, so no photo above it moves
    <section className="k-section g2" id="live" aria-label="Un’attività dal vivo">
      <h2>Un’attività dal vivo (PAT-63)</h2>
      <LiveStrip
        label="La sessione"
        count={{ label: "serie", shown: "10 di 27" }}
        parts={PARTS}
        out={{ label: "Finisci", onClick: none }}
      />
      <LiveStrip
        label="La sessione finita"
        count={{ label: "serie", shown: "24 di 24" }}
        parts={PARTS.filter((p) => !p.off).map((p) => ({ ...p, done: 1, now: false }))}
      />
      <LiveFoot label="Prima della prima serie" steps={steps} stepsLabel="serie 1 di 3">
        <ClockKey label="Serie 1" onClick={none} />
        <ActionRow
          actions={[
            { key: "w", label: "+ Riscaldamento", onClick: none },
            { key: "s", label: "Salta", onClick: none },
            { key: "c", label: "Cambia", onClick: none },
          ]}
        />
      </LiveFoot>
      <LiveFoot label="Una serie" tone="set" steps={steps} stepsLabel="serie 2 di 3">
        <ClockKey label="Serie fatta" clock="0:34" onClick={none} />
        <ActionRow actions={[{ key: "x", label: "Annulla", onClick: none }]} />
      </LiveFoot>
      <LiveFoot label="Una pausa" tone="rest" steps={steps} stepsLabel="serie 3 di 3">
        <ClockKey label="Serie 3" clock="1:21" share={0.28} onClick={none} />
        <ActionRow
          actions={[
            { key: "a", label: "Aggiungi", onClick: none },
            { key: "s", label: "Salta", onClick: none },
          ]}
        />
      </LiveFoot>
      <LiveFoot
        label="Una serie già fatta"
        tone="rest"
        steps={steps}
        stepsLabel="serie 1 di 3"
      >
        <ClockKey label="Fatto" clock="+0:12" onClick={none} />
        <FactRow facts={[{ key: "rir", label: "RIR", shown: "2" }]} label="RIR" />
        <ActionRow
          actions={[
            { key: "r", label: "Rifai", onClick: none },
            { key: "t", label: "Togli", onClick: none },
          ]}
        />
      </LiveFoot>
    </section>
  );
}
