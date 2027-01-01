"use client";
/**
 * The live screen of round K in the gallery (PAT-63; his W-111…W-113): the head with the row's
 * score, the parts' row with its marks, the card's two views (the set with their pausa blocks
 * blocks; the session in tiles), the foot in one-line tiles with what is asked. Standalone
 * pieces, not the fixed screen, so the photo stays in its section. Last in the gallery.
 */
import { useState } from "react";
import {
  ClockKey,
  F,
  LiveCard,
  LiveChips,
  LiveHead,
  LiveSteps,
  type LiveCardData,
  type LiveChip,
} from "@lifeos/kit";

const none = () => {};
/** A count of one side (TR-13): the reps tile, stepped by nothing here. */
const pairStep = {
  label: "rip",
  icon: "refresh",
  part: true,
  about: "serie:side",
  less: { aria: "ripetizioni: meno", onClick: none },
  more: { aria: "ripetizioni: più", onClick: none },
};

/** The card's two views as data: the gym's and a finished session's box draw it alike. */
const card: LiveCardData = {
  hue: "back",
  label: "Vista successiva",
  serie: {
    label: "Le serie",
    lit: 2,
    onPick: none,
    bars: [
      {
        size: 0.8,
        last: 0.8,
        was: "11",
        done: true,
        judged: "fair",
        top: "40",
        foot: "11",
        aria: "serie 1",
      },
      {
        size: 0.8,
        last: 0.8,
        was: "11",
        done: true,
        judged: "good",
        // his best at that load, reached: a star (Q-432 (a)) — on a pair too
        reached: true,
        top: "40",
        // a side at a time (TR-13): the two sides differ, each half its number
        halves: [
          { done: true, judged: "good", foot: "12" },
          { done: true, judged: "bad", foot: "10" },
        ],
        gap: {
          size: 0.55,
          shown: "1,4′",
          done: true,
          judged: "good",
          last: 0.5,
          was: "1,3′",
        },
        aria: "serie 2",
      },
      {
        size: 0.8,
        last: 0.8,
        was: "11",
        done: false,
        top: "40",
        foot: "11",
        // between the two taps: sx done, dx to do
        halves: [{ done: true, judged: "good" }, { done: false }],
        gap: { size: 0.6, shown: "1,5′", done: false, last: 0.6, was: "1,5′" },
        aria: "serie 3",
      },
      {
        size: 0.8,
        last: 0.8,
        was: "11",
        done: false,
        top: "40",
        foot: "10",
        // the keys one under the plan: the number in the colour its bar would get (Q-432 (a))
        keyed: "fair",
        gap: { size: 0.6, shown: "1,5′", done: false, last: 0.6, was: "1,5′" },
        aria: "serie 4",
      },
    ],
  },
  session: {
    heads: [
      { icon: { icon: "chart-donut" }, name: "Pull nel tempo", unit: "7,2 t l’ultima" },
      { icon: { icon: "target" }, name: "Settimana", unit: "serie" },
      { icon: { icon: "barbell" }, name: "Oggi", unit: "t · l’ultima" },
    ],
    cells: {
      label: "Pull nel tempo",
      cols: [0.7, 0.2, 0.6, 0.25, 0.9, 0.5].map((size, i) => ({
        size,
        ...(i === 5 ? { now: true } : {}),
        parts: [
          { hue: "back", share: 0.5 },
          { hue: "arms", share: 0.3 },
          { hue: "core", share: 0.2 },
        ],
      })),
    },
    rows: [
      {
        key: "a",
        name: "deltoidi posteriori",
        hue: "shoulders",
        value: 3,
        plan: 3,
        band: [10, 20],
      },
      {
        key: "b",
        name: "dorsali",
        hue: "back",
        value: 12,
        plan: 0,
        band: [10, 20],
        judged: "good",
      },
    ],
    tiles: [
      {
        key: "a",
        name: "Lat pulldown",
        icon: { fam: "train" },
        hue: "back",
        was: 1.6,
        plan: 1.7,
        done: 1.7,
        judged: "good",
        shown: "1,7",
        aria: "1,7 t",
      },
      {
        key: "b",
        name: "Pulley row",
        icon: { fam: "train" },
        hue: "back",
        was: 1.4,
        plan: 1.3,
        done: 0.9,
        judged: "bad",
        shown: "0,9",
        aria: "0,9 t",
      },
      {
        key: "c",
        name: "Face pull",
        icon: { fam: "train" },
        hue: "shoulders",
        was: 0.8,
        plan: 0.8,
        done: 0,
        shown: "0,8",
        aria: "0,8 t",
      },
      {
        key: "d",
        name: "Hammer curl",
        icon: { fam: "train" },
        hue: "arms",
        was: 0.7,
        plan: 0.7,
        done: 0,
        shown: "0,7",
        off: true,
        aria: "0,7 t",
      },
    ],
  },
};
const score = {
  value: 87,
  parts: [
    { name: "progressi", score: 40, weight: 40, icon: "trend" },
    { name: "volume", score: 33, weight: 33 },
    { name: "recuperi", score: 0, weight: 13 },
    { name: "tenuta", score: 13, weight: 13 },
  ],
  missing: [],
};

/** The one on and the next: in the row, and in the one with its verbs open. */
const TWO: LiveChip[] = [
  {
    key: "b",
    name: "Pulley row",
    hue: "back",
    marks: [{ done: "fair" }, { done: "good" }, {}],
  },
  { key: "c", name: "Face pull", hue: "shoulders", marks: [{}, {}, {}] },
];

