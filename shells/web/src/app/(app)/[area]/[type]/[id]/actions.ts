"use server";
/** The verbs of the generic object page (PAT-04, PAT-24): one action, `core/verbs` does the rest. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { mergePreview } from "@lifeos/core/catalog/merge";
import { act, readObject, type Payloads } from "@lifeos/core/verbs";
import { revertToken, sealed } from "@/app/_server/undo";
import { areaSlug, typeSlug } from "@lifeos/core/kinds/catalog";
import { madeOf } from "@lifeos/core/kinds/traits";
import { createObject } from "./create-object";
import type { NewObjectState } from "@/features/objects/NewObjectForm";
import { mergeLines } from "@/features/objects/present";

/** The verbs this page runs itself; «Unisci» and «Parti da…» open their sheets (PAT-16, PAT-18). */
const SIMPLE = new Set(["archive", "restore", "trash", "delete"] as const);
type Simple = "archive" | "restore" | "trash" | "delete";

/** `undo`: the «Annulla» token, the rows it wrote sealed (Q-544 (a)); null: none. */
export type VerbAnswer =
  /** `stops`: its repeat stops too, archived with it (PL-70). */
  | { ok: true; undo: string | null; stops?: true }
  /** `detail`: only the name of what holds an archived thing (Q-466 (a), MOD-20), or the taken one. */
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
    ? {
        ok: true,
        undo: r.undo && sealed(owner, r.undo),
        ...(r.stops ? { stops: r.stops } : {}),
      }
    : {
        ok: false,
        refused: r.refused,
        ...(r.offer ? { offer: r.offer } : {}),
        ...(["held", "name_taken"].includes(r.refused) && r.detail
          ? { detail: r.detail }
          : {}),
      };
}

/** PAT-13: one value saved in place; the answer's undo puts the previous one back. */
export async function objectEdit(
  type: string,
  id: string,
  key: string,
  value: string | number | boolean | null,
): Promise<VerbAnswer> {
  return editIt(type, id, { values: { [key]: value } });
}

/** PAT-13: the object's name saved in place; the undo puts the old one back. */
export async function objectRename(
  type: string,
  id: string,
  name: string,
): Promise<VerbAnswer> {
  return editIt(type, id, { name });
}

/** A verb's result for the screen: every page read again, its undo sealed (PAT-21). */
function answered(
  owner: Awaited<ReturnType<typeof requireOwner>>,
  r: Awaited<ReturnType<typeof act>>,
): VerbAnswer {
  revalidatePath("/", "layout");
  return r.ok
    ? { ok: true, undo: r.undo && sealed(owner, r.undo) }
    : { ok: false, refused: r.refused };
}

async function editIt(
  type: string,
  id: string,
  p: Payloads["edit"],
): Promise<VerbAnswer> {
  const owner = await requireOwner();
  const r = await act(await getDb(), owner, "edit", type, id, p);
  return answered(owner, r);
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
  const moves = await mergePreview(db, owner, g.id);
  // one pasto may stay whole beside the other, as a ricetta: nothing goes to the archive then
  return mergeLines(moves, g.name, k.name, madeOf("food").includes(type));
}

/** PAT-18: `gone` goes into `keep`, with its undo (PAT-21); two pasti by the Elenco's one way. */
export async function objectMerge(
  type: string,
  keep: string,
  gone: string,
): Promise<VerbAnswer> {
  const owner = await requireOwner();
  if (keep === gone) return { ok: false, refused: "invalid" };
  const r = await act(await getDb(), owner, "merge", type, gone, { into: keep });
  return answered(owner, r);
}

/** «Annulla» (PAT-21): the token a verb answered, its rows put back (Q-544 (a)). */
export async function objectUndo(token: string): Promise<VerbAnswer> {
  return (await revertToken(token))
    ? { ok: true, undo: null }
    : { ok: false, refused: "changed" };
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
