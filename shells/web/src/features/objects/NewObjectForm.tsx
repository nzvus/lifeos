"use client";
/**
 * «Nuovo …» for a type with plain declared fields (PAT-11, PAT-61): its header, then the kit's
 * `ObjectForm` — the name and the type's fields as the registry declares them (`newFields`).
 * Saved by the action the page passes; a refusal comes back with what was typed and its words.
 */
import {
  ObjectForm,
  PageHeader,
  type FormFieldSpec,
  type FormValue,
  Page,
  Section,
} from "@lifeos/kit";
import { usePosted, type PostAction, type Posted } from "../posted";

export type NewObjectState = Posted<FormValue>;

export function NewObjectForm({
  title,
  back,
  fam,
  fields,
  initial = {},
  action,
}: {
  title: string;
  back: { label: string; href: string };
  fam: string;
  fields: readonly FormFieldSpec[];
  initial?: Record<string, FormValue>;
  action: PostAction<FormValue>;
}) {
  const { v, e, n, submit, pending } = usePosted(action, initial);
  return (
    <Page still>
      <PageHeader title={title} back={back} of={{ fam }} />
      <Section label={title}>
        <ObjectForm
          key={n}
          fields={fields}
          values={v}
          errors={e}
          action={submit}
          busy={pending}
          {...(e["form"] ? { error: e["form"] } : {})}
        />
      </Section>
    </Page>
  );
}