export function LiveRunSample() {
  const [reps, setReps] = useState(11);
  const [kg, setKg] = useState(40);
  const [lit, setLit] = useState("b");
  const [bar, setBar] = useState(card.serie!.lit);
  const [held, setHeld] = useState<string | null>(null);
  return (
    <section className="k-section g2" id="dal-vivo" aria-label="La palestra dal vivo">
      <h2>La palestra dal vivo (PAT-63, round K)</h2>
      <LiveHead
        name="Pull"
        score={score}
        scoreLabel="Il voto: aprilo"
        strip={{
          label: "La sessione",
          parts: [
            { key: "a", hue: "back", size: 5, done: 1 },
            { key: "b", hue: "back", size: 3, done: 2 / 3, now: true },
            { key: "c", hue: "shoulders", size: 3, done: 0 },
            { key: "d", hue: "arms", size: 3, done: 0, off: true },
          ],
          note: {
            hue: "back",
            name: "parte alta della schiena",
            left: "≈ 24 min",
            of: { sets: 4, workS: 260, restS: 1120, changeS: 60, pace: 3.5 },
          },
          out: { label: "Finisci", onClick: none, icon: { ui: "save" } },
        }}
      />
      <LiveChips
        label="Gli esercizi"
        lit={lit}
        pick={setLit}
        add={{ label: "Aggiungi", onClick: none }}
        onHold={setHeld}
        {...(held
          ? {
              held: {
                key: held,
                label: "Cosa fare dell'esercizio",
                shut: "chiudi",
                onShut: () => setHeld(null),
                verbs: [
                  {
                    key: "drop",
                    label: "Togli",
                    icon: "minus",
                    onClick: none,
                    danger: true,
                  },
                ],
              },
            }
          : {})}
        chips={[
          {
            key: "a",
            name: "Lat pulldown",
            hue: "back",
            marks: [
              { warmup: true, done: true },
              { done: "good" },
              { done: "good" },
              { done: "bad" },
              { done: "good" },
            ],
          },
          ...TWO,
          { key: "d", name: "Hammer curl", hue: "arms", marks: [{}, {}, {}], off: true },
        ]}
      />
      {/* a chip held (Q-417 (a)): its verbs in the part it grew into, the others in view */}
      <LiveChips
        label="Gli esercizi"
        lit="b"
        pick={none}
        chips={[
          ...TWO,
          { key: "d", name: "Curl", hue: "arms", marks: [{}, {}, {}], off: true },
        ]}
        held={{
          key: "b",
          label: "Cosa fare dell'esercizio",
          shut: "chiudi",
          onShut: none,
          verbs: [
            { key: "swap", label: "Cambia", icon: "arrows-exchange", onClick: none },
            { key: "drop", label: "Togli", icon: "minus", onClick: none, danger: true },
            {
              key: "remove",
              label: "Elimina",
              icon: "trash",
              onClick: none,
              danger: true,
            },
          ],
        }}
      />
      {/* the card (LiveCard, W-129 (23)): the same piece as the gym and a finished session's
        box on the day; once on each view */}
      <LiveCard {...card} serie={{ ...card.serie!, lit: bar, onPick: setBar }} />
      <LiveCard {...card} start={1} />
      {/* a set picked in a session's box: its steppers in the card, under the bars' row, the
        bar and its steppers in the box's colour (PAT-13 «an open piece», Q-468 (U)) */}
      <LiveCard
        {...card}
        steps={{
          label: "serie 2 di 3",
          hue: "back",
          steps: [
            { ...pairStep, key: "reps", shown: "11" },
            { ...pairStep, key: "kg", label: "kg", shown: "40", icon: "barbell" },
          ],
        }}
      />
      <LiveSteps
        label="serie 3 di 3"
        hue="back"
        steps={[
          {
            key: "reps",
            label: "rip",
            shown: String(reps),
            icon: "refresh",
            part: true,
            about: "serie:reps",
            less: { aria: "ripetizioni: meno", onClick: () => setReps(reps - 1) },
            more: { aria: "ripetizioni: più", onClick: () => setReps(reps + 1) },
          },
          {
            key: "kg",
            label: "kg",
            shown: F.n(kg, 1),
            icon: "barbell",
            part: true,
            about: "serie:load",
            less: { aria: "carico: meno", onClick: () => setKg(kg - 2.5) },
            more: { aria: "carico: più", onClick: () => setKg(kg + 2.5) },
          },
          {
            key: "rest",
            label: "pausa",
            shown: "1:30",
            icon: "clock",
            about: "field:session_exercise.restS",
          },
          { key: "setup", label: "in posizione", shown: "5 s", icon: "body-scan" },
        ]}
        advice={{
          title: "recuperi −11",
          text: "tieni le pause tra 1 e 3 minuti",
        }}
      >
        <ClockKey label="Serie 3" clock="+0:12" onClick={none} />
      </LiveSteps>
      {/* one side at a time, a done pair lit (TR-13, Q-434 (a)): each count lit on its side's half */}
      <LiveSteps
        label="serie 2 di 3"
        hue="shoulders"
        steps={[
          { ...pairStep, key: "reps", shown: "11", side: "sx" },
          { ...pairStep, key: "repsDx", shown: "9", side: "dx" },
        ]}
      >
        <ClockKey label="Fatto · 07:12" clock="0:24" onClick={none} />
      </LiveSteps>
    </section>
  );
}
