"use client";
/**
 * Settings (V-14), first part: the profile E5 and E4 read (sex, birth year,
 * height) and the day's clock (time zone, when the day starts), saved by the
 * server action the page passes; «Salvato» when it is. Errors in words by
 * field; what was typed is kept. `UseRuleForm` is its twin for his numbers of «preferito» and
 * «disusato» (MOD-20; his W-78, Q-315 (a)): the same shell, five numbers.
 */
import type { ReactNode } from "react";
import { Field, FormError, Group, Key, Say } from "@lifeos/kit";
import { lostHere, useSaved } from "../posted";

export type SettingsState = {
  errors: Record<string, string>;
  values: Record<string, string>;
  saved: boolean;
  n: number;
};

type FormProps = {
  initial: Record<string, string>;
  action: (s: SettingsState, d: FormData) => Promise<SettingsState>;
};

/** The shell both forms share: the fields from what was typed and its errors, «Salva», «Salvato». */
function Saved({
  initial,
  action,
  fields,
}: FormProps & {
  fields: (v: Record<string, string>, e: Record<string, string>) => ReactNode;
}) {
  const [state, submit, pending] = useSaved(
    action,
    { errors: {}, values: initial, saved: false, n: 0 },
    (...lost) => ({ ...lostHere(...lost), saved: false }),
  );
  return (
    <Group key={state.n} holds="fields" send={submit}>
      {fields(state.values, state.errors)}
      <FormError text={state.errors["form"]} />
      <Group flow="line" holds="things">
        <Key rank="main" sends busy={pending}>
          Salva
        </Key>
        {state.saved && (
          <Say as="note" now="status">
            Salvato
          </Say>
        )}
      </Group>
    </Group>
  );
}

const USE_FIELDS = [
  {
    name: "top",
    label: "Preferiti per tipo",
    step: 1,
    help: "Quanti hanno la stella in ogni elenco: i più usati. 0 = nessuno.",
  },
  {
    name: "days",
    label: "Contati negli ultimi",
    unit: "giorni",
    step: 7,
    help: "I giorni in cui guardiamo quanto spesso l’hai messo.",
  },
  {
    name: "neverDays",
    label: "Mai usato: disusato dopo",
    unit: "giorni",
    step: 5,
    help: "Una cosa creata e mai messa in un giorno.",
  },
  {
    name: "rareUses",
    label: "Usato poco: al massimo",
    unit: "volte",
    step: 1,
  },
  {
    name: "rareDays",
    label: "…e non negli ultimi",
    unit: "giorni",
    step: 5,
    help: "Usato poche volte e non da questi giorni: disusato. Torna da solo quando lo rimetti.",
  },
] as const;

export function UseRuleForm(p: FormProps) {
  return (
    <Saved
      {...p}
      fields={(v, e) =>
        USE_FIELDS.map((f) => (
          <Field
            key={f.name}
            {...f}
            type="stepper"
            defaultValue={v[f.name] ?? ""}
            error={e[f.name]}
          />
        ))
      }
    />
  );
}

/** His gym's dumbbells, kg each (Q-361 (a)): one text, «2–10» every kg. */
export function RackForm(p: FormProps) {
  return (
    <Saved
      {...p}
      fields={(v, e) => (
        <Field
          name="rack"
          label="I tuoi manubri"
          unit="kg"
          type="text"
          defaultValue={v["rack"] ?? ""}
          placeholder="per esempio: 2–10 12,5 15 17,5 20"
          error={e["rack"]}
        />
      )}
    />
  );
}

/** `boundaryBand`: the share of his nights asleep at each hour, on the day's start clock (Q-493 C3). */
export function SettingsForm({
  boundaryBand,
  ...p
}: FormProps & { boundaryBand?: number[] | null }) {
  return (
    <Saved
      {...p}
      fields={(v, e) => <SettingsFields v={v} e={e} band={boundaryBand ?? undefined} />}
    />
  );
}

function SettingsFields({
  v,
  e,
  band,
}: {
  v: Record<string, string>;
  e: Record<string, string>;
  band?: number[] | undefined;
}) {
  return (
    <>
      <Field
        name="sex"
        label="Sesso"
        type="choice"
        defaultValue={v["sex"] ?? ""}
        error={e["sex"]}
        options={[
          { value: "male", label: "Uomo" },
          { value: "female", label: "Donna" },
        ]}
        help="Per gli obiettivi di vitamine e minerali (EFSA)."
      />
      <Field
        name="birthYear"
        label="Anno di nascita"
        type="stepper"
        step={1}
        defaultValue={v["birthYear"] ?? ""}
        error={e["birthYear"]}
      />
      <Field
        name="heightCm"
        label="Altezza"
        type="stepper"
        unit="cm"
        step={1}
        defaultValue={v["heightCm"] ?? ""}
        error={e["heightCm"]}
      />
      <Field
        name="timeZone"
        label="Fuso orario"
        type="text"
        defaultValue={v["timeZone"] ?? ""}
        error={e["timeZone"]}
        help="Decide che ore sono e che giorno è: per esempio Europe/Rome."
      />
      <Field
        name="boundary"
        label="La giornata inizia alle"
        type="time"
        band={band}
        defaultValue={v["boundary"] ?? ""}
        error={e["boundary"]}
        help="Uno spuntino all’1:30 conta per il giorno prima se la giornata inizia alle 4:00."
      />
      <Field
        name="slackMin"
        label="Vale come adesso"
        type="stepper"
        unit="min"
        step={5}
        grouped
        defaultValue={v["slackMin"] ?? "20"}
        error={e["slackMin"]}
        help="Quello che metti entro questi minuti da adesso è fatto; dopo, è previsto."
      />
      <Field
        name="pastPlanned"
        label="Un previsto non fatto"
        type="choice"
        required
        defaultValue={v["pastPlanned"] ?? "unconfirmed"}
        options={[
          { value: "unconfirmed", label: "Da confermare" },
          { value: "confirmed", label: "Confermato" },
        ]}
        help="Cosa diventa quando la sua giornata è finita."
      />
    </>
  );
}
