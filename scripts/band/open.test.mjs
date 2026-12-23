// W-233: the band's file is opened only when whole. The databases here are made up.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";
import { BAND_TABLES } from "../../packages/core/src/band";
import { openBand } from "./open";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "band-test-"));
const made = (name, skip = "") => {
  const file = path.join(dir, name);
  const db = new DatabaseSync(file);
  for (const { table, columns } of Object.values(BAND_TABLES)) {
    const cols = Object.values(columns).filter((c) => c !== skip);
    db.exec(`create table "${table}" (${cols.map((c) => `"${c}"`).join(", ")})`);
  }
  db.exec(`insert into DEVICE values (1, 'made-up')`);
  const minute = db.prepare(`insert into XIAOMI_ACTIVITY_SAMPLE values (1, ?, 3)`);
  for (let i = 0; i < 2000; i++) minute.run(1_780_000_020 + i * 60);
  db.close();
  return file;
};

it("a whole file gives its rows and is left as it was", () => {
  const file = made("whole.db");
  const before = fs.readFileSync(file);
  const got = openBand(file);
  expect(got.ok && got.rows.minutes).toHaveLength(2000);
  expect(got.ok && got.rows.devices).toEqual([{ device: 1, key: "made-up" }]);
  expect(fs.readFileSync(file).equals(before)).toBe(true);
});

it("a cut file is refused at every length, a damaged one too, each with its reason", () => {
  const whole = fs.readFileSync(made("full.db"));
  const file = path.join(dir, "cut.db");
  for (let at = 0; at < whole.length; at += 3001) {
    fs.writeFileSync(file, whole.subarray(0, at));
    const got = openBand(file);
    expect(got.ok, `${at} bytes`).toBe(false);
    expect(got.why).toMatch(/^(cut|not a SQLite file)/);
  }
  const holed = Buffer.from(whole);
  holed.fill(0, 4096 * 7, 4096 * 9);
  fs.writeFileSync(file, holed);
  expect(openBand(file)).toMatchObject({ ok: false });
});

it("another schema is refused, naming what it lacks; so is no file", () => {
  expect(openBand(made("old.db", "IS_AWAKE")).why).toBe(
    "another schema, without XIAOMI_SLEEP_TIME_SAMPLE.IS_AWAKE",
  );
  expect(openBand(path.join(dir, "none.db")).why).toBe("no file there");
});
