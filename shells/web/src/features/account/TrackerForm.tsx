"use client";
/**
 * «Nuovo tracker» (V-14; the board Settings → Tracker e tipi): a name, its
 * family (its colour and drawing), at a moment or with a duration, and up
 * to six fields, each with its word, its type, a unit for a number, the
 * options of a choice. Posted as one JSON value; core/kinds `buildUserKind`
 * checks it and the errors come back by field.
 */
import { useState } from "react";
import { Field, FormError, Group, Key, Say, BareField } from "@lifeos/kit";
import { tracker } from "@/i18n/tracker";
import { lostHere, useSaved } from "../posted";

export type TrackerState = { errors: Record<string, string>; n: number };
type Row = { id: number; label: string; type: string; unit: string; choices: string };

const FAMILIES = [...tracker.families];
const TYPES = tracker.types;
const MAX = 6;

export function TrackerForm({
  action,
}: {
  action: (s: TrackerState, d: FormData) => Promise<TrackerState>;
}) {
  const [state, submit, pending] = useSaved(action, { errors: {}, n: 0 }, lostHere);
  const [rows, setRows] = useState<Row[]>([]);
  const [next, setNext] = useState(1);
  const e = state.errors;
  const set = (id: number, k: keyof Row, v: string) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [k]: v } : r)));
  return (
    <Group holds="things" send={submit}>
      <input
        type="hidden"
        name="fields"
        value={JSON.stringify(rows.map(({ id: _id, ...r }) => r))}
      />
      <Field
        name="name"
        label="Nome"
        type="text"
        placeholder="per esempio: Mal di testa"
        required
        error={e["name"]}
      />
      <Field
        name="family"
        label="Che cosa è"
        type="choice"
        required
        defaultValue="habit"
        options={FAMILIES}
        error={e["family"]}
      />
      <Field
        name="shape"
        label="Quando"
        type="choice"
        required
        defaultValue="instant"
        options={[...tracker.shapes]}
        error={e["shape"]}
      />
      <Group>
        <Say as="name">Cosa segni</Say>
        {rows.length === 0 && (
          <Say as="help">
            Senza campi è un segno solo: «fatto», con la sua ora. Aggiungi un campo per un
            numero, un voto, una scelta.
          </Say>
        )}
        {rows.map((r, i) => (
          <Group key={r.id} flow="panel">
            <Group flow="line">
              <BareField
                beside
                placeholder="la parola, per esempio: Intensità"
                label={"Campo " + (i + 1) + ": la parola"}
                value={r.label}
                onValue={(v) => set(r.id, "label", v)}
              />
              <Key
                rank="danger"
                label={"Togli il campo " + (i + 1)}
                onPress={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}
              >
                Togli
              </Key>
            </Group>
            <BareField
              label={"Campo " + (i + 1) + ": il tipo"}
              value={r.type}
              onValue={(v) => set(r.id, "type", v)}
              options={TYPES.map(([value, label]) => ({ value, label }))}
            />
            {(r.type === "number" || r.type === "integer") && (
              <BareField
                placeholder="unità (facoltativa): ml, km, pagine…"
                label={"Campo " + (i + 1) + ": l'unità"}
                value={r.unit}
                onValue={(v) => set(r.id, "unit", v)}
              />
            )}
            {r.type === "choice" && (
              <BareField
                placeholder="le opzioni, separate da virgole"
                label={"Campo " + (i + 1) + ": le opzioni"}
                value={r.choices}
                onValue={(v) => set(r.id, "choices", v)}
              />
            )}
            <FormError text={e["field." + i]} />
          </Group>
        ))}
        {rows.length < MAX && (
          <Key
            onPress={() => {
              setRows((rs) => [
                ...rs,
                { id: next, label: "", type: "number", unit: "", choices: "" },
              ]);
              setNext(next + 1);
            }}
          >
            + campo
          </Key>
        )}
      </Group>
      <FormError text={e["form"]} />
      <Key rank="main" sends busy={pending}>
        Crea il tracker
      </Key>
    </Group>
  );
}
