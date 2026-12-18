/**
 * core/day/water-read.ts — what the water box reads (FD-72, FD-73; MOD-65's `water_day`), as one
 * read the server's Oggi and the device share (change 2026-12-18-acqua-local, slice 3; ADR-0070;
 * Q-571 (a): the read door grows only by what this slice reads). The box of a day reads its
 * week's days up to it (the water voci, the sessions, the bed's sleep voce), the sleep and nap
 * pieces from 8 days before the week to the day after (a night is rebuilt from them), and his
 * sex, clock and score weights. Framework-free, no Node module: the device runs it on its own
 * database.
 */
import type { Db } from "../db/db";
import { addDays, isoWeekday, type IsoDate } from "../engines/time";
import { readSpans, SLEEP_KINDS } from "../goals/read";
import type { Owner } from "../identity/owner";
import { loadDays } from "./index";
import { readClock } from "./read";

/** The days from `from` to `to`, both included. */
export type Frame = { from: IsoDate; to: IsoDate };
/** What `readClock` answers: the clock, the weights and the sex come from its one row. */
export type Known = Awaited<ReturnType<typeof readClock>>;

const earlier = (a: IsoDate, b: IsoDate) => (a < b ? a : b);
const later = (a: IsoDate, b: IsoDate) => (a > b ? a : b);

/**
 * The water box's data for `date` and its week. A page that draws more of the same rows passes
 * its own frames: they widen this read (never a second one), so Oggi's cost (14 days) and his
 * usual bed (14 nights) ride on it. `known` is the clock row the caller already read.
 */
export async function readWaterWeek(
  db: Db,
  owner: Owner,
  date: IsoDate,
  wider: { known?: Known; days?: Frame; nights?: Frame } = {},
) {
  const monday = addDays(date, 1 - isoWeekday(date));
  const days = { from: monday, to: date };
  const nights = { from: addDays(monday, -8), to: addDays(date, 1) };
  const k = wider.known ?? (await readClock(db, owner));
  const [read, spans] = await Promise.all([
    loadDays(
      db,
      owner,
      earlier(days.from, wider.days?.from ?? days.from),
      later(days.to, wider.days?.to ?? days.to),
      k,
    ),
    readSpans(
      db,
      owner,
      SLEEP_KINDS,
      earlier(nights.from, wider.nights?.from ?? nights.from),
      later(nights.to, wider.nights?.to ?? nights.to),
    ),
  ]);
  return { days: read, nights: spans, clock: k.clock, weights: k.weights, sex: k.sex };
}
