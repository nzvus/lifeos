"use client";
/**
 * «Nuovo obiettivo» (V-09): what (weight, steps a day, study hours a week),
 * the value and, for the weight, what he wants of it (lose, gain, keep, recomposition: W-271)
 * and by when. The app derives the rest: the pace it asks, in kg and % a week, judged against
 * that kind's healthy range (FD-21). Saved by the
 * action the page passes; errors in words; what was typed kept.
 */
import { useState } from "react";
import { Field, FormError, PageHeader } from "@lifeos/kit";
import { KIND_WORDS, paceWords } from "./goals";
import { usePosted, type PostAction, type Posted } from "../posted";

export type GoalFormState = Posted;

export function GoalForm({
  nowKg,
  today,
  action,
}: {
  /** The mean of the last 7 days' weighings; null without any. */
  nowKg: number | null;
  today: string;
  action: PostAction;
}) {
  const { v, e, n, submit, pending } = usePosted(action, {
    kind: "weight",
    weekdays: "yes",
  });
  const [kind, setKind] = useState(v["kind"] ?? "weight");
  const [value, setValue] = useState(v["value"] ?? "");
  const [by, setBy] = useState(v["by"] ?? "");
  const [goalKind, setGoalKind] = useState(v["goalKind"] ?? "");
  const keep = kind === "weight" && goalKind === "maintain";
  return (
    <form key={n} action={submit} className="k-page">
      <PageHeader
        title="Nuovo obiettivo"
        back={{ label: "Obiettivi", href: "/oggi/andamento/obiettivi" }}
        of={{ place: "andamento" }}
      />
      <section className="k-section g4" aria-label="Obiettivo">
        <Field
          name="kind"
          label="Cosa"
          type="choice"
          required
          defaultValue={kind}
          onChange={setKind}
          error={e["kind"]}
          options={[
            { value: "weight", label: "Peso" },
            { value: "steps", label: "Passi al giorno" },
            { value: "study", label: "Studio a settimana" },
          ]}
        />
        {kind === "weight" && (
          // not `required`: nothing is picked for him, and the save asks for it
          <Field
            name="goalKind"
            label="Per"
            type="choice"
            defaultValue={goalKind}
            onChange={setGoalKind}
            error={e["goalKind"]}
            {...(goalKind === "recomp"
              ? { help: "Meno grasso e più muscolo, con il peso che cambia piano." }
              : {})}
            options={Object.entries(KIND_WORDS).map(([value, label]) => ({
              value,
              label,
            }))}
          />
        )}
        <Field
          name="value"
          label={keep ? "Restare a" : kind === "weight" ? "Arrivare a" : "Almeno"}
          type="text"
          unit={kind === "weight" ? "kg" : kind === "steps" ? "passi" : "h"}
          placeholder={
            kind === "weight" ? "per esempio 72,5" : kind === "steps" ? "8000" : "4"
          }
          defaultValue={value}
          onChange={setValue}
          error={e["value"]}
        />
        {kind === "weight" && !keep && (
          <Field
            name="by"
            label="Entro il (AAAA-MM-GG)"
            type="text"
            placeholder="facoltativo, per esempio 2026-12-20"
            defaultValue={by}
            onChange={setBy}
            error={e["by"]}
          />
        )}
        {kind === "steps" && (
          <Field
            name="weekdays"
            label="Quali giorni"
            type="choice"
            required
            defaultValue={v["weekdays"] ?? "yes"}
            options={[
              { value: "yes", label: "Feriali" },
              { value: "no", label: "Tutti" },
            ]}
          />
        )}
        {kind === "weight" && (
          <p className="k-help">
            {paceWords({ kind: goalKind, nowKg, value, by, today })} I colori del giorno
            seguono l’obiettivo da oggi, le calorie da lunedì.
          </p>
        )}
        <FormError text={e["form"]} />
      </section>
      <div className="k-pagefoot">
        <a className="k-btn secondary" href="/oggi/andamento/obiettivi">
          Annulla
        </a>
        <button type="submit" className="k-btn primary" aria-busy={pending}>
          Salva
        </button>
      </div>
    </form>
  );
}
