/**
 * core/band/rows.ts — the rows read from Gadgetbridge's export (W-233, Q-624 (a)): which tables
 * and columns, as plain data, so each opener of the file (a script on the PC, later the app)
 * asks the same questions and hands the same rows to `bandFacts`. No SQLite here.
 * Checked on an export of Gadgetbridge's schema 160 (`pragma user_version`), 23 Dec. A stamp is
 * in seconds in the minutes' table, in milliseconds in the others.
 */

/** Each list of rows: its table, and its columns under the names `BandRows` uses. */
export const BAND_TABLES = {
  devices: { table: "DEVICE", columns: { device: "_id", key: "IDENTIFIER" } },
  minutes: {
    table: "XIAOMI_ACTIVITY_SAMPLE",
    columns: { device: "DEVICE_ID", at: "TIMESTAMP", steps: "STEPS" },
  },
  days: {
    table: "XIAOMI_DAILY_SUMMARY_SAMPLE",
    columns: {
      device: "DEVICE_ID",
      at: "TIMESTAMP",
      zone: "TIMEZONE",
      steps: "STEPS",
      hrRest: "HR_RESTING",
      hrMean: "HR_AVG",
      hrMax: "HR_MAX",
      hrMin: "HR_MIN",
      stressMean: "STRESS_AVG",
      spo2Mean: "SPO2_AVG",
    },
  },
  nights: {
    table: "XIAOMI_SLEEP_TIME_SAMPLE",
    columns: {
      device: "DEVICE_ID",
      at: "TIMESTAMP",
      bed: "INTO_BED_TIME",
      wake: "WAKEUP_TIME",
      ended: "IS_AWAKE",
      deepMin: "DEEP_SLEEP_DURATION",
      lightMin: "LIGHT_SLEEP_DURATION",
      remMin: "REM_SLEEP_DURATION",
      awakeMin: "AWAKE_DURATION",
    },
  },
} as const;

type Lists = typeof BAND_TABLES;
type N = number | null;
type RowOf<K extends keyof Lists> = Record<
  Exclude<keyof Lists[K]["columns"], "device" | "at" | "key">,
  N
> & { device: number };

export type BandMinute = { device: number; at: number; steps: number };
export type BandDay = RowOf<"days"> & { at: number };
export type BandNight = RowOf<"nights"> & { at: number };
export type BandRows = {
  /** `key`: the band's own identifier; `device`, its number, is the phone's and may change. */
  devices: { device: number; key: string }[];
  minutes: BandMinute[];
  days: BandDay[];
  nights: BandNight[];
};

/** The question for one list, in SQL any SQLite answers. */
export function bandQuery(list: keyof Lists): string {
  const { table, columns } = BAND_TABLES[list];
  const cols = Object.entries(columns).map(([as, col]) => `"${col}" as "${as}"`);
  return `select ${cols.join(", ")} from "${table}"`;
}

/** What the file lacks: the columns this reader needs and does not find. Empty: it can be read. */
export function bandMissing(columnsOf: (table: string) => readonly string[]): string[] {
  return Object.values(BAND_TABLES).flatMap(({ table, columns }) => {
    const there = new Set(columnsOf(table));
    return Object.values(columns).flatMap((c) => (there.has(c) ? [] : [table + "." + c]));
  });
}
