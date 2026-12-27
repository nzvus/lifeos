"use client";
/**
 * The composer's «Quando» (V-04): the time — which alone says eaten or planned a meal logged now
 * (MOD-15 as amended, his 20 Nov: «possiamo togliere i bottoni, dato che si basa tutto
 * sull'orario») —, the meal's role (from the time unless chosen), a note, «Salva anche come pasto»
 * with its name. Inputs of the composer's form; the state is the composer's.
 */
import { Field, Choices, FormError, Group, Section } from "@lifeos/kit";
import { MEAL_ROLE_WORDS as ROLE_WORDS } from "@/features/day/words";

export function MealWhen({
  values,
  errors,
  start,
  role,
  intake = false,
  auto,
  estimate,
  canSave,
  saveAs,
  estName,
  status,
  onStart,
  onRole,
  onSaveAs,
}: {
  values: Record<string, string>;
  errors: Record<string, string>;
  start: string;
  role: string;
  /** An «assunzione» (coffee, creatine, a supplement; capture.md §4): no meal role. */
  intake?: boolean;
  /** The role the time gives, when none is chosen. */
  auto: string;
  estimate: boolean;
  /** Whether «Salva anche…» applies (foods in the meal, or a new estimate). */
  canSave: boolean;
  saveAs: boolean;
  estName: string;
  /** Eaten or planned, as the composer says it; sent with the form, never asked. */
  status: "done" | "planned";
  onStart: (v: string) => void;
  onRole: (v: string) => void;
  onSaveAs: (v: boolean) => void;
}) {
  return (
    <Section title="Quando" holds="fields">
      <input type="hidden" name="status" value={status} />
      <Field
        name="start"
        label="Ora"
        type="time"
        defaultValue={start}
        error={errors["start"]}
        onChange={onStart}
      />
      {!intake && (
        <Field
          name="role"
          label="Pasto"
          type="choice"
          defaultValue={role}
          onChange={onRole}
          help={
            auto ? "Senza scelta: " + ROLE_WORDS[auto]!.toLowerCase() + ", dall’ora." : ""
          }
          error={errors["role"]}
          options={Object.entries(ROLE_WORDS).map(([value, label]) => ({ value, label }))}
        />
      )}
      <Field
        name="note"
        label="Nota"
        type="text"
        placeholder="facoltativa"
        defaultValue={values["note"] ?? ""}
        error={errors["note"]}
      />
      {canSave && (
        <Group>
          <input type="hidden" name="saveAs" value={saveAs ? "yes" : ""} />
          <Choices
            options={[
              {
                key: "save",
                label: estimate ? "Salva anche in Libreria" : "Salva anche come pasto",
                on: saveAs,
              },
            ]}
            onPick={() => onSaveAs(!saveAs)}
          />
          {saveAs && (
            <Field
              name="recipeName"
              label="Nome del pasto"
              type="text"
              placeholder={
                estimate
                  ? "per esempio: Menu hamburger"
                  : "per esempio: Porridge della domenica"
              }
              defaultValue={values["recipeName"] ?? (estimate ? estName : "")}
              error={errors["recipeName"]}
              help={
                estimate
                  ? "Lo ritrovi in «Pasti salvati» con questi totali: la prossima volta basta toccarlo."
                  : "Lo ritrovi in «Pasti salvati», con questi ingredienti e queste quantità."
              }
            />
          )}
        </Group>
      )}
      <FormError text={errors["form"]} />
    </Section>
  );
}
