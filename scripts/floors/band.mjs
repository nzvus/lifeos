// The band's facts for the item `putBand` (items-day.mjs): made-up rows of a band worn all day,
// read by the app's own reader (`core/band`), as the phone sends them (`features/band/run.ts`).
import path from "node:path";
import { build } from "esbuild";

const MIN = 60_000;
const DAY = 1440 * MIN;
/** The made-up account's clock, the app's default: Rome, the day from 4; it is winter there. */
const clock = { timeZone: "Europe/Rome", boundaryMin: 240 };
const OFF = 60 * MIN;

let core;
/** `core/band` is TypeScript the app compiles: packed here once, in memory. */
const band = () =>
  (core ??= build({
    absWorkingDir: path.resolve(import.meta.dirname, "../.."),
    stdin: {
      contents: `export * from "./packages/core/src/band"; export { BAND_DAYS_BACK } from "./packages/core/src/band/read";`,
      resolveDir: path.resolve(import.meta.dirname, "../.."),
      loader: "ts",
    },
    bundle: true,
    write: false,
    format: "esm",
    platform: "node",
    logLevel: "error",
  }).then(
    (r) =>
      import(
        "data:text/javascript;base64," +
          Buffer.from(r.outputFiles[0].contents).toString("base64")
      ),
  ));

/** What the file says at an instant, the last days of it. */
async function factsAt(owner, now) {
  const { bandFacts, BAND_DAYS_BACK } = await band();
  const local = now + OFF;
  const today = local - (local % DAY) - OFF; // today's midnight there
  const rows = {
    devices: [{ device: 1, key: "AA:BB" }],
    minutes: [],
    days: [],
    nights: [],
  };
  for (let i = BAND_DAYS_BACK; i >= 0; i--) {
    const at = today - i * DAY;
    const k = Math.round((at + OFF) / DAY); // the date's own number: a day says the same tomorrow
    let steps = 0;
    for (let m = 0; m < 1440 && at + m * MIN < now; m++) {
      const n = m >= 420 && m < 1380 ? (m * 7 + k) % 23 : 0;
      steps += n;
      rows.minutes.push({ device: 1, at: (at + m * MIN) / 1000, steps: n });
    }
    rows.days.push({
      device: 1,
      at,
      zone: 4,
      steps,
      hrRest: 52 + (k % 5),
      hrMean: 68 + (k % 7),
      hrMax: 121 + (k % 9),
      hrMin: 47 + (k % 3),
      stressMean: 30 + (k % 11),
      spo2Mean: 96 + (k % 3),
    });
    if (at + 420 * MIN < now)
      rows.nights.push({
        device: 1,
        at,
        bed: at - (30 + (k % 29)) * MIN,
        wake: at + 420 * MIN,
        ended: 1,
        deepMin: 80,
        lightMin: 260,
        remMin: 95,
        awakeMin: 12,
      });
  }
  const first = new Date(today + OFF - (BAND_DAYS_BACK - 1) * DAY).toISOString();
  return bandFacts(rows, { owner, clock }).filter((f) => f.day >= first.slice(0, 10));
}

/** As the app's script writes them: a date is `$D…` (React's `encodeReply`). */
const written = (facts) =>
  facts.map((f) =>
    Object.fromEntries(
      Object.entries(f).map(([k, v]) => [
        k,
        v instanceof Date ? "$D" + v.toISOString() : v,
      ]),
    ),
  );

/** The first run's facts: the whole month. */
export const firstMonth = async (owner, now) => written(await factsAt(owner, now));

/** A day later: what the server has, and what the phone sends (the facts whose print changed). */
export async function usualDay(owner, now) {
  const { sealOf } = await band();
  const had = await factsAt(owner, now - DAY);
  const seals = new Set(had.map((f) => f.id + sealOf(f)));
  const has = (await factsAt(owner, now)).filter((f) => !seals.has(f.id + sealOf(f)));
  return { had: written(had.filter((f) => f.day > had[0].day)), sent: written(has) };
}
