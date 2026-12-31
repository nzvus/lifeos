/**
 * A save that fails is said (the audit of 24 Dec, «a failed or refused save says nothing»): the
 * one place that reads a save's answer. An answer says no as the app's saves do — `false`, the
 * refusal in words, or `{ refused }` —; a throw is no network or the server down.
 */
import { WORDS } from "./words";

/** Why an answer is a no, in words; null when it was done. A bare no: `plain`. */
export function whyNot(
  answer: unknown,
  plain: string = WORDS.form.failed,
): string | null {
  if (answer === false) return plain;
  if (typeof answer === "string") return answer;
  const no = answer && typeof answer === "object" && "refused" in answer;
  return no ? String(answer.refused) : null;
}

/** The name a form's field has for the id of what it makes (`storedOnce`). */
export const MADE = "made";

/** The server sending to another page also throws (Next's redirect): done, and Next's to take. */
const goesElsewhere = (e: unknown) =>
  String((e as { digest?: unknown } | null)?.digest).startsWith("NEXT_REDIRECT");

/**
 * Runs a save; not stored, `no` gets why, in words: there the caller puts back what it drew
 * before the answer, and says it. True when it was stored. `lost`: what to say when no answer
 * came, where one may be stored all the same.
 */
export async function stored(
  save: () => unknown,
  no: (why: string) => void,
  lost: string = WORDS.form.failed,
): Promise<boolean> {
  let why: string | null;
  try {
    why = whyNot(await save());
  } catch (e) {
    if (goesElsewhere(e)) throw e;
    why = lost;
  }
  if (why !== null) no(why);
  return why === null;
}

/**
 * `stored`, for a save that may make a thing (ADR-0070): it is given the thing's id, the same one
 * for as long as the last was not stored (`made` keeps it), so sent again after a lost answer it
 * is stored once; a new one after. `lost`: as in `stored`.
 */
export async function storedOnce(
  made: { current: string },
  save: (id: string) => unknown,
  no: (why: string) => void,
  lost?: string,
): Promise<boolean> {
  const id = (made.current ||= crypto.randomUUID());
  let kept = false;
  try {
    kept = !(await stored(() => save(id), no, lost));
  } finally {
    if (!kept) made.current = "";
  }
  return !kept;
}
