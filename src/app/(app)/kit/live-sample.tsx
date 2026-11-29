"use client";
/**
 * A live activity's control in the gallery (PAT-63; his §16, §20, Q-119 (a), Q-125 (1)): the
 * strip that goes over the type's Box — mid-way with its second line, and over — and the
 * foot that goes under it, in each state: before the first set (green: go), a set running
 * (the type's colour), a rest (dim, filling), a rest over (green again), a past set lit.
 * The − / + work; the clocks stand still, so the photos do.
 */
import { useState } from "react";
import {
  ActionRow,
  ClockKey,
  F,
  FactRow,
  LiveFoot,
  LiveStrip,
  StepTiles,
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
      was: "10",
      ...(reps > 1
        ? { less: { aria: "ripetizioni: una meno", onClick: () => setReps(reps - 1) } }
        : {}),
      more: { aria: "ripetizioni: una più", onClick: () => setReps(reps + 1) },
    },
    {
      key: "kg",
      label: "carico",
      shown: F.num(kg, "kg"),
      was: "30",
      ...(kg > 0
        ? { less: { aria: "carico: 2,5 kg meno", onClick: () => setKg(kg - 2.5) } }
        : {}),
      more: { aria: "carico: 2,5 kg più", onClick: () => setKg(kg + 2.5) },
    },
  ];
}

/** The wait's length among the keys: − / + 15 s. */
function Rest() {
  const [s, setS] = useState(90);
  return (
    <StepTiles
      label="pausa"
      steps={[
        {
          key: "rest",
          label: "pausa",
          shown: F.clock(s),
          ...(s > 15
            ? { less: { aria: "pausa: 15 secondi in meno", onClick: () => setS(s - 15) } }
            : {}),
          more: { aria: "pausa: 15 secondi in più", onClick: () => setS(s + 15) },
        },
      ]}
    />
  );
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
        note={{ hue: "shoulders", name: "deltoidi laterali", left: "≈ 27 min" }}
      />
      <LiveStrip
        label="La sessione finita"
        count={{ label: "serie", shown: "24 di 24" }}
        parts={PARTS.filter((p) => !p.off).map((p) => ({ ...p, done: 1, now: false }))}
      />
      <LiveFoot
        label="Prima della prima serie"
        fam="train"
        steps={steps}
        stepsLabel="serie 1 di 3"
      >
        <ClockKey label="Serie 1" onClick={none} />
        <Rest />
        <ActionRow
          actions={[
            { key: "w", label: "+ Riscaldamento", onClick: none },
            { key: "s", label: "Salta", onClick: none },
            { key: "c", label: "Cambia", onClick: none },
          ]}
        />
      </LiveFoot>
      <LiveFoot label="Una serie" fam="train" steps={steps} stepsLabel="serie 2 di 3">
        <ClockKey label="Serie fatta" clock="0:34" tone="work" onClick={none} />
        <ActionRow actions={[{ key: "x", label: "Annulla", onClick: none }]} />
      </LiveFoot>
      <LiveFoot label="Una pausa" fam="train" steps={steps} stepsLabel="serie 3 di 3">
        <ClockKey label="Serie 3" clock="1:21" share={0.28} tone="wait" onClick={none} />
        <Rest />
        <ActionRow
          actions={[
            { key: "a", label: "Aggiungi", onClick: none },
            { key: "s", label: "Salta", onClick: none },
          ]}
        />
      </LiveFoot>
      <LiveFoot
        label="Una pausa finita"
        fam="train"
        steps={steps}
        stepsLabel="serie 3 di 3"
      >
        <ClockKey label="Serie 3" clock="+0:12" onClick={none} />
        <Rest />
        <ActionRow actions={[{ key: "a", label: "Aggiungi", onClick: none }]} />
      </LiveFoot>
      <LiveFoot
        label="Una serie già fatta"
        fam="train"
        steps={steps}
        stepsLabel="serie 1 di 3"
      >
        <ClockKey label="Fatto" clock="0:48" share={0.5} tone="wait" onClick={none} />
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
