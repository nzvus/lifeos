/** app/_server/form.ts — what a form posted, by field name: its text fields only. */
export function formOf(data: FormData): Record<string, string> {
  const form: Record<string, string> = {};
  for (const [k, v] of data.entries()) if (typeof v === "string") form[k] = v;
  return form;
}
