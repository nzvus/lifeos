"use client";
/**
 * A ciclo's steps composed (PAT-62 + «+ Riposo», Q-16 (a); PL-30): its steps in order on the
 * kit's `Composer` without quantities («Su» / «Giù» / «Togli»); under the lines the search of
 * his blocchi «nel ciclo» and his routines (Q-18 (a): a routine becomes such a blocco when saved)
 * and a fixed «+ Riposo» that adds an empty step. The same routine may come back
 * (Full body A, B, A): each line has its own key — a kept step its id, a new one `new.N.<what>`.
 * «Annulla» + «Salva». A refused save comes back with the lines as they were and its words.
 */
import { useRef, useState } from "react";
import {
  Banner,
  Composer,
  Find,
  PageHeader,
  type ComposerLine,
  type FindItem,
  Group,
  Key,
  Page,
  Say,
} from "@lifeos/kit";
import { plan } from "@/i18n/plan";
import { lostHere, useSaved } from "../posted";
import { newStepKey } from "./cycle-keys";

export type CycleStepLine = {
  key: string;
  itemId: string | null;
  label: string;
  /** «blocco nel ciclo» or «scheda» (Q-18 (a)). */
  meta?: string | undefined;
};
export type CycleState = {
  errors: Record<string, string>;
  lines: CycleStepLine[];
  n: number;
};

const w = plan.cycle;

export function CycleComposer({
  title,
  back,
  candidates,
  initial,
  hour,
  action,
}: {
  title: string;
  back: { label: string; href: string };
  candidates: readonly FindItem[];
  initial: CycleStepLine[];
  hour: number;
  action: (prev: CycleState, data: FormData) => Promise<CycleState>;
}) {
  const [state, submit, pending] = useSaved(
    action,
    { errors: {}, lines: initial, n: 0 },
    lostHere,
  );
  return (
    <Draft key={state.n} {...{ title, back, candidates, hour, state, submit, pending }} />
  );
}

function Draft({
  title,
  back,
  candidates,
  hour,
  state,
  submit,
  pending,
}: {
  title: string;
  back: { label: string; href: string };
  candidates: readonly FindItem[];
  hour: number;
  state: CycleState;
  submit: (data: FormData) => void;
  pending: boolean;
}) {
  const fresh = useRef(0);
  const line = (l: CycleStepLine): ComposerLine => ({
    key: l.key,
    quantity: "",
    unit: "",
    step: 1,
    entry: l.itemId
      ? { fam: "train", sub: "strength", title: l.label, meta: l.meta ?? w.scheda }
      : { fam: "day", title: l.label || w.rest, meta: w.restMeta },
  });
  const [lines, setLines] = useState<ComposerLine[]>(() => state.lines.map(line));
  const add = (itemId: string | null, label: string, meta?: string | undefined) =>
    setLines((ls) => [
      ...ls,
      line({ key: newStepKey(fresh.current++, itemId), itemId, label, meta }),
    ]);
  const e = state.errors;
  return (
    <Page still>
      <Composer
        counted={false}
        lines={lines}
        onLines={setLines}
        candidates={candidates}
        hour={hour}
        findLabel={w.find}
        search={
          <Group>
            <Find
              items={candidates}
              label={w.find}
              hour={hour}
              clearOnPick
              onPick={(x) => add(x.id, x.name, x.meta)}
            />
            <Key onPress={() => add(null, w.rest)}>{w.addRest}</Key>
          </Group>
        }
        head={
          <>
            <PageHeader title={title} back={back} of={{ fam: "day" }} />
            {e["form"] && <Banner text={e["form"]} />}
          </>
        }
        title={{ label: w.steps, node: w.steps }}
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
