"use client";
/**
 * «Come valutiamo»'s sliders (V-16): each part's weight within its range
 * (the green stretch), its share of the total as it moves, «Salva» (a dated
 * set of weights: every score is recomputed with it and says since when) and
 * «Valori consigliati» (back to the model's). A locked part cannot go under
 * its minimum.
 */
import { useEffect, useSyncExternalStore } from "react";
import {
  F,
  FormError,
  InfoTile,
  type GlyphOf,
  Group,
  Key,
  Say,
  Slider,
  tint,
  useTapSave,
} from "@lifeos/kit";
import { keepDraft, useDraft } from "@/features/draft";

type WeightPart = {
  key: string;
  name: string;
  why: string;
  min: number;
  max: number;
  value: number;
  locked: boolean;
  now?: number | null;
};

const onHash = (f: () => void) => {
  window.addEventListener("hashchange", f);
  return () => window.removeEventListener("hashchange", f);
};

/** The sliders moved and not saved, and the weights they were moved from. */
type Moved = { from: string; to: Record<string, number> };

export function WeightsForm({
  model,
  parts,
  of,
  since,
  save,
  reset,
}: {
  /** The model's id: what is moved is kept under it till it is saved (W-279 (7)). */
  model: string;
  parts: WeightPart[];
  of: GlyphOf;
  /** The person's weights' date, null when the model's own apply. */
  since: string | null;
  save: (d: FormData) => Promise<void>;
  reset: () => Promise<void>;
}) {
  const saved = Object.fromEntries(parts.map((p) => [p.key, p.value]));
  const from = JSON.stringify([since, saved]);
  const draft = "weights." + model;
  const text = useDraft(draft);
  const moved = text ? (JSON.parse(text) as Moved) : null;
  // moved from other weights than today's (saved since, or put back): no longer meant
  const old = moved !== null && moved.from !== from;
  useEffect(() => {
    if (old) keepDraft(draft, "");
  }, [old, draft]);
  const w: Record<string, number> = { ...saved, ...(old ? {} : moved?.to) };
  // the criterion the address names: the app's move sets no `:target` (DT-62)
  const asked = useSyncExternalStore(
    onHash,
    () => location.hash,
    () => "",
  );
  // «Valori consigliati» is a save of its own, beside the form's
  const back = useTapSave();
  const total = Object.values(w).reduce((a, b) => a + b, 0) || 1;
  const changed = parts.some((p) => w[p.key] !== p.value);
  return (
    <Group holds="things" send={save}>
      {parts.map((p, i) => (
        // its own part, where a score's «?» leads (`#c-<key>`; Q-304 (a), W-51)
        <Slider
          key={p.key}
          id={"c-" + p.key}
          asked={asked === "#c-" + p.key}
          name={p.key}
          of={of}
          word={p.name}
          fixed={p.locked ? "minimo bloccato" : undefined}
          shown={F.num((w[p.key]! / total) * 100, "%")}
          value={w[p.key]}
          from={p.min}
          to={p.max}
          said={"Peso di " + p.name + ", tra " + p.min + " e " + p.max}
          onValue={(v) => {
            const to = { ...w, [p.key]: v };
            const is = parts.some((o) => to[o.key] !== o.value);
            keepDraft(draft, is ? JSON.stringify({ from, to } satisfies Moved) : "");
          }}
        >
          {/* the same tile as in the score, shown whole here (W-51: «si vedesse tutto il testo»);
              its name is the slider's, right above */}
          <InfoTile
            text={p.why}
            explain={{ tone: tint(`crit-${(i % 6) + 1}`), open: true }}
          />
          {p.now != null && (
            <Say as="help" inline>
              Voto ora: <Say as="number">{Math.round(p.now * 100)}</Say>
            </Say>
          )}
        </Slider>
      ))}
      <Say as="help" inline>
        I pesi si muovono solo dentro il tratto verde; le parti col lucchetto non scendono
        sotto il loro minimo.{" "}
        {since
          ? "I tuoi pesi valgono dal " +
            F.date(since) +
            ": i voti sono ricalcolati con questi."
          : "Ora valgono i valori consigliati."}
      </Say>
      <Group flow="keys">
        <Key rank="do" sends off={!changed}>
          Salva i pesi
        </Key>
        {since && (
          <Key rank="act" onPress={() => back.save(reset)}>
            Valori consigliati
          </Key>
        )}
      </Group>
      <FormError text={back.refused} />
    </Group>
  );
}
