/**
 * A command as the screen asks it (ADR-0070): its id, and those before it whose answer never came. One
 * asked again by its id is stored once (`wroteBy`), and its «Annulla» goes back before the lost ones.
 * The shape of `plans/repeat.ts`' `asked`, here so a day's verb needs nothing of the plans.
 */
import * as z from "zod";

export const asked = z.object({ id: z.uuid(), lost: z.array(z.uuid()).max(20) });
export type Asked = z.infer<typeof asked>;
