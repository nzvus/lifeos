/**
 * PAT-97: Piano holds no days since #362. An old link to a day there (`/oggi/piano?giorno=…`)
 * opens that day in Today; anything else stays on the Piano list.
 */
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function oldDayLink(day: string | string[] | undefined): string | null {
  return typeof day === "string" && ISO.test(day) ? "/oggi/" + day : null;
}
