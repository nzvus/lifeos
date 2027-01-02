/**
 * The phone app's hand (W-233) made up for the conformity check: a file of invented steps, one
 * night and a pulse, answered by a real SQLite as `Band.java` does (`features/band/test-hand.ts`).
 */
import type { BrowserContext } from "@playwright/test";
import { day, minutes, night, none } from "../packages/core/src/band/test-band";
import { answered, fileOf, handOf } from "../shells/web/src/features/band/test-hand";
import { NOW } from "./places";

const at = (back: number, hm: string) =>
  new Date(Date.parse(NOW) - back * 864e5).toISOString().slice(0, 10) + "T" + hm + "Z";

export const SMARTBAND = {
  /** The phone app's web view: what says the page is in it. */
  userAgent:
    "Mozilla/5.0 (Linux; Android 16; K; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/150.0.0.0 Mobile Safari/537.36",
  /** The file's steps of today, on the row once it is read. */
  shows: "28.456",
};

/** `none`: the file never chosen. */
export async function giveBand(context: BrowserContext, unchosen?: "none") {
  const file = fileOf({
    ...none,
    minutes: minutes(at(3, "23:00"), NOW, {
      [at(2, "09:10")]: 9000,
      [at(1, "09:10")]: 9100,
      [at(0, "07:10")]: 28456,
    }),
    days: [
      day(at(2, "23:00"), 9100, { hrRest: 57 }),
      day(at(1, "23:00"), 28456, { hrRest: 55, hrMean: 71, spo2Mean: 97 }),
    ],
    nights: [night(at(1, "22:12"), at(0, "06:41"))],
  });
  const { hand } = handOf([unchosen ?? file], answered("yes"));
  await context.exposeFunction("__band", (what: keyof typeof hand, asked: never) =>
    hand[what]!(asked),
  );
  await context.addInitScript(() => {
    const w = window as unknown as {
      __band: (what: string, asked: unknown) => unknown;
      Capacitor: unknown;
    };
    const ask = (what: string) => (asked: unknown) => w.__band(what, asked ?? {});
    w.Capacitor = {
      Plugins: {
        Band: {
          rows: ask("rows"),
          ask: ask("ask"),
          choose: ask("choose"),
          show: ask("show"),
        },
      },
    };
  });
}
