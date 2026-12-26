/**
 * features/typed-over.ts — what a form posted, and what of it was typed there (MOD-11, BD-44): the
 * same for every form that changes a thing already written. Pure: the server's actions and the
 * browser's `usePosted` read it alike.
 */
import { MADE, typedNumber } from "@lifeos/kit";
import { UUID } from "@lifeos/core/shapes";

/** What a form posted, by field name: its text fields only. */
export function formOf(data: FormData): Record<string, string> {
  const form: Record<string, string> = {};
  for (const [k, v] of data.entries()) if (typeof v === "string") form[k] = v;
  return form;
}

/** The id of what a form makes, made with the form: sent again, it is stored once (ADR-0070). */
export function madeOf(data: FormData): string | undefined {
  const id = data.get(MADE);
  return typeof id === "string" && UUID.test(id) ? id : undefined;
}

/** What the form was opened with, carried through its refusals (never a field of the form). */
export const OPENED = "opened";

/** That, from the form's state: its first values, or the ones carried since. */
export function openedOf(prev: { values: Record<string, unknown>; n: number }): string {
  return prev.n === 0
    ? JSON.stringify(prev.values)
    : ((prev.values[OPENED] as string | undefined) ?? "{}");
}

/** A field's text as what it says, to compare two: by itself, its own words. */
export type Says = (field: string, text: string) => string;

/** What a number's text says, however it is written: «1.000» in a `grouped` field is «1000». */
export const saysNumber = (text: string, grouped = false): string =>
  String(typedNumber(text, grouped) ?? text);

/**
 * The form as it is to be saved: what was typed on it, and every field left as it was opened as
 * the thing holds it now — changed since on another device or by the band, an old form never puts
 * it back. `says`: how the form reads its numbers, so the same one typed anew is no change.
 */
export function typedOver(
  prev: { values: Record<string, string>; n: number },
  form: Record<string, string>,
  now: Record<string, string>,
  says: Says = (_, text) => text,
): { form: Record<string, string>; opened: string } {
  const opened = openedOf(prev);
  const was = JSON.parse(opened) as Record<string, string>;
  return {
    form: Object.fromEntries(
      Object.entries(form).map(([k, v]) => [
        k,
        says(k, v) === says(k, was[k] ?? "") ? (now[k] ?? "") : v,
      ]),
    ),
    opened,
  };
}
