/** An «assunzione»'s dose in words (FOOD-44), for server pages and the «Al volo» row. */
import { F } from "@lifeos/kit";

/** «1 capsula» when the dose has a name (typed «1 capsula» or «2 capsule» too: its own number stays), else the amount («3 g»). */
export const doseWords = (dose: string, unit: string, name: string | null): string =>
  name ? (/^\d/.test(name) ? name : "1 " + name) : F.num(Number(dose), unit);
