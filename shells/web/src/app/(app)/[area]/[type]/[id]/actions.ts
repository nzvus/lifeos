"use server";
/** The verbs of the generic object page (PAT-04, PAT-24): one action, `core/verbs` does the rest. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { mergePreview } from "@lifeos/core/catalog/merge";
import { act, readObject, undo, type Undo } from "@lifeos/core/verbs";
import { areaSlug, typeSlug } from "@lifeos/core/kinds/catalog";
import { createObject } from "./create-object";
import type { NewObjectState } from "@/features/objects/NewObjectForm";
import { mergeLines } from "@/features/objects/present";

/** The verbs this page runs itself; «Unisci» and «Parti da…» open their sheets (PAT-16, PAT-18). */
const SIMPLE = new Set(["archive", "restore", "trash", "delete"] as const);
type Simple = "archive" | "restore" | "trash" | "delete";

export type VerbAnswer =
  | { ok: true; undo: Undo | null }
  /** `detail`: only the meal holding an archived thing (Q-466 (a)), his own word. */
  | { ok: false; refused: string; offer?: string; detail?: string };

export async function objectVerb(
  type: string,
  id: string,
  verb: string,
): Promise<VerbAnswer> {
  const owner = await requireOwner();
  if (!SIMPLE.has(verb as Simple)) return { ok: false, refused: "verb_not_allowed" };
  const r = await act(await getDb(), owner, verb as Simple, type, id, {});
  revalidatePath("/", "layout");
  return r.ok
    ? { ok: true, undo: r.undo }
    : {
        ok: false,
        refused: r.refused,
        ...(r.offer ? { offer: r.offer } : {}),
        ...(r.refused === "held" && r.detail ? { detail: r.detail } : {}),
      };
}

/** PAT-13: one value saved in place; the answer's undo puts the previous one back. */
export async function objectEdit(
  type: string,
  id: string,
  key: string,
  value: string | number | boolean | null,
): Promise<VerbAnswer> {
  const owner = await requireOwner();
  const r = await act(await getDb(), owner, "edit", type, id, {
    values: { [key]: value },
  });
  revalidatePath("/", "layout");
  return r.ok ? { ok: true, undo: r.undo } : { ok: false, refused: r.refused };
}

/** PAT-13: the object's name saved in place; the undo puts the old one back. */
export async function objectRename(
  type: string,
  id: string,
  name: string,
): Promise<VerbAnswer> {
  const owner = await requireOwner();
  const r = await act(await getDb(), owner, "edit", type, id, { name });
  revalidatePath("/", "layout");
  return r.ok ? { ok: true, undo: r.undo } : { ok: false, refused: r.refused };
}

/** PAT-18: what moves when `gone` goes into `keep`, said before it is done (PAT-73). */
export async function objectMergePreview(
  type: string,
  keep: string,
  gone: string,
): Promise<string[]> {
  const owner = await requireOwner();
  const db = await getDb();
  const [k, g] = await Promise.all([
    readObject(db, owner, type, keep),
    readObject(db, owner, type, gone),
  ]);
  if (!k || !g || k.id === g.id) return [];
  return mergeLines(await mergePreview(db, owner, g.id), g.name, k.name);
}

/** PAT-18: `gone` goes into `keep`; no undo (merge has none), so it was confirmed first. */
export async function objectMerge(
  type: string,
  keep: string,
  gone: string,
): Promise<VerbAnswer> {
  const owner = await requireOwner();
  if (keep === gone) return { ok: false, refused: "invalid" };
  const r = await act(await getDb(), owner, "merge", type, gone, { into: keep });
  revalidatePath("/", "layout");
  return r.ok ? { ok: true, undo: null } : { ok: false, refused: r.refused };
}

export async function objectUndo(u: Undo): Promise<VerbAnswer> {
  const owner = await requireOwner();
  const r = await undo(await getDb(), owner, u);
  revalidatePath("/", "layout");
  return r.ok ? { ok: true, undo: null } : { ok: false, refused: r.refused };
}

/**
 * PAT-11: a new object of a type with plain declared fields, through `core/verbs` create; then
 * its page, or `then` under it (a ciclo goes on to its steps: «componi»). What was typed comes
 * back with the field's words, or the refusal's.
 */
export async function objectCreate(
  type: string,
  then: string,
  prev: NewObjectState,
  data: FormData,
): Promise<NewObjectState> {
  const made = await createObject(type, prev, data);
  if ("errors" in made) return made;
  revalidatePath("/", "layout");
  redirect(
    `/${areaSlug(made.t)}/${typeSlug(made.t)}/${made.id}${then ? "/" + then : ""}`,
  );
}
