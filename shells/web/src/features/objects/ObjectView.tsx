"use client";
/**
 * The generic page of a catalog object (PAT-04, PAT-30): the kit's ObjectPage with the values
 * the registry declares and the verbs it allows, each answered by a toast with «Annulla»
 * (PAT-21, PAT-74). Every type moves onto it in its own change (phase 4).
 */
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  InPlace,
  MergeSheet,
  ObjectActions,
  ObjectPage,
  sayPage,
  type ObjectVerb,
} from "@lifeos/kit";
import { objects } from "@/i18n/objects";
import type { ObjectField } from "./present";
import { useObjectVerbs, type Answer } from "./use-object-verbs";

export function ObjectView({
  back,
  title,
  meta,
  fields,
  summary,
  first,
  fold,
  parts,
  progress,
  usedIn,
  others,
  typeName,
  verbs,
  archived,
  type,
  id,
  run,
  save,
  revert,
  rename,
  mergePreview,
  merge,
  newHref,
}: {
  back: { label: string; href: string };
  title: string;
  meta: string;
  fields: readonly ObjectField[];
  /** A type's own sections (its specialisation): a judgement of its values (a food's score),
   *  its parts, its progress, where it is used. */
  summary?: ReactNode;
  /** ObjectPage's `first` and `fold` (a ciclo: «Questa volta» first, «Regole» folded). */
  first?: ReactNode;
  fold?: string;
  parts?: readonly { title: string; node: ReactNode }[];
  progress?: ReactNode;
  usedIn?: ReactNode;
  /** The other objects of its type, for «Unisci» (PAT-18). */
  others: readonly { id: string; name: string }[];
  typeName: string;
  verbs: readonly string[];
  archived: boolean;
  type: string;
  id: string;
  run: (type: string, id: string, verb: string) => Promise<Answer>;
  save: (
    type: string,
    id: string,
    key: string,
    value: string | number | boolean | null,
  ) => Promise<Answer>;
  revert: (token: string) => Promise<Answer>;
  rename: (type: string, id: string, name: string) => Promise<Answer>;
  mergePreview: (type: string, keep: string, gone: string) => Promise<string[]>;
  merge: (type: string, keep: string, gone: string) => Promise<Answer>;
  /** The type's create form: «Parti da…» opens it from this object (PAT-16). */
  newHref: string;
}) {
  const router = useRouter();
  // said by the page's own toast: deleted, this view goes and «Annulla» stays (W-216 (5))
  const { act, sheet, saved } = useObjectVerbs(
    { run, revert, mergePreview, merge },
    { say: sayPage, Merge: MergeSheet },
  );
  const target = { type, id, title, newHref, others, typeName };
  const onVerb = async (v: ObjectVerb) => {
    const done = await act(target, v);
    // its list in the place of its page: a step back never opens what is gone
    if (done === "delete" || done === "trash") router.replace(back.href);
    else if (done) router.refresh();
  };
  return (
    <ObjectPage
      back={back}
      title={title}
      meta={meta}
      values={
        <div className="k-stack">
          <InPlace
            spec={{ key: "name", label: objects.name, type: "text", required: true }}
            value={title}
            shown={title}
            onSave={(v) => saved(rename(type, id, String(v ?? "")))}
          />
          {fields.map((f) => (
            <InPlace
              key={f.spec.key}
              spec={f.spec}
              value={f.value}
              shown={f.shown}
              onSave={(v) => saved(save(type, id, f.spec.key, v))}
            />
          ))}
          {summary}
        </div>
      }
      {...(parts ? { parts } : {})}
      {...(first ? { first } : {})}
      {...(fold ? { fold } : {})}
      {...(progress ? { progress } : {})}
      {...(usedIn ? { usedIn } : {})}
      actions={
        <ObjectActions
          title={title}
          verbs={verbs}
          archived={archived}
          onVerb={(v) => void onVerb(v)}
        />
      }
      toast={sheet}
    />
  );
}
