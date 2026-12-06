"use client";
/**
 * The live screen of round K in the gallery (PAT-63; his W-111…W-113): the head with the row's
 * voto, the parts' row with its marks, the card's two views (the serie with their pausa blocks
 * and legend; the sessione in tiles), the foot in one-line tiles with what is asked. Standalone
 * pieces, not the fixed screen, so the photo stays in its section. Last in the gallery.
 */
import { Fragment, useState } from "react";
import {
  BandRows,
  BlockHead,
  ClockKey,
  F,
  LiveChips,
  LiveHead,
  LiveKeys,
  LiveSerie,
  LiveSteps,
  LiveStrip,
  LiveViews,
  PairTiles,
  StackCells,
} from "@lifeos/kit";

const none = () => {};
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

export function LiveRunSample() {
  const [reps, setReps] = useState(11);
  const [kg, setKg] = useState(40);
  const [lit, setLit] = useState("b");
  return (
    <section className="k-section g2" id="dal-vivo" aria-label="La palestra dal vivo">
      <h2>La palestra dal vivo (PAT-63, round K)</h2>
      <LiveHead name="Pull" score={score} votoLabel="Il voto: aprilo">
        <LiveStrip
          label="La sessione"
          parts={[
            { key: "a", hue: "back", size: 5, done: 1 },
            { key: "b", hue: "back", size: 3, done: 2 / 3, now: true },
            { key: "c", hue: "shoulders", size: 3, done: 0 },
            { key: "d", hue: "arms", size: 3, done: 0, off: true },
          ]}
          note={{ hue: "back", name: "parte alta della schiena", left: "≈ 24 min" }}
          out={{ label: "Finisci", onClick: none, icon: { ui: "save" } }}
        />
      </LiveHead>
      <LiveChips
        label="Gli esercizi"
        lit={lit}
        pick={setLit}
        add={{ label: "Aggiungi", onClick: none }}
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
          {
            key: "b",
            name: "Pulley row",
            hue: "back",
            marks: [{ done: "fair" }, { done: "good" }, {}],
          },
          { key: "c", name: "Face pull", hue: "shoulders", marks: [{}, {}, {}] },
          { key: "d", name: "Hammer curl", hue: "arms", marks: [{}, {}, {}], off: true },
        ]}
      />
      {/* a chip held (Q-417 (a)): the chip, then a tile a verb */}
      <LiveChips
        label="Gli esercizi"
        lit="b"
        pick={none}
        chips={[
          {
            key: "b",
            name: "Pulley row",
            hue: "back",
            marks: [{ done: "fair" }, { done: "good" }, {}],
          },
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
      <LiveViews
        hue="back"
        label="Vista successiva"
        views={[
          <Fragment key="serie">
            <LiveSerie
              label="Le serie"
              lit={2}
              onPick={none}
              bars={[
                {
                  size: 0.8,
                  last: 0.8,
                  done: true,
                  judged: "fair",
                  top: "40",
                  foot: "11",
                  aria: "serie 1",
                },
                {
                  size: 0.8,
                  last: 0.8,
                  done: true,
                  judged: "good",
                  top: "40",
                  // a side at a time (TR-13): the two sides differ, each half its number
                  halves: [
                    { done: true, judged: "good", foot: "12" },
                    { done: true, judged: "bad", foot: "10" },
                  ],
                  gap: { size: 0.55, shown: "1,4′", done: true, judged: "good" },
                  aria: "serie 2",
                },
                {
                  size: 0.8,
                  last: 0.8,
                  done: false,
                  top: "40",
                  foot: "11",
                  // between the two taps: sx done, dx to do
                  halves: [{ done: true, judged: "good" }, { done: false }],
                  gap: { size: 0.6, shown: "1,5′", done: false },
                  aria: "serie 3",
                },
              ]}
            />
            <LiveKeys done="fatto" plan="previsto" last="l'ultima volta" />
          </Fragment>,
        ]}
      />
      <LiveViews
        label="Vista successiva"
        views={[
          <Fragment key="sessione">
            <BlockHead
              icon={{ icon: "chart-donut" }}
              name="Pull nel tempo"
              unit="7,2 t l’ultima"
            />
            <StackCells
              label="Pull nel tempo"
              cols={[0.7, 0.2, 0.6, 0.25, 0.9, 0.5].map((size, i) => ({
                size,
                ...(i === 5 ? { now: true } : {}),
                parts: [
                  { hue: "back", share: 0.5 },
                  { hue: "arms", share: 0.3 },
                  { hue: "core", share: 0.2 },
                ],
              }))}
            />
            <BlockHead icon={{ icon: "target" }} name="Settimana" unit="serie" />
            <BandRows
              rows={[
                {
                  key: "a",
                  name: "deltoidi posteriori",
                  hue: "shoulders",
                  value: 3,
                  plan: 3,
                  band: [10, 20],
                  top: 21,
                },
                {
                  key: "b",
                  name: "dorsali",
                  hue: "back",
                  value: 12,
                  plan: 0,
                  band: [10, 20],
                  top: 21,
                  judged: "good",
                },
              ]}
            />
            <BlockHead icon={{ icon: "barbell" }} name="Oggi" unit="t · l’ultima" />
            <PairTiles
              tiles={[
                {
                  key: "a",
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
                  icon: { fam: "train" },
                  hue: "arms",
                  was: 0.7,
                  plan: 0.7,
                  done: 0,
                  shown: "0,7",
                  off: true,
                  aria: "0,7 t",
                },
              ]}
            />
          </Fragment>,
        ]}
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
      >
        <ClockKey label="Serie 3" clock="+0:12" onClick={none} />
      </LiveSteps>
    </section>
  );
}
