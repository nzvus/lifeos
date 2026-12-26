"use client";
/**
 * A routine composed (PAT-62; change 2026-11-07-exercise-scheda): its name, then its exercises
 * in order on the kit's `Composer` without quantities («Su» / «Giù» / «Togli»), his exercises
 * to add from its `Find`; «Annulla» + «Salva». The sets come from the proposal (TR-30), not
 * from here. A refused save comes back with what was typed and the words of the refusal.
 */
import { useState } from "react";
import {
  Banner,
  Composer,
  Field,
  PageHeader,
  type ComposerLine,
  type FindItem,
  Page,
  Say,
  Section,
} from "@lifeos/kit";
import { training } from "@/i18n/training";
import { lostHere, useSaved } from "../posted";

export type RoutineState = {
  errors: Record<string, string>;
  name: string;
  order: string[];
  n: number;
};

const w = training.routine;

export function RoutineComposer({
  title,
  back,
  exercises,
  initial,
  hour,
  action,
}: {
  title: string;
  back: { label: string; href: string };
  exercises: readonly FindItem[];
  initial: { name: string; order: string[] };
  hour: number;
  action: (prev: RoutineState, data: FormData) => Promise<RoutineState>;
}) {
  const [state, submit, pending] = useSaved(
    action,
    { errors: {}, ...initial, n: 0 },
    lostHere,
  );
  return (
    <Draft key={state.n} {...{ title, back, exercises, hour, state, submit, pending }} />
  );
}

function Draft({
  title,
  back,
  exercises,
  hour,
  state,
  submit,
  pending,
}: {
  title: string;
  back: { label: string; href: string };
  exercises: readonly FindItem[];
  hour: number;
  state: RoutineState;
  submit: (data: FormData) => void;
  pending: boolean;
}) {
  const by = new Map(exercises.map((x) => [x.id, x]));
  const line = (x: FindItem): ComposerLine => ({
    key: x.id,
    quantity: "",
    unit: "",
    step: 1,
    entry: { fam: "train", title: x.name, ...(x.meta ? { meta: x.meta } : {}) },
  });
  const [lines, setLines] = useState<ComposerLine[]>(() =>
    state.order.flatMap((id) => (by.has(id) ? [line(by.get(id)!)] : [])),
  );
  const e = state.errors;
  return (
    <Page still>
      <Composer
        counted={false}
        lines={lines}
        onLines={setLines}
        candidates={exercises}
        hour={hour}
        findLabel={w.find}
        toLine={line}
        head={
          <>
            <PageHeader title={title} back={back} of={{ fam: "train" }} />
            {e["form"] && <Banner text={e["form"]} />}
            <Section holds="words">
              <Field
                name="name"
                label={w.name}
                type="text"
                required
                placeholder={w.namePlaceholder}
                defaultValue={state.name}
                error={e["name"]}
              />
            </Section>
          </>
        }
        title={{ label: w.exercises, node: w.exercises }}
        empty={<Say as="help">{e["lines"] ?? w.empty}</Say>}
        errors={e}
        canSave
        saveLabel={w.save}
        cancelHref={back.href}
        action={submit}
        busy={pending}
      />
    </Page>
  );
}
